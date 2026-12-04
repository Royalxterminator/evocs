"use client";

import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { Meeting } from "@/lib/sample-data";
import {
  BookmarkIcon,
  CheckCircleIcon,
  CopyIcon,
  ListChecksIcon,
  SearchIcon,
  SparklesIcon,
} from "./Icons";

function toSeconds(mmss: string): number {
  const parts = mmss.split(":").map(Number);
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) return 0;
  return parts[0] * 60 + parts[1];
}

const SPEAKER_STYLES = [
  "bg-vx-mint-50 text-vx-teal-600 ring-vx-cyan-100",
  "bg-indigo-50 text-indigo-600 ring-indigo-100",
  "bg-violet-50 text-violet-600 ring-violet-100",
  "bg-sky-50 text-sky-600 ring-sky-100",
];

function speakerBadgeStyle(speaker: string) {
  const num = parseInt(speaker.replace(/\D/g, ""), 10);
  if (Number.isNaN(num) || num < 1) return "bg-slate-100 text-slate-600 ring-slate-200";
  return SPEAKER_STYLES[(num - 1) % SPEAKER_STYLES.length];
}

function speakerShort(speaker: string) {
  const num = parseInt(speaker.replace(/\D/g, ""), 10);
  return Number.isNaN(num) ? "S?" : `S${num}`;
}

function formatAsMarkdown(meeting: Meeting): string {
  const lines: string[] = [
    `# ${meeting.title}`,
    `_${meeting.date} · ${meeting.duration} · ${meeting.source}_`,
    "",
    "## Summary",
    meeting.summary || "Not generated yet.",
    "",
    ...(meeting.keyPoints && meeting.keyPoints.length > 0
      ? ["## Key Points", ...meeting.keyPoints.map((p) => `- ${p}`), ""]
      : []),
    "## Decisions",
    ...meeting.decisions.map((d) => `- ${d}`),
    "",
    "## Action Items",
    ...(meeting.actionItems.length === 0
      ? ["- Not specified"]
      : meeting.actionItems.map(
          (a) => `- **${a.task}** (Owner: ${a.owner} · Due: ${a.due})`,
        )),
  ];
  if (meeting.highlights.length > 0) {
    lines.push(
      "",
      "## Highlights",
      ...meeting.highlights.map((h) => `- \`${h.time}\` ${h.label}`),
    );
  }
  return lines.join("\n");
}

