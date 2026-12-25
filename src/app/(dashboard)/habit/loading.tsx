export default function HabitLoading() {
  return (
    <div
      className="space-y-4 motion-safe:animate-pulse"
      aria-label="Memuat Kebiasaan"
    >
      <div className="space-y-1.5">
        <div className="h-6 w-52 rounded-full bg-surface-container" />
        <div className="h-3 w-48 rounded-full bg-surface-container" />
      </div>
      <div className="h-32 rounded-3xl border border-edge bg-card" />
      <div className="h-12 rounded-2xl bg-surface-container" />
      <div className="space-y-3">
        <div className="h-24 rounded-3xl border border-edge bg-card" />
        <div className="h-24 rounded-3xl border border-edge bg-card" />
      </div>
    </div>
  );
}
