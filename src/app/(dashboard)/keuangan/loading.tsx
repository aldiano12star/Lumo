export default function KeuanganLoading() {
  return (
    <div
      className="space-y-4 motion-safe:animate-pulse"
      aria-label="Memuat Keuangan"
    >
      <div className="space-y-1.5">
        <div className="h-6 w-52 rounded-full bg-surface-container" />
        <div className="h-3 w-56 rounded-full bg-surface-container" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="h-24 rounded-3xl border border-edge bg-card" />
        <div className="h-24 rounded-3xl border border-edge bg-card" />
        <div className="h-24 rounded-3xl border border-edge bg-card" />
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div className="h-11 rounded-2xl bg-surface-container" />
        <div className="h-11 rounded-2xl bg-surface-container" />
        <div className="h-11 rounded-2xl bg-surface-container" />
      </div>
      <div className="h-44 rounded-3xl border border-edge bg-card" />
    </div>
  );
}
