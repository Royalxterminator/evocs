"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { StartError } from "@/lib/useAudioRecorder";

export type TranscriptLine = {
  id: number;
  time: number; // seconds from the start of the recording (from the service's word timestamps)
  speaker: string;
  text: string;
};

export type ConnectionStatus = "idle" | "connecting" | "live" | "finishing" | "closed" | "error";

export type LagStats = { lastMs: number; avgMs: number; count: number };

// Settings sent to AssemblyAI in the URL:
//  sample_rate / encoding   our audio is 16 kHz raw 16-bit PCM (made by the worklet)
//  speech_model             multilingual streaming model (auto-detects & code-switches)
//  format_turns             add capital letters and punctuation to finished turns
//  speaker_labels           label who is speaking (A, B, ...)
const BASE_URL =
  "wss://streaming.assemblyai.com/v3/ws?sample_rate=16000&encoding=pcm_s16le&speech_model=assemblyai-stt-3-7-realtime&format_turns=true&speaker_labels=true";

// What a "Turn" message from AssemblyAI looks like (only the fields we use).
type AaiTurn = {
  type?: string;
  turn_order?: number;
  turn_is_formatted?: boolean;
  end_of_turn?: boolean;
  transcript?: string;
  speaker_label?: string;
  words?: { start: number; end: number; text: string }[]; // times are in milliseconds
};

const NOT_DETECTED = "Speaker (not detected)";

