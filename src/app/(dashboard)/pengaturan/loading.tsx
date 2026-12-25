export default function PengaturanLoading() {
  return (
    <div
      className="space-y-4 motion-safe:animate-pulse"
      aria-label="Memuat Pengaturan"
    >
      <div className="space-y-1.5">
        <div className="h-6 w-40 rounded-full bg-surface-container" />
        <div className="h-3 w-56 rounded-full bg-surface-container" />
      </div>
      <div className="h-64 rounded-3xl border border-edge bg-card" />
      <div className="h-48 rounded-3xl border border-edge bg-card" />
      <div className="h-32 rounded-3xl border border-edge bg-card" />
    </div>
  );
}
