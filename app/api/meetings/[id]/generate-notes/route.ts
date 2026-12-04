import { getMeeting, updateMeeting } from "@/lib/meetings-store";
import { generateNotesFromTranscript } from "@/lib/generate-notes";

const MIN_TRANSCRIPT_CHARS = 20;

// Generates AI summary, decisions, and action items for a saved meeting.
// If generation fails, the transcript stays safely saved and the user can retry.
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const meeting = await getMeeting(id);

  if (!meeting) {
    return Response.json({ error: "Meeting not found." }, { status: 404 });
  }

  const totalChars = meeting.transcript.map((l) => l.text).join(" ").trim().length;
  if (totalChars < MIN_TRANSCRIPT_CHARS) {
    const message =
      "The transcript is too short to summarize. Record a few full sentences and try again.";
    const updated = await updateMeeting(id, {
      notesStatus: "failed",
      notesError: message,
    });
    return Response.json({ error: message, meeting: updated }, { status: 400 });
  }

  try {
    const notes = await generateNotesFromTranscript(meeting.transcript);
    const updated = await updateMeeting(id, {
      title: notes.title,
      summary: notes.summary,
      keyPoints: notes.keyPoints,
      decisions: notes.decisions,
      actionItems: notes.actionItems,
      notesStatus: "ready",
      notesError: undefined,
    });
    return Response.json({ meeting: updated });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Could not generate notes right now.";
    const updated = await updateMeeting(id, {
      notesStatus: "failed",
      notesError: message,
    });
    return Response.json({ error: message, meeting: updated }, { status: 502 });
  }
}
