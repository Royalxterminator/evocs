"use client";

import { useState } from "react";
import Link from "next/link";
import type { Meeting } from "@/lib/sample-data";
import {
  BookmarkIcon,
  CalendarIcon,
  CheckCircleIcon,
  ClockIcon,
  ListChecksIcon,
  MicIcon,
  SearchIcon,
  TabIcon,
} from "./Icons";

// Interactive client explorer for your real recorded meetings: lets you search
// across titles, summaries, and spoken transcript lines instantly.
export default function MeetingsExplorer({ meetings }: { meetings: Meeting[] }) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const filtered = q
    ? meetings.filter(
        (m) =>
          m.title.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q) ||
          m.transcript.some((l) => l.text.toLowerCase().includes(q)),
      )
    : meetings;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <h2 className="text-lg font-semibold text-navy-900">Recorded meetings</h2>
          <span className="rounded-full bg-navy-900 px-2.5 py-0.5 text-xs font-semibold text-vx-cyan-400">
            {meetings.length}
          </span>
        </div>

        {meetings.length > 0 && (
          <div className="relative w-full sm:w-72">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              suppressHydrationWarning
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search titles, notes, or speech…"
              className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3.5 pl-9 text-sm text-navy-900 shadow-xs placeholder:text-slate-400 focus:border-vx-teal-500 focus:outline-none"
            />
          </div>
        )}
      </div>

      {meetings.length === 0 ? (
        <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/80 px-6 py-12 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-vx-mint-50 text-vx-teal-600 ring-1 ring-vx-cyan-100">
            <MicIcon className="h-6 w-6" />
          </div>
          <h3 className="mt-3 text-base font-semibold text-navy-900">No recordings yet</h3>
          <p className="mt-1 max-w-md text-sm text-slate-500">
            Start a microphone or browser-tab recording to stream live speech-to-text and generate instant Gemini notes.
          </p>
          <Link
            href="/record"
            className="mt-4 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-navy-800"
          >
            <MicIcon className="h-4 w-4" />
            <span>Record your first call</span>
          </Link>
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-4 rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No recorded meetings matched <strong>“{query}”</strong>.
        </div>
      ) : (
        <div className="mt-4 grid gap-4">
          {filtered.map((m) => {
            const realDecisions = m.decisions.filter((d) => d !== "Not specified").length;
            const previewLines = m.transcript.slice(0, 2);
            const isTab = m.source === "Browser tab";

            return (
              <Link
                key={m.id}
                href={`/meetings/${m.id}`}
                className="group block rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs transition duration-200 hover:-translate-y-0.5 hover:border-vx-teal-500/70 hover:shadow-md"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <span
                      className={`mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                        isTab
                          ? "bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100"
                          : "bg-vx-mint-50 text-vx-teal-600 ring-1 ring-vx-cyan-100"
                      }`}
                    >
                      {isTab ? <TabIcon className="h-5 w-5" /> : <MicIcon className="h-5 w-5" />}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-semibold text-navy-900 transition group-hover:text-vx-teal-600">
                          {m.title}
                        </h3>
                        {(m.notesStatus === "failed" || m.notesStatus === "pending") && (
                          <span className="rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                            Retry needed
                          </span>
                        )}
                        {m.shareToken && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700">
                            Shared
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
                          {m.date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ClockIcon className="h-3.5 w-3.5 text-slate-400" />
                          {m.duration}
                        </span>
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                          {m.source}
                        </span>
                      </div>
                    </div>
                  </div>

                  <span className="text-xs font-semibold text-vx-teal-600 opacity-0 transition group-hover:opacity-100">
                    Open workspace →
                  </span>
                </div>

                {/* Overview */}
                <p className="mt-4 line-clamp-2 text-sm leading-relaxed text-slate-700">
                  {m.summary || "Transcript saved safely. Open this meeting to retry AI note generation."}
                </p>

                {/* Metric pills */}
                <div className="mt-4 flex flex-wrap gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                    {m.transcript.length} {m.transcript.length === 1 ? "line" : "lines"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-vx-mint-50 px-2.5 py-1 font-medium text-vx-teal-600">
                    <CheckCircleIcon className="h-3.5 w-3.5" />
                    {realDecisions} {realDecisions === 1 ? "decision" : "decisions"}
                  </span>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-2.5 py-1 font-medium text-indigo-600">
                    <ListChecksIcon className="h-3.5 w-3.5" />
                    {m.actionItems.length} action {m.actionItems.length === 1 ? "item" : "items"}
                  </span>
                  {m.highlights.length > 0 && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 font-medium text-amber-800">
                      <BookmarkIcon className="h-3.5 w-3.5" />
                      {m.highlights.length} {m.highlights.length === 1 ? "highlight" : "highlights"}
                    </span>
                  )}
                </div>

                {/* Transcript preview */}
                {previewLines.length > 0 && (
                  <div className="mt-4 rounded-xl border border-slate-100 bg-slate-50/90 p-3.5">
                    <div className="space-y-1.5 text-xs text-slate-700">
                      {previewLines.map((line, i) => (
                        <p key={i} className="truncate">
                          <span className="font-mono text-slate-400">{line.time}</span>{" "}
                          <span className="font-semibold text-navy-800">{line.speaker}:</span>{" "}
                          <span className="text-slate-600">{line.text}</span>
                        </p>
                      ))}
                      {m.transcript.length > 2 && (
                        <p className="pt-0.5 font-medium text-vx-teal-600">
                          + {m.transcript.length - 2} more transcript lines
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
