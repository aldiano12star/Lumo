import { BarChart3, PieChart } from "lucide-react";
import { formatRupiah } from "@/lib/date-wib";
import type {
  CategoryBreakdownItem,
  DailyExpenseBar,
} from "@/lib/finance-metrics";

interface FinanceChartsProps {
  dailyWeekExpenses: DailyExpenseBar[];
  categoryBreakdown: CategoryBreakdownItem[];
}

export function FinanceCharts({
  dailyWeekExpenses,
  categoryBreakdown,
}: FinanceChartsProps) {
  const maxDaily = Math.max(...dailyWeekExpenses.map((d) => d.amount), 1);
  const weeklyTotal = dailyWeekExpenses.reduce((acc, d) => acc + d.amount, 0);

  return (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Weekly Bar Chart (Sen–Min) */}
      <div className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <BarChart3 className="h-5 w-5 text-primary shrink-0" />
            <h2 className="text-sm font-bold text-ink truncate">
              Pengeluaran Minggu Ini
            </h2>
          </div>
          <span className="text-xs font-semibold text-ink-secondary tabular-nums shrink-0">
            {formatRupiah(weeklyTotal)}
          </span>
        </div>

        <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
          {dailyWeekExpenses.map((day) => {
            const heightPct =
              day.amount > 0
                ? Math.max(10, Math.round((day.amount / maxDaily) * 100))
                : 4;
            const isMax = day.amount > 0 && day.amount === maxDaily;

            return (
              <div
                key={day.label}
                className="flex flex-col items-center justify-end gap-1.5 h-full"
                title={`${day.label}: ${formatRupiah(day.amount)}`}
              >
                <div className="w-full flex-1 flex items-end justify-center">
                  <div
                    className={`w-full max-w-[26px] rounded-t-lg transition-all duration-300 ${
                      day.amount === 0
                        ? "bg-surface-container"
                        : isMax
                        ? "bg-primary"
                        : "bg-accent-amber/85"
                    }`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[11px] font-medium text-ink-muted">
                  {day.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Category Breakdown */}
      <div className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex items-center gap-2">
          <PieChart className="h-5 w-5 text-accent-amber shrink-0" />
          <h2 className="text-sm font-bold text-ink truncate">
            Rincian Kategori Bulan Ini
          </h2>
        </div>

        {categoryBreakdown.length === 0 ? (
          <p className="text-xs text-ink-muted py-8 text-center">
            Belum ada pengeluaran tercatat bulan ini.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {categoryBreakdown.slice(0, 5).map((item, idx) => (
              <li key={item.category} className="space-y-1">
                <div className="min-w-0 flex-1 flex flex-row items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="font-medium text-ink truncate">
                    {item.category}
                  </span>
                  <span className="text-ink-secondary shrink-0">
                    {formatRupiah(item.amount)} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      idx === 0 ? "bg-primary" : "bg-accent-amber"
                    }`}
                    style={{ width: `${Math.min(100, Math.max(4, item.pct))}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
