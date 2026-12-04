import { Suspense } from "react";
import Link from "next/link";
import { connection } from "next/server";
import AppShell from "@/components/AppShell";
import AskMeetingsCard from "@/components/AskMeetingsCard";
import NotesView from "@/components/NotesView";
import RetryNotesButton from "@/components/RetryNotesButton";
import SampleBadge from "@/components/SampleBadge";
import ShareButton from "@/components/ShareButton";
import WebhookSender from "@/components/WebhookSender";
import {
  ArrowLeftIcon,
  CalendarIcon,
  ClockIcon,
  ExternalLinkIcon,
  MicIcon,
  TabIcon,
} from "@/components/Icons";
import { findSampleMeeting } from "@/lib/sample-data";
import { getMeeting } from "@/lib/meetings-store";

export default function MeetingNotesPage(props: PageProps<"/meetings/[id]">) {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-slate-500">Loading notes…</p>}>
        <MeetingContent params={props.params} />
      </Suspense>
    </AppShell>
  );
}

async function MeetingContent({
  params,
}: Pick<PageProps<"/meetings/[id]">, "params">) {
  await connection();
  const { id } = await params;

  const savedMeeting = await getMeeting(id);
  const sampleMeeting = savedMeeting ? undefined : findSampleMeeting(id);
  const meeting = savedMeeting ?? sampleMeeting;
  const isSample = Boolean(sampleMeeting);

  if (!meeting) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-xs">
        <h1 className="text-2xl font-semibold text-navy-900">Meeting not found</h1>
        <p className="mt-2 text-sm text-slate-600">This meeting does not exist or was removed.</p>
        <Link
          href="/"
          className="mt-6 inline-flex items-center gap-2 rounded-xl bg-navy-900 px-5 py-2.5 text-sm font-semibold text-white"
        >
          <ArrowLeftIcon className="h-4 w-4" />
          <span>Back to dashboard</span>
        </Link>
      </div>
    );
  }

  const isTab = meeting.source === "Browser tab";

  return (
    <>
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-navy-900"
      >
        <ArrowLeftIcon className="h-3.5 w-3.5" />
        <span>Back to meetings</span>
      </Link>

      <div className="mt-3 mb-7 flex flex-wrap items-start justify-between gap-4 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs md:p-7">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-semibold tracking-tight text-navy-900 md:text-3xl">
              {meeting.title}
            </h1>
            {isSample && <SampleBadge text="Sample data" />}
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
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
              {isTab ? (
                <TabIcon className="h-3.5 w-3.5 text-indigo-600" />
              ) : (
                <MicIcon className="h-3.5 w-3.5 text-vx-teal-600" />
              )}
              {meeting.source}
            </span>
          </div>
        </div>

        {isSample ? (
          <Link
            href="/s/demo"
            className="inline-flex items-center gap-1.5 rounded-xl border border-vx-teal-500/50 bg-vx-mint-50 px-4 py-2.5 text-xs font-semibold text-vx-teal-600 hover:bg-vx-cyan-100/70"
          >
            <span>View shared page (demo)</span>
            <ExternalLinkIcon className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <ShareButton meetingId={meeting.id} existingToken={meeting.shareToken} />
        )}
      </div>

      {/* "pending" means generation never finished (e.g. tab closed or network
          dropped mid-request), so offer Retry for it as well as for "failed". */}
      {!isSample && (meeting.notesStatus === "failed" || meeting.notesStatus === "pending") && (
        <RetryNotesButton meetingId={meeting.id} initialError={meeting.notesError} />
      )}

      <div className="mb-6 space-y-4">
        <AskMeetingsCard meetingId={meeting.id} />
        <WebhookSender meeting={meeting} isSample={isSample} />
      </div>

      <NotesView meeting={meeting} />
    </>
  );
}
