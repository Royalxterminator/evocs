import { Suspense } from "react";
import { connection } from "next/server";
import Logo from "@/components/Logo";
import NotesView from "@/components/NotesView";
import SampleBadge from "@/components/SampleBadge";
import { CalendarIcon, ClockIcon } from "@/components/Icons";
import { sampleMeetings } from "@/lib/sample-data";
import { getPublicMeetingByToken } from "@/lib/meetings-store";

// Public, read-only page. No sidebar, no edit/delete controls, and no internal
// meeting IDs or owner data. The server looks up the random share token and
// returns ONLY the public notes and transcript for that single meeting.
export default function SharedNotesPage(props: PageProps<"/s/[token]">) {
  return (
    <div className="min-h-screen">
      <header className="border-b border-navy-800 bg-navy-950 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <Logo />
          <span className="rounded-full border border-vx-teal-500/30 bg-vx-teal-500/10 px-3 py-1 text-xs font-medium text-vx-cyan-400">
            Read-only shared notes
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-5 py-10">
        <Suspense fallback={<p className="text-slate-500">Loading shared notes…</p>}>
          <SharedContent params={props.params} />
        </Suspense>
      </main>
    </div>
  );
}

async function SharedContent({
  params,
}: Pick<PageProps<"/s/[token]">, "params">) {
  await connection();
  const { token } = await params;

  const isDemo = token === "demo";
  const meeting = isDemo ? sampleMeetings[0] : await getPublicMeetingByToken(token);

  if (!meeting) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-xs">
        <h1 className="text-2xl font-semibold text-navy-900">This link is not valid</h1>
        <p className="mt-2 text-sm text-slate-600">
          The shared notes could not be found. Check that you copied the full link, or ask the
          meeting host for a new link.
        </p>
      </div>
    );
  }

  return (
    <>
      <div className="mb-7 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs md:p-7">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-2xl font-semibold tracking-tight text-navy-900 md:text-3xl">
            {meeting.title}
          </h1>
          {isDemo && <SampleBadge text="Sample data — demo share page" />}
        </div>

        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            <CalendarIcon className="h-3.5 w-3.5 text-slate-400" />
            {meeting.date}
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
            <ClockIcon className="h-3.5 w-3.5 text-slate-400" />
            {meeting.duration}
          </span>
        </div>
      </div>

      <NotesView meeting={meeting} />

      <footer className="mt-10 border-t border-slate-200/80 pt-6 text-center text-xs text-slate-400">
        Shared via Vinxa · Read-only view (editing and deleting are disabled)
      </footer>
    </>
  );
}
