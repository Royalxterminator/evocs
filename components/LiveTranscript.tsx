"use client";

import { useEffect, useRef } from "react";
import { formatTime } from "@/lib/format";
import type { ConnectionStatus, TranscriptLine } from "@/lib/useLiveTranscript";
import { MicIcon } from "./Icons";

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

export default function LiveTranscript({
  lines,
  interim,
  status,
  isRecording,
}: {
  lines: TranscriptLine[];
  interim: string;
  status: ConnectionStatus;
  isRecording: boolean;
}) {
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [lines, interim]);

  const empty = lines.length === 0 && !interim;

  return (
    <section className="mt-6 rounded-3xl border border-slate-200/90 bg-white p-6 shadow-xs md:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2.5">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-600">
            Live Transcript
          </h2>
          {lines.length > 0 && (
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
              {lines.length} {lines.length === 1 ? "turn" : "turns"}
            </span>
          )}
        </div>
        <ConnectionBadge status={status} />
      </div>

      {empty ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 px-6 py-14 text-center">
          <div
            className={`flex h-12 w-12 items-center justify-center rounded-2xl ${
              isRecording
                ? "bg-vx-mint-50 text-vx-teal-600 ring-1 ring-vx-cyan-100"
                : "bg-slate-100 text-slate-400"
            }`}
          >
            <MicIcon className="h-6 w-6" />
          </div>
          {isRecording ? (
            <>
              <p className="mt-3 font-semibold text-navy-900">Listening for speech…</p>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Speak naturally. Draft words appear immediately and lock in with speaker labels.
              </p>
            </>
          ) : status === "closed" ? (
            <>
              <p className="mt-3 font-semibold text-navy-900">No speech was detected</p>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Check your selected microphone or tab audio and start a new recording.
              </p>
            </>
          ) : (
            <>
              <p className="mt-3 font-semibold text-navy-900">Ready to stream transcript</p>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Press <strong>Start recording</strong> above to stream real-time diarized captions.
              </p>
            </>
          )}
        </div>
      ) : (
        <div className="mt-4 max-h-[26rem] space-y-1 overflow-y-auto pr-2">
          {lines.map((line) => (
            <div
              key={line.id}
              className="flex items-start gap-3.5 rounded-2xl px-3 py-3 transition hover:bg-slate-50/80"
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
                  <span className="font-mono text-[11px] text-slate-400">
                    {formatTime(line.time)}
                  </span>
                </div>
                <p className="mt-0.5 text-sm leading-relaxed text-slate-800">{line.text}</p>
              </div>
            </div>
          ))}

          {interim && (
            <div className="flex items-start gap-3.5 rounded-2xl border border-dashed border-vx-teal-500/30 bg-vx-mint-50/50 px-3 py-3">
              <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-vx-teal-500/15 text-[10px] font-bold uppercase text-vx-teal-600">
                live
              </span>
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-medium text-vx-teal-600">Speaking now…</span>
                <p className="mt-0.5 text-sm italic text-slate-600">{interim}</p>
              </div>
            </div>
          )}
          <div ref={endRef} />
        </div>
      )}
    </section>
  );
}

function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const map: Record<ConnectionStatus, { label: string; cls: string; dot: string }> = {
    idle: { label: "Standby", cls: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
    connecting: { label: "Connecting…", cls: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
    live: {
      label: "Streaming live",
      cls: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
      dot: "vx-pulse bg-emerald-500",
    },
    finishing: { label: "Finishing…", cls: "bg-amber-50 text-amber-700", dot: "bg-amber-500" },
    closed: { label: "Stream complete", cls: "bg-slate-100 text-slate-600", dot: "bg-slate-400" },
    error: { label: "Connection issue", cls: "bg-red-50 text-red-700", dot: "bg-red-500" },
  };
  const { label, cls, dot } = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium ${cls}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label}
    </span>
  );
}
