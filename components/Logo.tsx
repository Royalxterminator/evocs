export default function Logo({ dark = true }: { dark?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-600 to-violet-600 text-white shadow-sm">
        {/* Audio waveform icon */}
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.3"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <path d="M4 10v4" />
          <path d="M8 7v10" />
          <path d="M12 4v16" />
          <path d="M16 7v10" />
          <path d="M20 10v4" />
        </svg>
      </span>
      <span
        className={`text-lg font-bold tracking-tight ${
          dark ? "text-slate-900" : "text-white"
        }`}
      >
        Vinxa
      </span>
      <span
        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
          dark
            ? "border border-indigo-100 bg-indigo-50 text-indigo-600"
            : "bg-white/15 text-indigo-200"
        }`}
      >
        WEB
      </span>
    </div>
  );
}
