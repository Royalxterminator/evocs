// Server-side only. Sends the meeting transcript to Gemini and asks for
// structured JSON notes (title, summary, decisions, action items).
// GEMINI_API_KEY stays on the server and is never sent to the browser.
import type { ActionItem, TranscriptLine } from "./sample-data";

export type GeneratedNotes = {
  title: string;
  summary: string;
  keyPoints: string[];
  decisions: string[];
  actionItems: ActionItem[];
};

const GEMINI_ENDPOINT =
  "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent";

// Tells Gemini the exact JSON shape it must return.
const RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "A short, clear 3-7 word title based only on the transcript.",
    },
    summary: {
      type: "string",
      description: "A concise 2-4 sentence summary of what was actually discussed.",
    },
    keyPoints: {
      type: "array",
      description:
        "3 to 6 concise bullet points covering the main topics and updates discussed in the transcript.",
      items: { type: "string" },
    },
    decisions: {
      type: "array",
      description:
        "Decisions, conclusions, confirmed plans, or schedules stated in the transcript (even in casual speech or non-English languages). Return an empty array only if no decisions, conclusions, or plans were mentioned.",
      items: { type: "string" },
    },
    actionItems: {
      type: "array",
      description:
        "Follow-up tasks, next steps, or things someone needs to do (including scheduled attendance, reporting times, purchases, or fixes) stated in the transcript. Return an empty array only if no tasks or next steps were mentioned.",
      items: {
        type: "object",
        properties: {
          task: { type: "string" },
          owner: {
            type: "string",
            description: 'Person assigned to the task, or "Not specified" if not stated.',
          },
          due: {
            type: "string",
            description: 'Due date or timeframe stated in the transcript, or "Not specified" if not stated.',
          },
        },
        required: ["task", "owner", "due"],
      },
    },
  },
  required: ["title", "summary", "keyPoints", "decisions", "actionItems"],
};

function cleanField(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

// Validates and cleans the JSON returned by the LLM before we ever save it.
function validateNotes(raw: unknown): GeneratedNotes {
  if (!raw || typeof raw !== "object") {
    throw new Error("The AI returned an invalid notes format.");
  }
  const obj = raw as Record<string, unknown>;

  const title = cleanField(obj.title, "Meeting notes");
  const summary = cleanField(obj.summary, "");
  if (!summary) {
    throw new Error("The AI response was missing a summary.");
  }

  const rawKeyPoints = Array.isArray(obj.keyPoints) ? obj.keyPoints : [];
  const keyPoints = rawKeyPoints
    .map((p) => (typeof p === "string" ? p.trim() : ""))
    .filter((p) => p.length > 0);

  const rawDecisions = Array.isArray(obj.decisions) ? obj.decisions : [];
  const decisions = rawDecisions
    .map((d) => (typeof d === "string" ? d.trim() : ""))
    .filter((d) => d.length > 0);

  const rawActions = Array.isArray(obj.actionItems) ? obj.actionItems : [];
  const actionItems: ActionItem[] = rawActions
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === "object"))
    .map((item) => ({
      task: cleanField(item.task, ""),
      owner: cleanField(item.owner, "Not specified"),
      due: cleanField(item.due, "Not specified"),
    }))
    .filter((item) => item.task.length > 0);

  return {
    title,
    summary,
    keyPoints,
    decisions: decisions.length > 0 ? decisions : ["Not specified"],
    actionItems,
  };
}

export async function generateNotesFromTranscript(
  transcript: TranscriptLine[],
): Promise<GeneratedNotes> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "AI note generation is not configured. Add GEMINI_API_KEY to .env.local (get a free key at aistudio.google.com) and restart npm run dev.",
    );
  }

  const formattedTranscript = transcript
    .map((line) => `[${line.time}] ${line.speaker}: ${line.text}`)
    .join("\n");

  const prompt = [
    "You are a careful meeting-notes assistant.",
    "Read the transcript below and produce structured JSON notes.",
    "The transcript may be in any language or mix of languages (such as English, Hindi, Hinglish, Spanish, etc.).",
    "Always write the title, summary, decisions, and action items in clear, natural English.",
    "Strict rules:",
    "1. Use ONLY facts explicitly stated in the transcript. Never invent facts, owners, or due dates.",
    "2. Capture decisions, confirmed plans, or schedules even when spoken casually or in another language (e.g., Hindi/Hinglish statements about timings, plans, or conclusions).",
    "3. Capture action items whenever someone mentions a task, next step, or requirement (such as reporting/arriving at a specific time, fixing something, buying something, or following up). Use the speaker label (e.g. 'Speaker 1') as owner ONLY if they explicitly volunteer themselves; otherwise set owner to \"Not specified\".",
    '4. If an action item has no due date or time stated, set due to "Not specified". If a time/day is stated (e.g. "Today 5 PM", "Tomorrow 3 PM"), include it as the due value.',
    "5. If the transcript truly contains no decisions, plans, or conclusions (e.g. only greetings or small talk), return an empty decisions array.",
    "6. If the transcript truly contains no tasks, next steps, or scheduled requirements, return an empty actionItems array.",
    "",
    "Transcript:",
    formattedTranscript,
  ].join("\n");

  const res = await fetch(GEMINI_ENDPOINT, {
    method: "POST",
    headers: {
      "x-goog-api-key": apiKey,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: {
        responseMimeType: "application/json",
        responseSchema: RESPONSE_SCHEMA,
        temperature: 0.2,
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(
      `Gemini API returned status ${res.status}. Check that GEMINI_API_KEY is valid.${errText ? ` (${errText.slice(0, 140)})` : ""}`,
    );
  }

  const data = (await res.json().catch(() => ({}))) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
  };
  const jsonText = data.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!jsonText) {
    throw new Error("Gemini did not return any notes text.");
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    throw new Error("Gemini returned text that was not valid JSON.");
  }

  return validateNotes(parsed);
}
