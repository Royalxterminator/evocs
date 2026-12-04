"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type AudioSource = "mic" | "tab";
export type RecorderStatus = "idle" | "requesting" | "recording" | "stopped" | "error";

// An error whose message is already written for the user, so we show it as-is.
export class StartError extends Error {}

// AssemblyAI wants raw 16-bit audio at 16,000 samples per second.
const SAMPLE_RATE = 16000;

type Options = {
  // Called with each small piece of audio (100 ms of raw PCM, about 10 times a second).
  // The transcript hook sends these pieces to the speech-to-text service.
  onChunk?: (chunk: ArrayBuffer) => void;
  // Runs AFTER the user allowed the mic/tab but BEFORE audio starts flowing.
  // We use it to open the transcription connection first, so no audio is lost.
  // If it throws, recording does not start.
  beforeRecord?: () => Promise<void>;
  // Runs when recording ends (Stop button, or the browser's "Stop sharing" button).
  // Receives how many seconds the recording lasted.
  onEnded?: (durationSec: number) => void;
};

// Turns raw browser errors into messages a normal person can understand.
function friendlyError(err: unknown, source: AudioSource): string {
  if (err instanceof StartError) return err.message;
  const name = err instanceof DOMException ? err.name : "";
  if (name === "NotAllowedError") {
    return source === "mic"
      ? "Microphone permission was denied. Allow microphone access in the browser address bar, then try again."
      : "Tab sharing was cancelled or blocked. Click Start again and choose a tab to share.";
  }
  if (name === "NotFoundError") return "No microphone was found on this computer.";
  if (name === "NotReadableError") return "The microphone is busy or unavailable. Close other apps using it and try again.";
  return "Could not start recording. Please try again.";
}

