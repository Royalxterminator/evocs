// Server-side only. Answers natural-language questions ("What did we decide on
// pricing?") strictly from saved meeting notes and transcripts using Gemini.
// GEMINI_API_KEY stays on the server.
import { getMeeting, listMeetings } from "@/lib/meetings-store";
import { findSampleMeeting, sampleMeetings, type Meeting } from "@/lib/sample-data";

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

const QA_SCHEMA = {
  type: "object",
  properties: {
    answer: {
      type: "string",
      description:
        "Clear, direct answer based ONLY on the provided meetings. If not mentioned in the meetings, state clearly that it was not discussed.",
    },
    citations: {
      type: "array",
      description:
        "Meetings and timestamps where the answer came from. Empty array if nothing matched.",
      items: {
        type: "object",
        properties: {
          meetingId: { type: "string" },
          meetingTitle: { type: "string" },
          time: {
            type: "string",
            description: 'Transcript timestamp like "00:42", or "Summary" if from overview.',
          },
        },
        required: ["meetingId", "meetingTitle", "time"],
      },
    },
  },
  required: ["answer", "citations"],
};

type AskBody = {
  question?: string;
  meetingId?: string; // optional: scope Q&A to a single meeting
  includeSampleData?: boolean; // optional: lets user test Q&A on sample data if clearly chosen
};

function serializeMeetingForContext(m: Meeting, labelSample: boolean): string {
  const tag = labelSample ? " [SAMPLE DEMO MEETING]" : "";
  const lines = m.transcript
    .slice(0, 120)
    .map((l) => `  [${l.time}] ${l.speaker}: ${l.text}`)
    .join("\n");
  const actions =
    m.actionItems.length > 0
      ? m.actionItems.map((a) => `${a.task} (Owner: ${a.owner}, Due: ${a.due})`).join("; ")
      : "None";

  return [
    `=== Meeting ID: ${m.id} | Title: ${m.title}${tag} | Date: ${m.date} ===`,
    `Summary: ${m.summary || "None"}`,
    `Decisions: ${m.decisions.join("; ")}`,
    `Action Items: ${actions}`,
    "Transcript:",
    lines || "  (no transcript lines)",
  ].join("\n");
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        error:
          "AI Q&A is not configured. Add GEMINI_API_KEY to .env.local and restart npm run dev.",
      },
      { status: 500 },
    );
  }

  let body: AskBody;
  try {
    body = (await request.json()) as AskBody;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  if (question.length < 3) {
    return Response.json({ error: "Please enter a question." }, { status: 400 });
  }
  if (question.length > 400) {
    return Response.json({ error: "Question is too long (max 400 characters)." }, { status: 400 });
  }

  let contextBlocks: string[] = [];
  let validIds = new Set<string>();

  if (typeof body.meetingId === "string" && body.meetingId) {
    const saved = await getMeeting(body.meetingId);
    const sample = saved ? undefined : findSampleMeeting(body.meetingId);
    const target = saved ?? sample;
    if (!target) {
      return Response.json({ error: "Meeting not found." }, { status: 404 });
    }
    validIds.add(target.id);
    contextBlocks = [serializeMeetingForContext(target, Boolean(sample))];
  } else {
    const saved = await listMeetings();
    const pool: { m: Meeting; isSample: boolean }[] = saved
      .slice(0, 15)
      .map((m) => ({ m, isSample: false }));

    if (body.includeSampleData || pool.length === 0) {
      for (const sm of sampleMeetings) {
        pool.push({ m: sm, isSample: true });
      }
    }

    validIds = new Set(pool.map((p) => p.m.id));
    contextBlocks = pool.map((p) => serializeMeetingForContext(p.m, p.isSample));
  }

  const prompt = [
    "You are Vinxa's meeting memory assistant.",
    "Answer the user's question using ONLY the meeting records below.",
    "Strict rules:",
    "1. Never invent facts, decisions, owners, or dates that are not in the records.",
    "2. If the answer is not found in the meetings, say clearly: 'That was not mentioned in your recorded meetings.' and return an empty citations array.",
    "3. If referencing a meeting marked [SAMPLE DEMO MEETING], mention that it is from sample data.",
    "4. Keep the answer concise (1-4 sentences) and include accurate meetingId + timestamp citations.",
    "",
    "Meeting Records:",
    contextBlocks.join("\n\n"),
    "",
    `User Question: ${question}`,
  ].join("\n");

  let res: Response;
  try {
    res = await fetch(GEMINI_ENDPOINT, {
      method: "POST",
      headers: {
        "x-goog-api-key": apiKey,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: QA_SCHEMA,
          temperature: 0.1,
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    });
  } catch {
    return Response.json(
      { error: "Could not reach Gemini. Check your internet connection and try again." },
      { status: 502 },
    );
  }

  if (!res.ok) {
    return Response.json(
      { error: `Gemini Q&A request failed (status ${res.status}).` },
      { status: 502 },
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!rawText) {
    return Response.json({ error: "Gemini returned an empty answer." }, { status: 502 });
  }

  let parsed: {
    answer?: unknown;
    citations?: { meetingId?: unknown; meetingTitle?: unknown; time?: unknown }[];
  };
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return Response.json({ error: "Invalid JSON returned from AI Q&A." }, { status: 502 });
  }
  if (!parsed || typeof parsed !== "object") {
    return Response.json({ error: "Invalid JSON returned from AI Q&A." }, { status: 502 });
  }

  const answer =
    typeof parsed.answer === "string" && parsed.answer.trim()
      ? parsed.answer.trim()
      : "No answer could be generated.";

  const citations = Array.isArray(parsed.citations)
    ? parsed.citations
        .filter(
          (c): c is { meetingId: string; meetingTitle: string; time: string } =>
            Boolean(c) &&
            typeof c === "object" &&
            typeof c.meetingId === "string" &&
            validIds.has(c.meetingId) &&
            typeof c.meetingTitle === "string" &&
            typeof c.time === "string",
        )
        .slice(0, 5)
    : [];

  return Response.json({ answer, citations });
}
