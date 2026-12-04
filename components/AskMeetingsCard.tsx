"use client";

import { useState } from "react";
import Link from "next/link";
import { SparklesIcon } from "./Icons";

type Citation = {
  meetingId: string;
  meetingTitle: string;
  time: string;
};

// Lets the user ask natural-language questions across all past meetings (on the
// Dashboard) or inside a single meeting (when meetingId is passed).
export default function AskMeetingsCard({
  meetingId,
  hasSavedMeetings = true,
}: {
  meetingId?: string;
  hasSavedMeetings?: boolean;
}) {
  const [question, setQuestion] = useState("");
  const [includeSamples, setIncludeSamples] = useState(!hasSavedMeetings);
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [error, setError] = useState<string | null>(null);

  const suggestions = meetingId
    ? [
        "What were the main decisions?",
        "Who owns each action item?",
        "Summarize this in one sentence.",
      ]
    : [
        "What did we decide across recent calls?",
        "What action items are still open?",
        "What feedback came up on pricing?",
      ];

  async function askQuestion(qText: string) {
    const trimmed = qText.trim();
    if (trimmed.length < 3 || loading) return;

    setLoading(true);
    setError(null);
    setAnswer(null);
    setCitations([]);

    try {
      const res = await fetch("/api/meetings/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          meetingId,
          includeSampleData: includeSamples,
        }),
      });
      const data = (await res.json().catch(() => null)) as {
        answer?: string;
        citations?: Citation[];
        error?: string;
      } | null;

      if (!res.ok || !data?.answer) {
        setError(data?.error ?? "Could not answer that question right now.");
        return;
      }

      setAnswer(data.answer);
      setCitations(data.citations ?? []);
    } catch {
      setError("Could not reach the Vinxa server.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-3xl border border-vx-cyan-100 bg-gradient-to-br from-white via-white to-vx-mint-50/70 p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-vx-teal-600">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-vx-mint-50 ring-1 ring-vx-cyan-100">
            <SparklesIcon className="h-3.5 w-3.5" />
          </span>
          <span>
            {meetingId ? "Ask Vinxa about this meeting" : "Ask Vinxa across past meetings"}
          </span>
        </div>

        {!meetingId && (
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-500">
            <input
              type="checkbox"
              checked={includeSamples}
              onChange={(e) => setIncludeSamples(e.target.checked)}
              className="rounded border-slate-300 text-vx-teal-600 focus:ring-vx-teal-500"
            />
            <span>Include sample meetings</span>
          </label>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void askQuestion(question);
        }}
        className="mt-3.5 flex flex-col gap-2.5 sm:flex-row"
      >
        <input
          type="text"
          suppressHydrationWarning
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder={
            meetingId
              ? "Ask anything discussed in this call…"
              : 'Ask across your calls (e.g. "What did we decide on pricing?")…'
          }
          maxLength={400}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm text-navy-900 placeholder:text-slate-400 focus:border-vx-teal-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 3}
          className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <SparklesIcon className="h-4 w-4 text-vx-cyan-400" />
          <span>{loading ? "Thinking…" : "Ask AI"}</span>
        </button>
      </form>

      {/* Quick suggestion pills */}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="text-[11px] font-medium text-slate-400">Try:</span>
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => {
              setQuestion(s);
              void askQuestion(s);
            }}
            disabled={loading}
            className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600 transition hover:border-vx-teal-500/60 hover:text-navy-900 disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      {error && (
        <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
          {error}
        </p>
      )}

      {answer && (
        <div className="mt-4 rounded-2xl border border-vx-cyan-100 bg-white p-4 shadow-2xs">
          <p className="text-sm leading-relaxed text-navy-900">{answer}</p>

          {citations.length > 0 && (
            <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5">
              <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                Sources:
              </span>
              {citations.map((c, idx) => (
                <Link
                  key={`${c.meetingId}-${idx}`}
                  href={`/meetings/${c.meetingId}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-vx-cyan-100 bg-vx-mint-50 px-2.5 py-0.5 text-xs font-medium text-vx-teal-600 hover:bg-vx-cyan-100/70"
                >
                  <span>{c.meetingTitle}</span>
                  <span className="font-mono text-[11px] text-slate-500">({c.time})</span>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
