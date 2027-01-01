"use client";

import { useEffect, useRef, useState } from "react";
import { CalendarDays } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import type { HeatmapCell, YearHeatmapSummary } from "@/lib/lab-memories";

const LEVEL_CLASS: Record<0 | 1 | 2 | 3 | 4, string> = {
  0: "bg-[#EAE0D2] dark:bg-[#2F352C]",
  1: "bg-[#F3D1BE] dark:bg-[#52392F]",
  2: "bg-[#E9A688] dark:bg-[#824B38]",
  3: "bg-[#D86A4C] dark:bg-[#C66449]",
  4: "bg-[#C97A1E] dark:bg-[#F0A848]",
};

const WEEKDAY_LABELS: Array<{ idx: number; text: string }> = [
  { idx: 0, text: "Sen" },
  { idx: 2, text: "Rab" },
  { idx: 4, text: "Jum" },
];

export interface YearHeatmapCardProps {
  heatmap: YearHeatmapSummary;
}

export function YearHeatmapCard({ heatmap }: YearHeatmapCardProps) {
  const { state, setFlag, playSfx } = useLab();
  const scrollRef = useRef<HTMLDivElement | null>(null);

  const [selectedCell, setSelectedCell] = useState<HeatmapCell | null>(() => {
    const today = heatmap.weeks.flat().find((c) => c.isToday);
    return today ?? null;
  });

  // Scroll horizontally to the latest week (rightmost end) on mount for 375px phones
  useEffect(() => {
    const el = scrollRef.current;
    if (el) {
      el.scrollLeft = el.scrollWidth;
    }
  }, [heatmap.weeks.length, state.flags.heatmap365]);

  if (!state.flags.heatmap365) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Heatmap 365 Hari
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("heatmap365", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  const colWidthPx = 14; // 11px square + 3px gap
  const gridPixelWidth = heatmap.weeks.length * colWidthPx;

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <CalendarDays className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Heatmap 365 Hari
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Geser ke kiri untuk melihat setahun ke belakang (WIB)
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 2C
        </span>
      </div>

      {/* 4 Summary Tiles */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
          <p className="text-[10px] font-medium text-ink-muted truncate">
            Total Aktivitas
          </p>
          <p className="text-base font-bold text-ink tabular-nums">
            {heatmap.totalActivities}
          </p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
          <p className="text-[10px] font-medium text-ink-muted truncate">
            Hari Aktif
          </p>
          <p className="text-base font-bold text-ink tabular-nums">
            {heatmap.activeDays} hari
          </p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
          <p className="text-[10px] font-medium text-ink-muted truncate">
            Streak Terbaik
          </p>
          <p className="text-base font-bold text-primary tabular-nums">
            {heatmap.longestStreak365} hari
          </p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
          <p className="text-[10px] font-medium text-ink-muted truncate">
            Bulan Terajin
          </p>
          <p className="text-sm font-bold text-ink truncate pt-0.5">
            {heatmap.busiestMonthLabel}
          </p>
        </div>
      </div>

      {/* Scrollable Calendar Grid */}
      <div className="rounded-2xl border border-edge bg-surface-container-low/70 p-3 space-y-2.5">
        <div className="flex gap-2">
          {/* Fixed Weekday Column */}
          <div
            aria-hidden="true"
            className="shrink-0 w-7 pt-[18px] relative"
            style={{ height: 7 * 14 + 18 }}
          >
            {WEEKDAY_LABELS.map((item) => (
              <span
                key={item.idx}
                className="text-[9px] font-semibold text-ink-muted leading-none absolute left-0"
                style={{ top: 18 + item.idx * 14 + 1 }}
              >
                {item.text}
              </span>
            ))}
          </div>

          {/* Horizontal Scrollable Weeks */}
          <div
            ref={scrollRef}
            className="flex-1 min-w-0 overflow-x-auto no-scrollbar pb-1"
          >
            <div style={{ width: gridPixelWidth }} className="space-y-1">
              {/* Month Labels Row */}
              <div className="relative h-3.5">
                {heatmap.monthLabels.map((ml) => (
                  <span
                    key={`${ml.monthKey}-${ml.weekIndex}`}
                    className="absolute top-0 text-[9px] font-semibold text-ink-muted whitespace-nowrap leading-none"
                    style={{ left: ml.weekIndex * colWidthPx }}
                  >
                    {ml.label}
                  </span>
                ))}
              </div>

              {/* Week Columns (7 rows × 52–53 cols) */}
              <div className="flex gap-[3px]">
                {heatmap.weeks.map((week, wi) => (
                  <div key={wi} className="flex flex-col gap-[3px]">
                    {week.map((cell) => {
                      if (cell.isOutOfRange || cell.isFuture) {
                        return (
                          <span
                            key={cell.dateKey}
                            className="w-[11px] h-[11px] rounded-[2.5px] opacity-0 pointer-events-none"
                            aria-hidden="true"
                          />
                        );
                      }

                      const isSelected = selectedCell?.dateKey === cell.dateKey;
                      return (
                        <button
                          key={cell.dateKey}
                          type="button"
                          onClick={() => {
                            setSelectedCell(cell);
                            playSfx("toggle");
                          }}
                          aria-label={`${cell.formattedLabel}: ${cell.habitSteps} langkah habit, ${cell.tasksCompleted} tugas selesai`}
                          className={`w-[11px] h-[11px] rounded-[2.5px] cursor-pointer transition-transform ${
                            LEVEL_CLASS[cell.level]
                          } ${
                            isSelected
                              ? "ring-2 ring-ink ring-offset-1 ring-offset-card scale-110"
                              : cell.isToday
                              ? "ring-1 ring-primary"
                              : ""
                          }`}
                        />
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Selected Day Live Readout */}
        <div className="rounded-xl bg-card border border-edge/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          {selectedCell ? (
            <>
              <span className="font-bold text-ink">
                {selectedCell.formattedLabel}
                {selectedCell.isToday ? " (Hari ini)" : ""}
              </span>
              <span className="text-ink-secondary tabular-nums">
                {selectedCell.habitSteps} langkah habit ·{" "}
                {selectedCell.tasksCompleted} tugas selesai
              </span>
            </>
          ) : (
            <span className="text-ink-muted">
              Ketuk salah satu kotak tanggal untuk melihat rincian aktivitas.
            </span>
          )}
        </div>

        {/* Legend */}
        <div className="flex items-center justify-end gap-1.5 text-[10px] text-ink-muted">
          <span>Kurang</span>
          {([0, 1, 2, 3, 4] as const).map((lvl) => (
            <span
              key={lvl}
              className={`w-[11px] h-[11px] rounded-[2.5px] ${LEVEL_CLASS[lvl]}`}
              aria-hidden="true"
            />
          ))}
          <span>Ramai</span>
        </div>
      </div>
    </section>
  );
}
