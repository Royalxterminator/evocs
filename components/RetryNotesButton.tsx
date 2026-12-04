"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

// Shown on a meeting's notes page when AI note generation failed.
// Because the transcript was saved first, the user can safely click Retry.
export default function RetryNotesButton({
  meetingId,
  initialError,
}: {
  meetingId: string;
  initialError?: string;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleRetry() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/meetings/${meetingId}/generate-notes`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) {
        setError(data?.error ?? "Note generation failed. Please try again.");
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Could not reach the Vinxa server. Check that npm run dev is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="alert"
      className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950"
    >
      <p className="font-semibold">AI notes could not be generated yet</p>
      <p className="mt-1 text-amber-900">
        {error ?? "Something went wrong while generating notes."} Your full transcript is saved
        below so nothing was lost.
      </p>
      <button
        type="button"
        onClick={handleRetry}
        disabled={loading}
        className="mt-3 rounded-xl bg-navy-900 px-4 py-2 font-medium text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading ? "Generating notes…" : "Retry generating notes"}
      </button>
    </div>
  );
}
