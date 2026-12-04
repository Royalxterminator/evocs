import { Suspense } from "react";
import Link from "next/link";
import Logo from "./Logo";
import SidebarNav from "./SidebarNav";
import { GridIcon, MicIcon } from "./Icons";

function TopNavFallback() {
  return (
    <nav className="flex items-center gap-2.5 text-sm">
      <Link
        href="/"
        className="inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
      >
        <GridIcon className="h-4 w-4 text-slate-500" />
        <span>Dashboard</span>
      </Link>
      <Link
        href="/record"
        className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-indigo-700"
      >
        <MicIcon className="h-4 w-4" />
        <span>Start Recording</span>
      </Link>
    </nav>
  );
}

// Clean horizontal SaaS top bar matching the reference design:
// Left: Vinxa WEB logo | Right: Dashboard + Start Recording.
export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-[#f8fafc]">
      <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-3.5 md:px-8">
          <Link href="/" aria-label="Vinxa home" className="inline-block">
            <Logo dark />
          </Link>

          <Suspense fallback={<TopNavFallback />}>
            <SidebarNav />
          </Suspense>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-7 md:px-8 md:py-8">
        {children}
      </main>
    </div>
  );
}