export function useAudioRecorder(source: AudioSource, options: Options = {}) {
  const [status, setStatus] = useState<RecorderStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [bytesCaptured, setBytesCaptured] = useState(0);
  const [audioLevel, setAudioLevel] = useState(0); // real 0..1 voice loudness from PCM samples

  // Refs hold things that must NOT cause a re-render when they change.
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const workletRef = useRef<AudioWorkletNode | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const startedAtRef = useRef<number | null>(null);
  const busyRef = useRef(false); // true from the moment Start is clicked until Stop finishes
  const optionsRef = useRef(options);
  useEffect(() => {
    optionsRef.current = options;
  });

  // Stops the timer, the audio pipeline and EVERY track (mic light / sharing bar turns off).
  const cleanup = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (workletRef.current) {
      workletRef.current.port.onmessage = null;
      workletRef.current.disconnect();
      workletRef.current = null;
    }
    sourceNodeRef.current?.disconnect();
    sourceNodeRef.current = null;
    if (ctxRef.current && ctxRef.current.state !== "closed") {
      void ctxRef.current.close();
    }
    ctxRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    busyRef.current = false;
    setAudioLevel(0);
  }, []);

  const stop = useCallback(() => {
    if (!busyRef.current) return;
    const durationSec = startedAtRef.current
      ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
      : 0;
    startedAtRef.current = null;
    cleanup();
    setStatus("stopped");
    optionsRef.current.onEnded?.(durationSec);
  }, [cleanup]);

  const start = useCallback(async () => {
    // Prevent two recordings at once (e.g. a double click).
    if (busyRef.current) return;
    busyRef.current = true;
    setError(null);
    setElapsedSec(0);
    setBytesCaptured(0);

    // Check the browser supports what we need.
    const md = typeof navigator !== "undefined" ? navigator.mediaDevices : undefined;
    const needsDisplay = source === "tab";
    if (
      !md ||
      typeof AudioContext === "undefined" ||
      typeof AudioWorkletNode === "undefined" ||
      (needsDisplay && !md.getDisplayMedia)
    ) {
      setError("This browser can't record audio here. Please use desktop Chrome or Edge.");
      setStatus("error");
      busyRef.current = false;
      return;
    }

    setStatus("requesting");
    try {
      const stream =
        source === "mic"
          ? await md.getUserMedia({ audio: true })
          // Chrome requires video: true for tab sharing; we only use the audio part.
          : await md.getDisplayMedia({ video: true, audio: true });
      streamRef.current = stream;

      const audioTracks = stream.getAudioTracks();
      if (audioTracks.length === 0) {
        // The user shared a tab but forgot to tick "Share tab audio".
        cleanup();
        setError("No audio was shared. Click Start again, pick a browser tab, and turn on “Share tab audio”.");
        setStatus("error");
        return;
      }

      // If the user clicks the browser's own "Stop sharing" button (or unplugs the mic),
      // a track "ends". We treat that exactly like pressing our Stop button.
      stream.getTracks().forEach((track) => {
        track.addEventListener("ended", () => {
          if (busyRef.current) {
            const recordingStarted = startedAtRef.current !== null;
            const durationSec = startedAtRef.current
              ? Math.max(0, Math.floor((Date.now() - startedAtRef.current) / 1000))
              : 0;
            startedAtRef.current = null;
            cleanup();
            setStatus("stopped");
            // If we were still setting up (e.g. the transcription connection was
            // opening), start() itself calls onEnded once setup settles, so the
            // connection is closed properly instead of leaking.
            if (recordingStarted) optionsRef.current.onEnded?.(durationSec);
          }
        });
      });

      // Build the audio pipeline:  mic/tab -> worklet (makes 16 kHz PCM) -> silent output.
      // The context runs at 16 kHz so the browser resamples the sound for us.
      const ctx = new AudioContext({ sampleRate: SAMPLE_RATE });
      ctxRef.current = ctx;
      await ctx.audioWorklet.addModule("/pcm-worklet.js");
      if (ctx.state === "suspended") await ctx.resume();
      // The user may have pressed the browser's "Stop sharing" while we loaded.
      if (!busyRef.current) return;

      const sourceNode = ctx.createMediaStreamSource(new MediaStream(audioTracks));
      sourceNodeRef.current = sourceNode;
      const worklet = new AudioWorkletNode(ctx, "pcm-worklet");
      workletRef.current = worklet;
      worklet.port.onmessage = (e: MessageEvent<ArrayBuffer>) => {
        setBytesCaptured((b) => b + e.data.byteLength);
        // Compute real loudness (RMS) from the 16-bit PCM samples for our live audio meter.
        const samples = new Int16Array(e.data);
        if (samples.length > 0) {
          let sumSq = 0;
          for (let i = 0; i < samples.length; i++) {
            const norm = samples[i] / 32768;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / samples.length);
          setAudioLevel(Math.min(1, rms * 4.5));
        }
        optionsRef.current.onChunk?.(e.data);
      };
      // A silent (gain 0) output keeps the worklet running without playing the sound back.
      const mute = ctx.createGain();
      mute.gain.value = 0;
      worklet.connect(mute);
      mute.connect(ctx.destination);

      // Open the transcription connection now (permission is already granted).
      await optionsRef.current.beforeRecord?.();
      // The user may have pressed the browser's "Stop sharing" while we connected.
      // Let the caller close the just-opened transcription connection.
      if (!busyRef.current) {
        optionsRef.current.onEnded?.(0);
        return;
      }

      // Start the flow of audio.
      sourceNode.connect(worklet);
      const startedAt = Date.now();
      startedAtRef.current = startedAt;
      timerRef.current = setInterval(() => {
        setElapsedSec(Math.floor((Date.now() - startedAt) / 1000));
      }, 250);
      setStatus("recording");
    } catch (err) {
      cleanup();
      setError(friendlyError(err, source));
      setStatus("error");
    }
  }, [source, cleanup]);

  // If the user leaves the page while recording, release everything.
  useEffect(() => cleanup, [cleanup]);

  return { status, error, elapsedSec, bytesCaptured, audioLevel, start, stop };
}
