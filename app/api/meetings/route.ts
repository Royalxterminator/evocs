import crypto from "node:crypto";
import { listMeetings, saveMeeting } from "@/lib/meetings-store";
import type { Highlight, Meeting, TranscriptLine } from "@/lib/sample-data";

export async function GET() {
  const meetings = await listMeetings();
  return Response.json({ meetings });
}

type CreateMeetingBody = {
  source?: string;
  duration?: string;
  highlights?: Highlight[];
  transcript?: TranscriptLine[];
};

// Saves a recorded meeting and its transcript right after recording stops.
// Doing this BEFORE calling the AI ensures the transcript is never lost even
// if AI note generation fails.
export async function POST(request: Request) {
  let body: CreateMeetingBody;
  try {
    body = (await request.json()) as CreateMeetingBody;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }
  if (!body || typeof body !== "object") {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const transcript = Array.isArray(body.transcript)
    ? body.transcript
        .filter(
          (l): l is TranscriptLine =>
            Boolean(l) &&
            typeof l === "object" &&
            typeof l.time === "string" &&
            typeof l.speaker === "string" &&
            typeof l.text === "string" &&
            l.text.trim().length > 0,
        )
        .map((l) => ({
          time: l.time,
          speaker: l.speaker,
          text: l.text.trim(),
        }))
    : [];

  if (transcript.length === 0) {
    return Response.json(
      { error: "Cannot save an empty transcript." },
      { status: 400 },
    );
  }

  const highlights: Highlight[] = Array.isArray(body.highlights)
    ? body.highlights
        .filter(
          (h): h is Highlight =>
            Boolean(h) &&
            typeof h === "object" &&
            typeof h.time === "string" &&
            typeof h.label === "string",
        )
        .map((h) => ({
          time: h.time.trim() || "00:00",
          label: h.label.trim().slice(0, 80) || "Highlighted moment",
        }))
    : [];

  const id = `mtg-${crypto.randomBytes(6).toString("hex")}`;
  const date = new Date().toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

  const meeting: Meeting = {
    id,
    title: `Meeting (${date})`,
    date,
    duration: typeof body.duration === "string" && body.duration ? body.duration : "00:00",
    source: body.source === "Browser tab" ? "Browser tab" : "Microphone",
    summary: "",
    keyPoints: [],
    decisions: ["Not specified"],
    actionItems: [],
    highlights,
    transcript,
    notesStatus: "pending",
  };

  await saveMeeting(meeting);
  return Response.json({ meeting }, { status: 201 });
}
