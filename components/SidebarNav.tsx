"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GridIcon, MicIcon } from "./Icons";

export default function SidebarNav() {
  const pathname = usePathname();
  const onDashboard = pathname === "/" || pathname.startsWith("/meetings");

  return (
    <nav className="flex items-center gap-2.5 text-sm">
      <Link
        href="/"
        className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
          onDashboard
            ? "bg-slate-100 text-slate-900"
            : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
        }`}
      >
        <GridIcon className="h-4 w-4 text-slate-500" />
        <span>Dashboard</span>
      </Link>
      <Link
        href="/record"
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-indigo-700"
      >
        <MicIcon className="h-4 w-4" />
        <span>Start Recording</span>
      </Link>
    </nav>
  );
}
