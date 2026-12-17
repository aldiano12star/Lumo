import { Shield, Sparkles } from "lucide-react";

interface HabitConsistencyHeaderProps {
  monthlyConsistencyPct: number;
  completedTodayCount: number;
  totalActiveHabits: number;
  xpEarnedToday: number;
  shieldsRemaining: number;
  shieldsUsed: number;
}

export function HabitConsistencyHeader({
  monthlyConsistencyPct,
  completedTodayCount,
  totalActiveHabits,
  xpEarnedToday,
  shieldsRemaining,
  shieldsUsed,
}: HabitConsistencyHeaderProps) {
  const radius = 30;
  const circumference = 2 * Math.PI * radius;
  const dashOffset =
    circumference - (monthlyConsistencyPct / 100) * circumference;

  const supportiveCopy =
    shieldsUsed > 0
      ? `${shieldsUsed} Perisai Streak melindungimu minggu ini—ritme tetap aman tanpa perlu merasa bersalah.`
      : "2 Perisai Streak siap menjaga ritme mingguanmu kalau sewaktu-waktu ada hari yang padat.";

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-4">
        {/* Lightweight SVG Progress Ring */}
        <div className="relative h-20 w-20 shrink-0 flex items-center justify-center">
          <svg
            viewBox="0 0 80 80"
            className="h-20 w-20 -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="var(--surface-container)"
              strokeWidth="7"
            />
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="7"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
            />
          </svg>
          <span className="absolute text-base font-bold text-ink tabular-nums">
            {monthlyConsistencyPct}%
          </span>
        </div>

        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <h2 className="text-sm font-bold text-ink truncate">
              Konsistensi Bulan Ini
            </h2>
          </div>

          <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs text-ink-secondary tabular-nums">
            <span>
              Hari ini: {completedTodayCount}/{totalActiveHabits}
            </span>
            <span aria-hidden="true">•</span>
            <span className="font-semibold text-primary">
              +{xpEarnedToday} XP hari ini
            </span>
          </div>

          <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs text-success font-medium tabular-nums">
            <Shield className="h-4 w-4 shrink-0" />
            <span>Perisai Streak: {shieldsRemaining} / 2 Tersedia</span>
          </div>
        </div>
      </div>

      <p className="text-xs text-ink-secondary leading-relaxed rounded-2xl bg-surface-container-low border border-edge/70 px-3.5 py-2.5">
        {supportiveCopy}
      </p>
    </section>
  );
}
