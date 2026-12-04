"use client";

import { useState } from "react";
import type { Meeting } from "@/lib/sample-data";
import { CheckCircleIcon, ExternalLinkIcon, ListChecksIcon } from "./Icons";

// Owner-only card on /meetings/[id] to send extracted Action Items to an
// incoming webhook (Jira Automation, Azure DevOps / Power Automate, Slack,
// or https://webhook.site for live hackathon demos).
export default function WebhookSender({
  meeting,
  isSample,
}: {
  meeting: Meeting;
  isSample: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [webhookUrl, setWebhookUrl] = useState("");
  const [showPreview, setShowPreview] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const previewPayload = {
    source: "Vinxa Web",
    event: "meeting.action_items",
    isSampleData: isSample,
    meeting: {
      id: meeting.id,
      title: meeting.title,
      date: meeting.date,
      duration: meeting.duration,
    },
    summary: meeting.summary,
    decisions: meeting.decisions,
    actionItems: meeting.actionItems,
  };

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!webhookUrl.trim() || sending) return;

    setSending(true);
    setResult(null);
    try {
      const res = await fetch(`/api/meetings/${meeting.id}/webhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ webhookUrl: webhookUrl.trim() }),
      });
      const data = (await res.json().catch(() => null)) as {
        ok?: boolean;
        remoteStatus?: number;
        sentCount?: number;
        error?: string;
      } | null;

      if (!res.ok || !data?.ok) {
        setResult({
          ok: false,
          text: data?.error ?? "Webhook delivery failed.",
        });
        return;
      }

      setResult({
        ok: true,
        text: `Delivered ${data.sentCount ?? 0} action ${(data.sentCount ?? 0) === 1 ? "item" : "items"} (HTTP ${data.remoteStatus}).`,
      });
    } catch {
      setResult({
        ok: false,
        text: "Could not reach the Vinxa server to dispatch the webhook.",
      });
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="rounded-3xl border border-indigo-100 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <ListChecksIcon className="h-4 w-4" />
          </span>
          <div>
            <h2 className="text-sm font-semibold text-navy-900">
              Send Action Items to Jira / Azure DevOps Webhook
            </h2>
            <p className="text-xs text-slate-500">
              Push structured JSON ({meeting.actionItems.length} action{" "}
              {meeting.actionItems.length === 1 ? "item" : "items"}) to Jira Automation, Azure DevOps / Power Automate, Slack, or webhook.site.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
        >
          <span>{open ? "Hide webhook panel" : "Configure & Send →"}</span>
        </button>
      </div>

      {open && (
        <div className="mt-4 border-t border-slate-100 pt-4">
          <form onSubmit={handleSend} className="flex flex-col gap-2.5 sm:flex-row">
            <input
              type="url"
              required
              suppressHydrationWarning
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://automation.atlassian.com/pro/hooks/... or https://webhook.site/..."
              className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-2.5 font-mono text-xs text-navy-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !webhookUrl.trim()}
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{sending ? "Sending…" : "Send Webhook"}</span>
              <ExternalLinkIcon className="h-3.5 w-3.5" />
            </button>
          </form>

          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span>
              In Jira Automation, read <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">{"{{webhookData.actionItems}}"}</code>; in Azure Power Automate, read <code className="rounded bg-slate-100 px-1 py-0.5 font-mono">actionItems</code>.
            </span>
            <button
              type="button"
              onClick={() => setShowPreview((p) => !p)}
              className="font-semibold text-indigo-600 hover:underline"
            >
              {showPreview ? "Hide JSON payload" : "Preview JSON payload"}
            </button>
          </div>

          {showPreview && (
            <pre className="mt-3 max-h-52 overflow-auto rounded-2xl bg-navy-950 p-4 font-mono text-[11px] leading-relaxed text-slate-200">
              {JSON.stringify(previewPayload, null, 2)}
            </pre>
          )}

          {result && (
            <div
              role="status"
              className={`mt-3 flex items-center gap-2 rounded-xl border p-3 text-xs font-medium ${
                result.ok
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-red-200 bg-red-50 text-red-700"
              }`}
            >
              {result.ok && <CheckCircleIcon className="h-4 w-4 shrink-0 text-emerald-600" />}
              <span>{result.text}</span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
