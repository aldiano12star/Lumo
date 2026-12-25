export default function TugasLoading() {
  return (
    <div
      className="space-y-4 motion-safe:animate-pulse"
      aria-label="Memuat Tugas & Akademik"
    >
      <div className="space-y-1.5">
        <div className="h-6 w-44 rounded-full bg-surface-container" />
        <div className="h-3 w-52 rounded-full bg-surface-container" />
      </div>
      <div className="h-12 rounded-2xl bg-surface-container" />
      <div className="flex gap-2">
        <div className="h-10 w-24 rounded-full bg-surface-container" />
        <div className="h-10 w-24 rounded-full bg-surface-container" />
        <div className="h-10 w-24 rounded-full bg-surface-container" />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="h-36 rounded-2xl border border-edge bg-card" />
        <div className="h-36 rounded-2xl border border-edge bg-card" />
        <div className="h-36 rounded-2xl border border-edge bg-card" />
        <div className="h-36 rounded-2xl border border-edge bg-card" />
      </div>
    </div>
  );
}
