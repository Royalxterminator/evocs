"use client";

import { useRef, useState } from "react";
import { useAudioRecorder, type AudioSource } from "@/lib/useAudioRecorder";
import { useLiveTranscript } from "@/lib/useLiveTranscript";
import { formatTime } from "@/lib/format";
import type { Highlight } from "@/lib/sample-data";
import { BookmarkIcon, MicIcon, SparklesIcon, TabIcon } from "./Icons";
import LiveTranscript from "./LiveTranscript";

type NotesFlowState = "idle" | "saving" | "generating" | "too_short" | "save_error";

const MIN_TRANSCRIPT_CHARS = 20;
// Multipliers for the 10-bar live voice equalizer driven by real PCM audioLevel.
const BAR_WEIGHTS = [0.45, 0.75, 1.0, 0.65, 0.9, 1.0, 0.8, 0.6, 0.85, 0.5];

export default function RecordingPanel({ source }: { source: AudioSource }) {
  const transcript = useLiveTranscript();
  const [notesState, setNotesState] = useState<NotesFlowState>("idle");
  const [notesMessage, setNotesMessage] = useState<string | null>(null);
  const [highlights, setHighlights] = useState<Highlight[]>([]);
  const [highlightLabel, setHighlightLabel] = useState("");
  const highlightsRef = useRef<Highlight[]>([]);

  const { status, error, elapsedSec, audioLevel, start, stop } = useAudioRecorder(source, {
    // Every 100 ms piece of audio goes straight to the transcription service.
    onChunk: transcript.sendAudio,
    // Before recording starts: clear old text, open the connection, note the start time.
    beforeRecord: async () => {
      setNotesState("idle");
      setNotesMessage(null);
      setHighlights([]);
      highlightsRef.current = [];
      setHighlightLabel("");
      transcript.reset();
      await transcript.connect();
      transcript.markAudioStart();
    },
    // After recording ends: wait for the last words, save the transcript,
    // then ask the server to generate AI meeting notes.
    onEnded: (durationSec) => {
      void (async () => {
        const finalLines = await transcript.finish();
        const combinedText = finalLines.map((l) => l.text).join(" ").trim();

        if (finalLines.length === 0 || combinedText.length < MIN_TRANSCRIPT_CHARS) {
          setNotesState("too_short");
          setNotesMessage(
            finalLines.length === 0
              ? "No speech was detected, so we did not generate notes. Try speaking closer to the microphone and record again."
              : "The recording was too short to summarize. Speak a couple of full sentences and try again.",
          );
          return;
        }

        // Step 1: Save the transcript on the server first so nothing is lost if AI fails.
        setNotesState("saving");
        let meetingId: string;
        try {
          const saveRes = await fetch("/api/meetings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              source: source === "tab" ? "Browser tab" : "Microphone",
              duration: formatTime(durationSec),
              highlights: highlightsRef.current,
              transcript: finalLines.map((l) => ({
                time: formatTime(l.time),
                speaker: l.speaker,
                text: l.text,
              })),
            }),
          });
          const savedData = (await saveRes.json().catch(() => null)) as {
            meeting?: { id: string };
            error?: string;
          } | null;
          if (!saveRes.ok || !savedData?.meeting?.id) {
            setNotesState("save_error");
            setNotesMessage(savedData?.error ?? "Could not save your transcript.");
            return;
          }
          meetingId = savedData.meeting.id;
        } catch {
          setNotesState("save_error");
          setNotesMessage("Could not reach the Vinxa server to save your transcript.");
          return;
        }

        // Step 2: Generate AI summary, decisions, and action items on the server.
        setNotesState("generating");
        try {
          await fetch(`/api/meetings/${meetingId}/generate-notes`, {
            method: "POST",
          });
        } catch {
          // Even if note generation failed, the transcript is saved on /meetings/[id]
          // along with a Retry button.
        }

        // Use a full page navigation so the freshly saved notes page always loads
        // cleanly and never stalls on client-side router prefetching.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- intentional full reload (see above)
        window.location.assign(`/meetings/${meetingId}`);
      })();
    },
  });

  const isRecording = status === "recording";
  const isRequesting = status === "requesting";
  const isFinishing = transcript.status === "finishing";
  const isProcessingNotes = notesState === "saving" || notesState === "generating";
  const shownError = error ?? transcript.error;

  function handleHighlight() {
    if (!isRecording) return;
    const item: Highlight = {
      time: formatTime(elapsedSec),
      label: highlightLabel.trim() || "Highlighted moment",
    };
    highlightsRef.current = [...highlightsRef.current, item];
    setHighlights(highlightsRef.current);
    setHighlightLabel("");
  }

  const statusText = isRecording
    ? "Live · Recording"
    : isRequesting
      ? "Requesting permission…"
      : status === "idle"
        ? "Studio Ready"
        : status === "stopped"
          ? isFinishing
            ? "Finalizing stream…"
            : notesState === "saving"
              ? "Saving transcript…"
              : notesState === "generating"
                ? "Generating Gemini notes…"
                : "Stopped"
          : "Not recording";

  return (
    <div>
      {/* Studio Control Console */}
      <div
        className={`rounded-3xl border p-6 shadow-md transition duration-300 md:p-7 ${
          isRecording
            ? "border-navy-700 bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 text-white"
            : "border-slate-200/90 bg-white text-navy-900"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-5">
          {/* Left: Status + Timer + Real Voice Meter */}
          <div className="flex flex-wrap items-center gap-5">
            <div
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                isRecording
                  ? "border-red-500/40 bg-red-500/15 text-red-300"
                  : "border-slate-200 bg-slate-50 text-slate-600"
              }`}
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${
                  isRecording ? "vx-pulse bg-red-500" : "bg-slate-400"
                }`}
              />
              <span>{statusText}</span>
            </div>

            <div className="font-mono text-3xl font-semibold tracking-tight md:text-4xl">
              {formatTime(elapsedSec)}
            </div>

            {/* Real 10-bar PCM audio level meter */}
            <div
              aria-label="Live audio input level"
              title="Real-time microphone/tab audio level"
              className="flex h-8 items-center gap-1 px-2"
            >
              {BAR_WEIGHTS.map((w, i) => {
                const activeHeight = isRecording
                  ? Math.max(16, Math.round(Math.min(1, audioLevel * w) * 100))
                  : 18;
                return (
                  <span
                    key={i}
                    style={{ height: `${activeHeight}%` }}
                    className={`w-1 rounded-full transition-all duration-75 ${
                      isRecording ? "bg-vx-cyan-400" : "bg-slate-200"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          {/* Right: Primary Start / Stop CTA */}
          <div className="flex flex-wrap items-center gap-3">
            {!isRecording ? (
              <button
                type="button"
                onClick={start}
                disabled={isRequesting || isFinishing || isProcessingNotes}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-red-500 px-6 py-3.5 text-sm font-semibold text-white shadow-md transition hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {source === "tab" ? <TabIcon className="h-4 w-4" /> : <MicIcon className="h-4 w-4" />}
                <span>{status === "stopped" ? "Record again" : "Start recording"}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={stop}
                className="inline-flex items-center gap-2.5 rounded-2xl bg-gradient-to-r from-vx-teal-500 to-vx-cyan-400 px-6 py-3.5 text-sm font-semibold text-navy-950 shadow-md transition hover:opacity-95"
              >
                <SparklesIcon className="h-4 w-4" />
                <span>Stop &amp; generate notes</span>
              </button>
            )}
          </div>
        </div>

        {/* Bottom bar inside console: Live Highlight Moment controls + Latency */}
        <div
          className={`mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 ${
            isRecording ? "border-navy-700/80" : "border-slate-100"
          }`}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {isRecording && (
              <input
                type="text"
                value={highlightLabel}
                onChange={(e) => setHighlightLabel(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleHighlight();
                  }
                }}
                placeholder="Bookmark note (optional, e.g. Key decision)…"
                maxLength={60}
                className="w-64 rounded-xl border border-navy-700 bg-navy-950/70 px-3.5 py-2 text-xs text-white placeholder:text-slate-400 focus:border-vx-cyan-400 focus:outline-none"
              />
            )}
            <button
              type="button"
              onClick={handleHighlight}
              disabled={!isRecording}
              title={isRecording ? "Bookmark this timestamp" : "Start recording to bookmark moments"}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 ${
                isRecording
                  ? "border-amber-400/40 bg-amber-400/15 text-amber-300 hover:bg-amber-400/25"
                  : "border-amber-200 bg-amber-50 text-amber-800"
              }`}
            >
              <BookmarkIcon className="h-3.5 w-3.5" />
              <span>Highlight moment</span>
            </button>
          </div>

          {transcript.lag ? (
            <p className={`text-xs ${isRecording ? "text-slate-400" : "text-slate-500"}`}>
              Stream lag: <strong className={isRecording ? "text-vx-cyan-400" : "text-navy-900"}>
                {(transcript.lag.lastMs / 1000).toFixed(1)}s
              </strong>{" "}
              (avg {(transcript.lag.avgMs / 1000).toFixed(1)}s · target &lt; 2s)
            </p>
          ) : (
            <p className={`text-xs ${isRecording ? "text-slate-400" : "text-slate-400"}`}>
              16 kHz PCM stream · Speaker diarization enabled
            </p>
          )}
        </div>

        {/* Captured highlights strip */}
        {highlights.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className={`text-xs font-semibold ${isRecording ? "text-amber-300" : "text-amber-700"}`}>
              Bookmarked ({highlights.length}):
            </span>
            {highlights.map((h, i) => (
              <span
                key={i}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                  isRecording
                    ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <span className="font-mono opacity-80">{h.time}</span>
                <span>{h.label}</span>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* AI Processing Banner */}
      {isProcessingNotes && (
        <div
          role="status"
          className="mt-5 flex items-center gap-3.5 rounded-2xl border border-vx-teal-500/30 bg-vx-mint-50 p-4 text-sm font-medium text-navy-900 shadow-xs"
        >
          <span className="h-5 w-5 shrink-0 animate-spin rounded-full border-2 border-vx-teal-600 border-t-transparent" />
          <div>
            <p className="font-semibold text-navy-900">
              {notesState === "saving"
                ? "Saving your transcript…"
                : "Generating AI summary, decisions, and action items…"}
            </p>
            <p className="text-xs text-slate-600">
              Your transcript is saved first so nothing is ever lost. Opening your workspace in a moment…
            </p>
          </div>
        </div>
      )}

      {(notesState === "too_short" || notesState === "save_error") && notesMessage && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900"
        >
          {notesMessage}
        </p>
      )}

      {source === "tab" && !isRecording && !isProcessingNotes && (
        <div className="mt-4 flex items-start gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/70 p-4 text-xs leading-relaxed text-slate-700">
          <TabIcon className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
          <p>
            <strong className="text-navy-900">Browser tab tip:</strong> in the sharing popup, pick the{" "}
            <strong>Chrome/Edge Tab</strong> running your call and turn on{" "}
            <strong>“Share tab audio”</strong> in the bottom corner so Vinxa receives sound.
          </p>
        </div>
      )}

      {shownError && (
        <p
          role="alert"
          className="mt-4 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {shownError}
        </p>
      )}

      <LiveTranscript
        lines={transcript.lines}
        interim={transcript.interim}
        status={transcript.status}
        isRecording={isRecording}
      />
    </div>
  );
}
