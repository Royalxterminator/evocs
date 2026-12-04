"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import RecordingPanel from "@/components/RecordingPanel";
import { ArrowLeftIcon, MicIcon, TabIcon } from "@/components/Icons";

export default function LiveRecordingView() {
  const searchParams = useSearchParams();
  const audioSource = searchParams.get("source") === "tab" ? "tab" : "mic";
  const isTab = audioSource === "tab";

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Link href="/record" className="inline-flex items-center gap-1 hover:text-navy-900">
              <ArrowLeftIcon className="h-3.5 w-3.5" />
              <span>Audio source</span>
            </Link>
            <span>/</span>
            <span className="text-vx-teal-600">Live Studio</span>
          </div>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h1 className="text-3xl font-semibold tracking-tight text-navy-900">
              Recording Studio
            </h1>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-navy-800 shadow-2xs">
              {isTab ? (
                <TabIcon className="h-3.5 w-3.5 text-indigo-600" />
              ) : (
                <MicIcon className="h-3.5 w-3.5 text-vx-teal-600" />
              )}
              <span>{isTab ? "Browser Tab Audio" : "Microphone"}</span>
            </span>
          </div>
        </div>

        <Link
          href="/record"
          className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 shadow-2xs transition hover:bg-slate-50"
        >
          Switch source
        </Link>
      </div>

      <RecordingPanel source={audioSource} />
    </>
  );
}
