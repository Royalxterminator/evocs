// Server-side only. This file runs on the server, never in the browser,
// so ASSEMBLYAI_API_KEY stays secret.
//
// It asks AssemblyAI for a TEMPORARY token (valid 60 seconds) and returns only
// that token to the browser. The browser uses it to open the live
// transcription connection. The real key is never sent to the browser.
//
// Hackathon limitation: this endpoint has no login check, so anyone who can
// reach the site can request a short-lived token. Production would add auth
// and rate limiting.
export async function POST() {
  const apiKey = process.env.ASSEMBLYAI_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        error:
          "Live transcription is not configured. Add ASSEMBLYAI_API_KEY to the .env.local file and restart the dev server.",
      },
      { status: 500 },
    );
  }

  const res = await fetch("https://streaming.assemblyai.com/v3/token?expires_in_seconds=60", {
    headers: { Authorization: apiKey },
    cache: "no-store",
  });

  if (!res.ok) {
    return Response.json(
      {
        error: `AssemblyAI rejected the token request (status ${res.status}). Check that ASSEMBLYAI_API_KEY is correct.`,
      },
      { status: 502 },
    );
  }

  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    return Response.json({ error: "AssemblyAI did not return a token." }, { status: 502 });
  }
  return Response.json({ token: data.token });
}
