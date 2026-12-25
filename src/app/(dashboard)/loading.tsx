export default function HomeLoading() {
  return (
    <div
      className="space-y-4 motion-safe:animate-pulse"
      aria-label="Memuat Beranda"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="space-y-1.5 flex-1">
          <div className="h-3 w-24 rounded-full bg-surface-container" />
          <div className="h-6 w-44 rounded-full bg-surface-container" />
        </div>
        <div className="h-9 w-28 rounded-full bg-surface-container" />
      </div>
      <div className="h-40 rounded-3xl border border-edge bg-card" />
      <div className="h-14 rounded-2xl bg-surface-container-low" />
      <div className="h-56 rounded-3xl border border-edge bg-card" />
      <div className="h-40 rounded-3xl border border-edge bg-card" />
    </div>
  );
}