// Shows one meeting's notes. Used by BOTH the owner's notes page and the
// public shared page, so the two always look the same.
export default function NotesView({ meeting }: { meeting: Meeting }) {
  const [activeLine, setActiveLine] = useState<number | null>(null);
  const [search, setSearch] = useState("");
  const [copiedMd, setCopiedMd] = useState(false);
  const lineRefs = useRef<(HTMLDivElement | null)[]>([]);
  const clearTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function handleCopyMarkdown() {
    try {
      await navigator.clipboard.writeText(formatAsMarkdown(meeting));
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2200);
    } catch {
      setCopiedMd(false);
    }
  }

  function jumpToHighlight(timeStr: string) {
    if (meeting.transcript.length === 0) return;
    // Clear any transcript filter first (synchronously) so the target line is
    // guaranteed to be rendered before we try to scroll to it.
    flushSync(() => setSearch(""));

    const targetSec = toSeconds(timeStr);
    let bestIdx = 0;
    let bestDiff = Infinity;
    meeting.transcript.forEach((line, i) => {
      const diff = Math.abs(toSeconds(line.time) - targetSec);
      if (diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    });

    requestAnimationFrame(() => {
      const el = lineRefs.current[bestIdx];
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      setActiveLine(bestIdx);
      if (clearTimerRef.current) clearTimeout(clearTimerRef.current);
      clearTimerRef.current = setTimeout(() => setActiveLine(null), 2600);
    });
  }

  const q = search.trim().toLowerCase();

  return (
    <div className="space-y-6">
      {/* Executive Summary */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-vx-teal-600">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-vx-mint-50 ring-1 ring-vx-cyan-100">
              <SparklesIcon className="h-3.5 w-3.5" />
            </span>
            <span>Executive Summary</span>
          </div>

          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100"
          >
            <CopyIcon className="h-3.5 w-3.5 text-slate-500" />
            <span>{copiedMd ? "✓ Copied Markdown!" : "Copy notes (Markdown)"}</span>
          </button>
        </div>

        <p
          className={`mt-3.5 text-[15px] leading-relaxed ${
            meeting.summary ? "text-slate-700" : "italic text-slate-400"
          }`}
        >
          {meeting.summary || "Not generated yet."}
        </p>

        {meeting.keyPoints && meeting.keyPoints.length > 0 && (
          <ul className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-sm text-slate-700">
            {meeting.keyPoints.map((p, i) => (
              <li key={i} className="flex items-start gap-2.5">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-vx-teal-500" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Decisions */}
        <section className="rounded-3xl border border-vx-cyan-100 bg-gradient-to-b from-vx-mint-50/90 to-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-vx-teal-600">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-vx-teal-600 shadow-2xs ring-1 ring-vx-cyan-100">
              <CheckCircleIcon className="h-4 w-4" />
            </span>
            <span>Decisions</span>
          </div>

          <ul className="mt-4 space-y-2.5 text-sm text-slate-700">
            {meeting.decisions.map((d, i) => (
              <li
                key={i}
                className="flex items-start gap-2.5 rounded-2xl border border-vx-cyan-100/70 bg-white/90 p-3.5 shadow-2xs"
              >
                <CheckCircleIcon
                  className={`mt-0.5 h-4 w-4 shrink-0 ${
                    d === "Not specified" ? "text-slate-300" : "text-vx-teal-500"
                  }`}
                />
                <span className={d === "Not specified" ? "italic text-slate-400" : "font-medium text-navy-900"}>
                  {d}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* Action items */}
        <section className="rounded-3xl border border-indigo-100 bg-gradient-to-b from-indigo-50/70 to-white p-6 shadow-xs">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-indigo-600">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-indigo-600 shadow-2xs ring-1 ring-indigo-100">
              <ListChecksIcon className="h-4 w-4" />
            </span>
            <span>Action Items</span>
          </div>

          {meeting.actionItems.length === 0 ? (
            <div className="mt-4 rounded-2xl border border-indigo-100/60 bg-white/90 p-3.5 text-sm italic text-slate-400">
              Not specified
            </div>
          ) : (
            <ul className="mt-4 space-y-3">
              {meeting.actionItems.map((a, i) => (
                <li
                  key={i}
                  className="rounded-2xl border border-indigo-100/80 bg-white p-4 shadow-2xs"
                >
                  <p className="text-sm font-semibold text-navy-900">{a.task}</p>
                  <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-slate-600">
                      Owner:{" "}
                      <strong
                        className={
                          a.owner === "Not specified"
                            ? "font-normal italic text-slate-400"
                            : "font-semibold text-navy-900"
                        }
                      >
                        {a.owner}
                      </strong>
                    </span>
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-1 text-indigo-700">
                      Due:{" "}
                      <strong
                        className={
                          a.due === "Not specified"
                            ? "font-normal italic text-indigo-400"
                            : "font-semibold text-indigo-900"
                        }
                      >
                        {a.due}
                      </strong>
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Highlights — click any highlight to jump to the matching transcript line */}
      {meeting.highlights.length > 0 && (
        <section className="rounded-3xl border border-amber-200/90 bg-gradient-to-r from-amber-50/60 via-white to-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-amber-700">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-100/80 text-amber-700">
                <BookmarkIcon className="h-3.5 w-3.5" />
              </span>
              <span>★ Meeting Highlights</span>
            </div>
            <span className="text-xs text-slate-500">
              Click a moment to jump to the closest transcript line (no audio playback).
            </span>
          </div>
          <div className="mt-4 flex flex-wrap gap-2.5">
            {meeting.highlights.map((h, i) => (
              <button
                key={i}
                type="button"
                onClick={() => jumpToHighlight(h.time)}
                className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1.5 text-sm font-medium text-amber-950 shadow-2xs transition hover:-translate-y-0.5 hover:bg-amber-100 hover:shadow-sm"
              >
                <span className="rounded-full bg-amber-200/70 px-2 py-0.5 font-mono text-xs font-semibold text-amber-900">
                  {h.time}
                </span>
                <span>{h.label}</span>
                <span className="text-xs text-amber-700">↓</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Searchable Transcript */}
      <section className="rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs md:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Transcript
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
              {meeting.transcript.length} {meeting.transcript.length === 1 ? "line" : "lines"}
            </span>
          </div>

          {meeting.transcript.length > 2 && (
            <div className="relative w-full sm:w-64">
              <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                suppressHydrationWarning
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter transcript…"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-1.5 pr-3 pl-8 text-xs text-navy-900 placeholder:text-slate-400 focus:border-vx-teal-500 focus:bg-white focus:outline-none"
              />
            </div>
          )}
        </div>

        <div className="mt-4 space-y-1">
          {meeting.transcript.map((line, i) => {
            const matches =
              !q ||
              line.text.toLowerCase().includes(q) ||
              line.speaker.toLowerCase().includes(q);
            if (!matches) return null;

            const isHighlighted = activeLine === i;
            return (
              <div
                key={i}
                ref={(el) => {
                  lineRefs.current[i] = el;
                }}
                className={`flex items-start gap-3.5 rounded-2xl px-3 py-3 transition-colors duration-500 ${
                  isHighlighted
                    ? "bg-amber-100/90 ring-1 ring-amber-300"
                    : "hover:bg-slate-50/80"
                }`}
              >
                <span
                  className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-xs font-bold ring-1 ${speakerBadgeStyle(
                    line.speaker,
                  )}`}
                >
                  {speakerShort(line.speaker)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-semibold text-navy-900">{line.speaker}</span>
                    <span className="font-mono text-[11px] text-slate-400">{line.time}</span>
                  </div>
                  <p className="mt-0.5 text-sm leading-relaxed text-slate-700">{line.text}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
