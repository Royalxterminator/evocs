import { Suspense } from "react";
import AppShell from "@/components/AppShell";
import LiveRecordingView from "@/components/LiveRecordingView";

export default function LiveRecordingPage() {
  return (
    <AppShell>
      <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
        <LiveRecordingView />
      </Suspense>
    </AppShell>
  );
}