export function useLiveTranscript() {
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [lines, setLines] = useState<TranscriptLine[]>([]);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [lag, setLag] = useState<LagStats | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const linesRef = useRef<TranscriptLine[]>([]); // always holds the latest final lines for finish()
  const closingRef = useRef(false); // true once WE decided to close (so a close is not an error)
  const closeWaiterRef = useRef<(() => void) | null>(null);
  const audioStartRef = useRef<number | null>(null); // performance.now() when audio began
  const nextIdRef = useRef(1);
  const seenTurnsRef = useRef<Set<number>>(new Set()); // stops the same final turn being added twice
  const speakerNumbersRef = useRef<Map<string, number>>(new Map()); // "A" -> 1, "B" -> 2 ...
  const lagSumRef = useRef(0);
  const lagCountRef = useRef(0);

  const speakerName = useCallback((label: string | undefined) => {
    // Short turns can come back without a real label ("PENDING"). We say so honestly.
    if (!label || !/^[A-Za-z]+$/.test(label) || label.toUpperCase() === "PENDING" || label.toUpperCase() === "UNKNOWN") {
      return NOT_DETECTED;
    }
    const map = speakerNumbersRef.current;
    if (!map.has(label)) map.set(label, map.size + 1);
    return `Speaker ${map.get(label)}`;
  }, []);

  const handleTurn = useCallback(
    (msg: AaiTurn) => {
      const text = msg.transcript?.trim() ?? "";
      const words = msg.words ?? [];

      // Approximate lag = how long the recording has been running
      // minus how far into the audio this message reaches.
      if (text && words.length > 0 && audioStartRef.current !== null) {
        const audioEndSec = words[words.length - 1].end / 1000;
        const lagMs = ((performance.now() - audioStartRef.current) / 1000 - audioEndSec) * 1000;
        if (lagMs >= 0) {
          lagSumRef.current += lagMs;
          lagCountRef.current += 1;
          setLag({ lastMs: lagMs, avgMs: lagSumRef.current / lagCountRef.current, count: lagCountRef.current });
        }
      }

      // Not finished yet, or finished but not yet formatted: show as draft text only.
      if (!msg.end_of_turn || msg.turn_is_formatted === false) {
        if (text) setInterim(text);
        return;
      }

      // Final, formatted turn.
      setInterim("");
      if (!text) return;

      const turnOrder = msg.turn_order;
      if (turnOrder !== undefined) {
        if (seenTurnsRef.current.has(turnOrder)) return; // duplicate protection
        seenTurnsRef.current.add(turnOrder);
      }

      const time = words.length > 0 ? words[0].start / 1000 : 0;
      const nextLine: TranscriptLine = {
        id: nextIdRef.current++,
        time,
        speaker: speakerName(msg.speaker_label),
        text,
      };
      linesRef.current = [...linesRef.current, nextLine];
      setLines(linesRef.current);
    },
    [speakerName],
  );

  const reset = useCallback(() => {
    linesRef.current = [];
    setLines([]);
    setInterim("");
    setError(null);
    setLag(null);
    setStatus("idle");
    seenTurnsRef.current = new Set();
    speakerNumbersRef.current = new Map();
    nextIdRef.current = 1;
    lagSumRef.current = 0;
    lagCountRef.current = 0;
    audioStartRef.current = null;
  }, []);

  // 1) get a temporary token from OUR server  2) open the WebSocket to AssemblyAI.
  // Throws StartError with a readable message if anything fails.
  const connect = useCallback(async () => {
    setStatus("connecting");
    closingRef.current = false;
    try {
      let tokenRes: Response;
      try {
        tokenRes = await fetch("/api/assemblyai-token", { method: "POST" });
      } catch {
        throw new StartError("Could not reach the Vinxa server to start transcription.");
      }
      if (!tokenRes.ok) {
        const body = (await tokenRes.json().catch(() => null)) as { error?: string } | null;
        throw new StartError(body?.error ?? "Could not get a transcription token.");
      }
      const { token } = (await tokenRes.json()) as { token: string };

      await new Promise<void>((resolve, reject) => {
        const ws = new WebSocket(`${BASE_URL}&token=${encodeURIComponent(token)}`);
        let opened = false;

        ws.onopen = () => {
          opened = true;
          wsRef.current = ws;
          resolve();
        };
        ws.onmessage = (ev) => {
          if (typeof ev.data !== "string") return;
          try {
            const msg = JSON.parse(ev.data) as AaiTurn;
            if (msg.type === "Turn") handleTurn(msg);
          } catch {
            // ignore messages we can't read
          }
        };
        ws.onerror = () => {
          if (!opened) reject(new StartError("Could not connect to the transcription service. Check your internet connection and API key."));
        };
        ws.onclose = (ev) => {
          if (!opened) {
            reject(new StartError("The transcription service refused the connection (check ASSEMBLYAI_API_KEY)."));
            return;
          }
          closeWaiterRef.current?.();
          if (closingRef.current) {
            setStatus("closed");
          } else {
            setError(
              `The transcription connection closed unexpectedly${ev.reason ? ` (${ev.reason})` : ""}. Your recording was kept running; press Stop and try again.`,
            );
            setStatus("error");
          }
          if (wsRef.current === ws) wsRef.current = null;
        };
      });

      setStatus("live");
    } catch (err) {
      setStatus("error");
      throw err;
    }
  }, [handleTurn]);

  const markAudioStart = useCallback(() => {
    audioStartRef.current = performance.now();
  }, []);

  const sendAudio = useCallback((chunk: ArrayBuffer) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(chunk);
  }, []);

  // Called after recording stops: tell the service we are done so it finishes the last turn.
  // Returns the finalized transcript lines so we can save them and generate notes.
  const finish = useCallback(async (): Promise<TranscriptLine[]> => {
    const ws = wsRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      setStatus((s) => (s === "error" ? s : "closed"));
      return linesRef.current;
    }
    setStatus("finishing");
    closingRef.current = true;
    ws.send(JSON.stringify({ type: "Terminate" }));
    await Promise.race([
      new Promise<void>((resolve) => (closeWaiterRef.current = resolve)),
      new Promise<void>((resolve) => setTimeout(resolve, 6000)),
    ]);
    closeWaiterRef.current = null;
    if (ws.readyState === WebSocket.OPEN) ws.close();
    setInterim("");
    setStatus("closed");
    return linesRef.current;
  }, []);

  // Leaving the page closes the connection.
  useEffect(
    () => () => {
      closingRef.current = true;
      wsRef.current?.close();
    },
    [],
  );

  return { status, lines, interim, error, lag, connect, markAudioStart, sendAudio, finish, reset };
}
