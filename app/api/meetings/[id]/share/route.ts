import crypto from "node:crypto";
import { getMeeting, updateMeeting } from "@/lib/meetings-store";

// Generates a random, unguessable share token on the server and saves it on the
// meeting. If the meeting already has a token, it reuses the same one so old
// shared links stay valid.
//
// Hackathon limitation: Vinxa has no user login yet, so anyone who can access
// this local/owner app can create a share link for a meeting. In production,
// this route would verify that the logged-in user owns the meeting.
export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const meeting = await getMeeting(id);

  if (!meeting) {
    return Response.json({ error: "Meeting not found." }, { status: 404 });
  }

  let shareToken = meeting.shareToken;
  if (!shareToken) {
    // 24 random bytes = 192 bits of randomness (32 URL-safe characters).
    shareToken = crypto.randomBytes(24).toString("base64url");
    await updateMeeting(id, { shareToken });
  }

  return Response.json({
    shareToken,
    sharePath: `/s/${shareToken}`,
  });
}
