import AppShell from "@/components/AppShell";
import SourcePicker from "@/components/SourcePicker";
import { SparklesIcon } from "@/components/Icons";

export default function RecordPage() {
  return (
    <AppShell>
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-vx-cyan-100 bg-vx-mint-50 px-3 py-1 text-xs font-medium text-vx-teal-600">
          <SparklesIcon className="h-3.5 w-3.5" />
          <span>Step 1 of 2 · Audio Source</span>
        </div>
        <h1 className="mt-3 text-3xl font-semibold tracking-tight text-navy-900">
          Start a new recording
        </h1>
        <p className="mt-1.5 max-w-xl text-sm text-slate-600 md:text-base">
          Choose how Vinxa should capture audio. No browser extension or meeting bot required.
        </p>
      </div>
      <SourcePicker />
    </AppShell>
  );
}
