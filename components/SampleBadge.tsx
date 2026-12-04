// Small label shown anywhere we display demo content instead of real data.
export default function SampleBadge({ text = "Sample data" }: { text?: string }) {
  return (
    <span className="inline-flex items-center rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
      {text}
    </span>
  );
}
