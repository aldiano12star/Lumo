"use client";

import {
  Bar,
  BarChart,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { BarChart3, PieChart as PieChartIcon } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { formatRupiah } from "@/lib/date-wib";
import type {
  CategoryBreakdownItem,
  DailyExpenseBar,
} from "@/lib/finance-metrics";

interface FinanceChartsProps {
  dailyWeekExpenses: DailyExpenseBar[];
  categoryBreakdown: CategoryBreakdownItem[];
  weekRangeLabel?: string;
  selectedCategory?: string | null;
  onSelectCategory?: (category: string | null) => void;
}

const DONUT_COLORS = [
  "#D86A4C", // Warm terracotta
  "#D98A2B", // Amber honey
  "#2E7D5B", // Sage green
  "#5C768D", // Slate blue
  "#B56576", // Dusty rose
  "#8C6D53", // Toasted mocha
];

function formatTooltipRupiah(value: unknown): string {
  const num = typeof value === "number" ? value : Number(value ?? 0);
  return formatRupiah(Number.isFinite(num) ? num : 0);
}

export function FinanceCharts({
  dailyWeekExpenses,
  categoryBreakdown,
  weekRangeLabel,
  selectedCategory = null,
  onSelectCategory,
}: FinanceChartsProps) {
  const maxDaily = Math.max(...dailyWeekExpenses.map((d) => d.amount), 0);
  const weeklyTotal = dailyWeekExpenses.reduce((acc, d) => acc + d.amount, 0);
  const monthlyCategoryTotal = categoryBreakdown.reduce(
    (acc, c) => acc + c.amount,
    0
  );
  const topCategories = categoryBreakdown.slice(0, 6);
  const activeCategoryItem = selectedCategory
    ? topCategories.find((item) => item.category === selectedCategory) ?? null
    : null;

  return (
    <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {/* Weekly Bar Chart (Sen–Min) */}
      <div className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <BarChart3 className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-sm font-bold text-ink truncate">
                Pengeluaran Minggu Ini
              </h2>
              {weekRangeLabel && (
                <p className="text-[11px] text-ink-muted tabular-nums truncate">
                  {weekRangeLabel}
                </p>
              )}
            </div>
          </div>
          <AnimatedNumber
            value={weeklyTotal}
            format={formatRupiah}
            className="text-xs font-semibold text-ink-secondary shrink-0"
          />
        </div>

        <div className="h-44 w-full outline-none focus:outline-none [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none">
          {weeklyTotal === 0 ? (
            <div className="h-full flex items-center justify-center rounded-2xl border border-dashed border-edge/80 bg-surface-container-low/40 px-4">
              <p className="text-xs text-ink-muted text-center">
                Belum ada pengeluaran minggu ini.
              </p>
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyWeekExpenses}
                margin={{ top: 8, right: 4, left: 4, bottom: 0 }}
              >
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--ink-muted)", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "var(--edge)" }}
                />
                <YAxis hide domain={[0, "auto"]} />
                <Tooltip
                  cursor={{ fill: "rgba(224, 122, 95, 0.08)" }}
                  contentStyle={{
                    backgroundColor: "var(--card)",
                    borderColor: "var(--edge)",
                    borderRadius: "16px",
                    fontSize: "12px",
                    color: "var(--ink)",
                  }}
                  labelStyle={{
                    color: "var(--ink)",
                    fontWeight: 600,
                    marginBottom: "2px",
                  }}
                  itemStyle={{ color: "var(--ink)" }}
                  formatter={(value) => [
                    formatTooltipRupiah(value),
                    "Pengeluaran",
                  ]}
                />
                <Bar
                  dataKey="amount"
                  radius={[8, 8, 0, 0]}
                  maxBarSize={32}
                  animationDuration={500}
                >
                  {dailyWeekExpenses.map((entry) => {
                    const isMax = entry.amount > 0 && entry.amount === maxDaily;
                    return (
                      <Cell
                        key={entry.label}
                        fill={
                          isMax
                            ? "var(--primary)"
                            : "var(--accent-amber, #D98A2B)"
                        }
                        fillOpacity={isMax ? 1 : 0.85}
                      />
                    );
                  })}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Category Donut Breakdown (tap slice or legend to inspect & filter) */}
      <div className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <PieChartIcon className="h-5 w-5 text-accent-amber shrink-0" />
            <h2 className="text-sm font-bold text-ink truncate">
              Rincian Kategori Bulan Ini
            </h2>
          </div>
          {selectedCategory && onSelectCategory && (
            <button
              type="button"
              onClick={() => onSelectCategory(null)}
              className="min-h-[44px] px-2.5 text-xs font-semibold text-primary hover:underline cursor-pointer shrink-0"
            >
              Reset
            </button>
          )}
        </div>

        {topCategories.length === 0 ? (
          <div className="h-44 flex items-center justify-center rounded-2xl border border-dashed border-edge/80 bg-surface-container-low/40 px-4">
            <p className="text-xs text-ink-muted text-center">
              Belum ada pengeluaran tercatat bulan ini.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-[160px_1fr] gap-3 items-center">
            {/* Donut Chart with dynamic center readout (no overlapping tooltip) */}
            <div className="relative h-44 w-full max-w-[176px] mx-auto outline-none focus:outline-none [&_.recharts-surface]:outline-none [&_.recharts-wrapper]:outline-none">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={topCategories}
                    dataKey="amount"
                    nameKey="category"
                    cx="50%"
                    cy="50%"
                    innerRadius={48}
                    outerRadius={70}
                    paddingAngle={2}
                    stroke="var(--card)"
                    strokeWidth={2}
                    animationDuration={500}
                    onClick={(_data, index) => {
                      const picked = topCategories[index];
                      if (!onSelectCategory || !picked) return;
                      onSelectCategory(
                        selectedCategory === picked.category
                          ? null
                          : picked.category
                      );
                    }}
                    className="cursor-pointer outline-none"
                  >
                    {topCategories.map((item, idx) => {
                      const isSelected = selectedCategory === item.category;
                      const isDimmed =
                        selectedCategory !== null && !isSelected;
                      return (
                        <Cell
                          key={item.category}
                          fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                          fillOpacity={isDimmed ? 0.3 : 1}
                        />
                      );
                    })}
                  </Pie>
                </PieChart>
              </ResponsiveContainer>

              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-5">
                {activeCategoryItem ? (
                  <>
                    <span className="text-[10px] font-semibold text-primary leading-tight truncate max-w-full">
                      {activeCategoryItem.category}
                    </span>
                    <span className="text-[11px] font-bold text-ink tabular-nums mt-0.5 leading-tight truncate max-w-full">
                      {formatRupiah(activeCategoryItem.amount)}
                    </span>
                    <span className="text-[10px] font-medium text-ink-muted tabular-nums mt-0.5 leading-none">
                      {activeCategoryItem.pct}%
                    </span>
                  </>
                ) : (
                  <>
                    <span className="text-[10px] font-medium text-ink-muted leading-none">
                      Total
                    </span>
                    <span className="text-[11px] font-bold text-ink tabular-nums mt-1 leading-tight truncate max-w-full">
                      {formatRupiah(monthlyCategoryTotal)}
                    </span>
                  </>
                )}
              </div>
            </div>

            {/* Clickable Legend */}
            <ul className="space-y-1 min-w-0">
              {topCategories.map((item, idx) => {
                const isSelected = selectedCategory === item.category;
                const dotColor = DONUT_COLORS[idx % DONUT_COLORS.length];
                return (
                  <li key={item.category}>
                    <button
                      type="button"
                      onClick={() =>
                        onSelectCategory?.(isSelected ? null : item.category)
                      }
                      aria-pressed={isSelected}
                      className={`w-full min-h-[44px] text-left rounded-xl px-2.5 py-1.5 flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                        isSelected
                          ? "bg-primary/10"
                          : "hover:bg-surface-container-low"
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: dotColor }}
                        />
                        <span
                          className={`text-xs truncate ${
                            isSelected
                              ? "font-bold text-primary"
                              : "font-medium text-ink"
                          }`}
                        >
                          {item.category}
                        </span>
                      </div>
                      <span className="text-xs text-ink-secondary tabular-nums whitespace-nowrap shrink-0">
                        {item.pct}%
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
