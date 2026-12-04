import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import AppShell from "@/components/AppShell";
import AskMeetingsCard from "@/components/AskMeetingsCard";
import SampleBadge from "@/components/SampleBadge";
import MeetingsExplorer from "@/components/MeetingsExplorer";
import {
  BookmarkIcon,
  ListChecksIcon,
  MicIcon,
  SparklesIcon,
  TabIcon,
} from "@/components/Icons";
import { sampleMeetings } from "@/lib/sample-data";
import { listMeetings } from "@/lib/meetings-store";

export default function DashboardPage() {
  return (
    <AppShell>
      {/* SaaS Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-navy-800 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-7 text-white shadow-lg md:p-9">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-vx-cyan-400/15 blur-3xl"
        />
        <div className="relative flex flex-wrap items-center justify-between gap-6">
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-vx-teal-500/30 bg-vx-teal-500/10 px-3 py-1 text-xs font-medium text-vx-cyan-400">
              <SparklesIcon className="h-3.5 w-3.5" />
              <span>Zero-install live meeting intelligence</span>
            </div>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-white md:text-4xl">
              Clean meeting notes the moment the call ends.
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-300 md:text-base">
              Record from your microphone or a shared browser tab, stream live diarized speech-to-text, and share read-only notes before your next call starts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/record"
              className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-vx-teal-500 to-vx-cyan-400 px-6 py-3.5 text-sm font-semibold text-navy-950 shadow-md transition hover:scale-[1.01] hover:opacity-95"
            >
              <MicIcon className="h-4 w-4" />
              <span>New Recording</span>
            </Link>
          </div>
        </div>
      </div>

      <Suspense fallback={<p className="mt-8 text-sm text-slate-500">Loading your workspace…</p>}>
        <SavedMeetingsSection />
      </Suspense>

      {/* Clearly labeled sample meetings */}
      <div className="mt-12 border-t border-slate-200/80 pt-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-slate-700">Reference examples</h2>
            <SampleBadge text="Sample data" />
          </div>
          <span className="text-xs text-slate-400">Demo meetings for UI preview</span>
        </div>

        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {sampleMeetings.map((m) => {
            const isTab = m.source === "Browser tab";
            return (
              <Link
                key={m.id}
                href={`/meetings/${m.id}`}
                className="group rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-xs transition hover:border-vx-teal-500/60 hover:bg-white hover:shadow-md"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                      {isTab ? <TabIcon className="h-4 w-4" /> : <MicIcon className="h-4 w-4" />}
                    </span>
                    <h3 className="font-semibold text-navy-900 group-hover:text-vx-teal-600">
                      {m.title}
                    </h3>
                  </div>
                </div>
                <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-600">{m.summary}</p>
                <p className="mt-3 text-[11px] font-medium text-slate-400">
                  {m.date} · {m.duration} · {m.source}
                </p>
              </Link>
            );
          })}
        </div>
      </div>
    </AppShell>
  );
}

async function SavedMeetingsSection() {
  await connection();
  const saved = await listMeetings();

  const totalMeetings = saved.length;
  const totalLines = saved.reduce((sum, m) => sum + m.transcript.length, 0);
  const totalActions = saved.reduce((sum, m) => sum + m.actionItems.length, 0);
  const totalHighlights = saved.reduce((sum, m) => sum + m.highlights.length, 0);

  return (
    <section className="mt-7">
      {/* 4 Crisp SaaS Stat Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Meetings</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900/5 text-navy-900">
              <MicIcon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-navy-900">{totalMeetings}</p>
          <p className="mt-0.5 text-xs text-slate-400">Recorded in this workspace</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Transcript lines</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-vx-mint-50 text-vx-teal-600">
              <SparklesIcon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-vx-teal-600">{totalLines}</p>
          <p className="mt-0.5 text-xs text-slate-400">Diarized &amp; timestamped</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Action items</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
              <ListChecksIcon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-indigo-600">{totalActions}</p>
          <p className="mt-0.5 text-xs text-slate-400">Extracted from calls</p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Highlights</p>
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-50 text-amber-600">
              <BookmarkIcon className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-2 text-3xl font-semibold tracking-tight text-amber-600">{totalHighlights}</p>
          <p className="mt-0.5 text-xs text-slate-400">Bookmarked live moments</p>
        </div>
      </div>

      <div className="mt-6">
        <AskMeetingsCard hasSavedMeetings={saved.length > 0} />
      </div>

      <MeetingsExplorer meetings={saved} />
    </section>
  );
}
