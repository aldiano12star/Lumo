export default function RaporLoading() {
  return (
    <div
      className="space-y-4 motion-safe:animate-pulse"
      aria-label="Memuat Rapor Mingguan"
    >
      <div className="space-y-1.5">
        <div className="h-6 w-48 rounded-full bg-surface-container" />
        <div className="h-3 w-56 rounded-full bg-surface-container" />
      </div>
      <div className="h-28 rounded-3xl border border-edge bg-card" />
      <div className="grid grid-cols-2 gap-3">
        <div className="h-24 rounded-2xl border border-edge bg-card" />
        <div className="h-24 rounded-2xl border border-edge bg-card" />
        <div className="h-24 rounded-2xl border border-edge bg-card" />
        <div className="h-24 rounded-2xl border border-edge bg-card" />
      </div>
      <div className="h-48 rounded-3xl border border-edge bg-card" />
    </div>
  );
}
