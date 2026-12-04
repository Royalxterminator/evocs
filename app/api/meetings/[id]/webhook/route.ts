// Server-side webhook dispatcher for sending meeting action items to Jira
// Automation Incoming Webhooks, Azure DevOps / Power Automate HTTP triggers,
// Slack/Teams webhooks, or test receivers like https://webhook.site.
//
// Sending from the server avoids browser CORS errors and lets us validate that
// the target URL is a safe public HTTPS endpoint.
import { getMeeting } from "@/lib/meetings-store";
import { findSampleMeeting, type Meeting } from "@/lib/sample-data";

function isSafePublicHttpsUrl(raw: string): URL | null {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:") return null;

  const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    // IPv4 loopback / private / link-local / "this network" / CGNAT ranges
    /^127\./.test(host) ||
    /^0\./.test(host) ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(host) ||
    // IPv6 loopback / unspecified / unique-local / link-local / IPv4-mapped
    host === "::1" ||
    host === "::" ||
    /^f[cd][0-9a-f]{2}:/.test(host) ||
    /^fe[89ab][0-9a-f]:/.test(host) ||
    host.startsWith("::ffff:")
  ) {
    return null;
  }
  return parsed;
}

function buildWebhookPayload(meeting: Meeting, isSample: boolean) {
  const bullets =
    meeting.actionItems.length > 0
      ? meeting.actionItems
          .map((a) => `• ${a.task} (Owner: ${a.owner}, Due: ${a.due})`)
          .join("\n")
      : "• No action items specified";

  return {
    source: "Vinxa Web",
    event: "meeting.action_items",
    sentAt: new Date().toISOString(),
    isSampleData: isSample,
    meeting: {
      id: meeting.id,
      title: meeting.title,
      date: meeting.date,
      duration: meeting.duration,
      audioSource: meeting.source,
    },
    summary: meeting.summary,
    decisions: meeting.decisions,
    actionItems: meeting.actionItems,
    // Included so Slack, Microsoft Teams, or chat webhooks also render cleanly:
    text: `Vinxa Action Items — ${meeting.title} (${meeting.date})\n${bullets}`,
  };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;
  const saved = await getMeeting(id);
  const sample = saved ? undefined : findSampleMeeting(id);
  const meeting = saved ?? sample;

  if (!meeting) {
    return Response.json({ error: "Meeting not found." }, { status: 404 });
  }

  let body: { webhookUrl?: unknown } | null;
  try {
    body = (await request.json()) as { webhookUrl?: unknown } | null;
  } catch {
    return Response.json({ error: "Invalid request body." }, { status: 400 });
  }

  const rawUrl =
    body && typeof body === "object" && typeof body.webhookUrl === "string"
      ? body.webhookUrl.trim()
      : "";
  const safeUrl = isSafePublicHttpsUrl(rawUrl);
  if (!safeUrl) {
    return Response.json(
      {
        error:
          "Please enter a valid public https:// webhook URL (Jira Automation, Azure DevOps / Power Automate, Slack, or webhook.site).",
      },
      { status: 400 },
    );
  }

  const payload = buildWebhookPayload(meeting, Boolean(sample));

  try {
    const res = await fetch(safeUrl.toString(), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "User-Agent": "Vinxa-Web-Webhook/1.0",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
      // Don't follow redirects: a public URL could otherwise bounce the request
      // to an internal address and bypass the safety check above.
      redirect: "manual",
    });

    if (res.status >= 300 && res.status < 400) {
      return Response.json(
        {
          error: `Webhook endpoint redirected (HTTP ${res.status}). Use the final webhook URL directly.`,
          remoteStatus: res.status,
        },
        { status: 502 },
      );
    }

    if (!res.ok) {
      return Response.json(
        {
          error: `Webhook endpoint responded with HTTP ${res.status}. Verify that the webhook URL accepts JSON POST requests.`,
          remoteStatus: res.status,
        },
        { status: 502 },
      );
    }

    return Response.json({
      ok: true,
      remoteStatus: res.status,
      sentCount: meeting.actionItems.length,
    });
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === "TimeoutError";
    return Response.json(
      {
        error: isTimeout
          ? "Webhook request timed out after 8 seconds."
          : "Could not reach that webhook URL. Check the URL and internet connection.",
      },
      { status: 502 },
    );
  }
}
