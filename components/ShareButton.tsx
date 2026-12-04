"use client";

import { useState } from "react";
import { ExternalLinkIcon, ShareIcon } from "./Icons";

export default function ShareButton({
  meetingId,
  existingToken,
}: {
  meetingId: string;
  existingToken?: string;
}) {
  const [token, setToken] = useState<string | null>(existingToken ?? null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function copyUrl(shareToken: string) {
    const fullUrl = `${window.location.origin}/s/${shareToken}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  }

  async function handleShare() {
    setError(null);
    if (token) {
      await copyUrl(token);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/meetings/${meetingId}/share`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as {
        shareToken?: string;
        error?: string;
      } | null;

      if (!res.ok || !data?.shareToken) {
        setError(data?.error ?? "Could not create a share link.");
        return;
      }

      setToken(data.shareToken);
      await copyUrl(data.shareToken);
    } catch {
      setError("Could not reach the Vinxa server to create a share link.");
    } finally {
      setLoading(false);
    }
  }

  const sharePath = token ? `/s/${token}` : null;

  return (
    <div className="flex flex-col items-start gap-2 sm:items-end">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleShare}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <ShareIcon className="h-3.5 w-3.5 text-vx-cyan-400" />
          <span>
            {loading
              ? "Creating link…"
              : copied
                ? "✓ Link copied!"
                : token
                  ? "Copy share link"
                  : "Share read-only link"}
          </span>
        </button>

        {sharePath && (
          <a
            href={sharePath}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-vx-teal-500/50 bg-vx-mint-50 px-3.5 py-2.5 text-xs font-semibold text-vx-teal-600 transition hover:bg-vx-cyan-100/70"
          >
            <span>Open public view</span>
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </a>
        )}
      </div>

      {sharePath && (
        <p className="max-w-xs truncate font-mono text-[11px] text-slate-500" title={sharePath}>
          Read-only link: {sharePath}
        </p>
      )}

      {error && (
        <p role="alert" className="text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
