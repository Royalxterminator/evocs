"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircleIcon, MicIcon, TabIcon } from "./Icons";

type Source = "mic" | "tab";

export default function SourcePicker() {
  const [source, setSource] = useState<Source>("mic");

  const options: {
    id: Source;
    title: string;
    badge: string;
    desc: string;
    bullets: string[];
  }[] = [
    {
      id: "mic",
      title: "Microphone",
      badge: "In-person & solo voice",
      desc: "Capture your voice or a meeting room directly from your computer's microphone.",
      bullets: [
        "Works immediately — no meeting tab needed",
        "Streams 16 kHz PCM audio with live speaker labels",
        "Ideal for quick standups, room calls, and demos",
      ],
    },
    {
      id: "tab",
      title: "Shared Browser Tab",
      badge: "Google Meet · Zoom Web · Teams",
      desc: "Capture clear audio straight from another Chrome or Edge tab playing your call.",
      bullets: [
        "Captures remote participants clearly without speaker echo",
        "Select the meeting tab and tick “Share tab audio”",
        "Stops cleanly from Vinxa or the browser's sharing bar",
      ],
    },
  ];

  return (
    <div>
      <div className="grid gap-5 md:grid-cols-2">
        {options.map((o) => {
          const selected = source === o.id;
          const isTab = o.id === "tab";
          return (
            <button
              key={o.id}
              type="button"
              onClick={() => setSource(o.id)}
              aria-pressed={selected}
              className={`group relative flex flex-col rounded-3xl border-2 p-6 text-left transition duration-200 ${
                selected
                  ? "border-vx-teal-500 bg-white shadow-md ring-4 ring-vx-teal-500/10"
                  : "border-slate-200/90 bg-white/85 hover:border-slate-300 hover:bg-white"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl transition ${
                    selected
                      ? "bg-gradient-to-br from-vx-teal-500 to-vx-cyan-400 text-navy-950 shadow-sm"
                      : "bg-slate-100 text-slate-600 group-hover:bg-slate-200/70"
                  }`}
                >
                  {isTab ? <TabIcon className="h-6 w-6" /> : <MicIcon className="h-6 w-6" />}
                </span>

                <span
                  className={`flex h-6 w-6 items-center justify-center rounded-full border transition ${
                    selected
                      ? "border-vx-teal-500 bg-vx-teal-500 text-white"
                      : "border-slate-300 bg-white text-transparent"
                  }`}
                >
                  <CheckCircleIcon className="h-4 w-4" />
                </span>
              </div>

              <span className="mt-4 inline-block w-fit rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                {o.badge}
              </span>
              <h3 className="mt-2 text-xl font-semibold text-navy-900">{o.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{o.desc}</p>

              <ul className="mt-5 space-y-2 border-t border-slate-100 pt-4 text-xs text-slate-600">
                {o.bullets.map((b, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-vx-teal-500" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </button>
          );
        })}
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs">
        <div className="text-sm text-slate-600">
          Ready to launch studio with{" "}
          <strong className="text-navy-900">
            {source === "mic" ? "Microphone" : "Shared Browser Tab"}
          </strong>
          . Works best on desktop Chrome or Edge.
        </div>
        <Link
          href={`/record/live?source=${source}`}
          className="inline-flex items-center gap-2 rounded-xl bg-navy-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-navy-800"
        >
          <span>Continue to Studio</span>
          <span aria-hidden="true">→</span>
        </Link>
      </div>
    </div>
  );
}
