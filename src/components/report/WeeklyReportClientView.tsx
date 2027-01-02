"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CheckCircle2,
  CheckSquare,
  Compass,
  RefreshCw,
  ScrollText,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { WeeklyHighlightItem } from "@/lib/companion-helpers";
import { formatRupiah } from "@/lib/date-wib";
import type { WeeklyMetricsSnapshot } from "@/lib/gemini";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import { LumoWrappedCard } from "@/components/lab/LumoWrappedCard";
import type { MonthlyWrappedData } from "@/lib/lab-memories";
import {
  markWeeklyReportReadAction,
  triggerManualWeeklyReportAction,
} from "@/server/actions/system.actions";
import { toast } from "@/components/ui/Toast";

export interface WeeklyReportItem {
  id: string;
  weekKey: string;
  dateRangeLabel: string;
  narrativeReview: string;
  actionableAdvice: string;
  isRead: boolean;
  metricsSnapshot: WeeklyMetricsSnapshot | null;
}

interface WeeklyReportClientViewProps {
  reports: WeeklyReportItem[];
  liveSnapshot: WeeklyMetricsSnapshot;
  highlights?: WeeklyHighlightItem[];
  wrappedMonths?: MonthlyWrappedData[];
}

export function WeeklyReportClientView({
  reports,
  liveSnapshot,
  highlights = [],
  wrappedMonths = [],
}: WeeklyReportClientViewProps) {
  const [selectedWeekKey, setSelectedWeekKey] = useState<string>(
    reports[0]?.weekKey ?? liveSnapshot.weekKey
  );
  const [isGenerating, startGenerateTransition] = useTransition();
  const [isMarking, startMarkTransition] = useTransition();

  const activeReport = useMemo(
    () => reports.find((r) => r.weekKey === selectedWeekKey) ?? reports[0] ?? null,
    [reports, selectedWeekKey]
  );

  const displayedMetrics = activeReport?.metricsSnapshot ?? liveSnapshot;

  function handleGenerateReport() {
    startGenerateTransition(async () => {
      const res = await triggerManualWeeklyReportAction();
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  function handleMarkRead(id: string) {
    startMarkTransition(async () => {
      const res = await markWeeklyReportReadAction(id);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  return (
    <div className="space-y-4">
      {/* Deterministic Weekly Highlights (0 AI tokens) */}
      {highlights.length > 0 && (
        <section className="rounded-3xl border border-edge bg-card p-4 shadow-xs space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-ink">Sorotan Minggu Ini</h2>
            <span className="text-[11px] font-medium text-ink-muted">
              Otomatis vs 7 hari lalu
            </span>
          </div>
          <ul className="divide-y divide-edge/60">
            {highlights.map((item) => {
              const Icon =
                item.category === "FINANCE"
                  ? Wallet
                  : item.category === "HABIT"
                  ? Sparkles
                  : CheckSquare;
              const toneClass =
                item.tone === "positive"
                  ? "text-success"
                  : item.tone === "warning"
                  ? "text-warning"
                  : "text-primary";

              return (
                <li
                  key={`${item.category}-${item.title}`}
                  className="py-2 first:pt-0.5 last:pb-0.5 flex items-start gap-2.5"
                >
                  <Icon className={`h-4 w-4 shrink-0 mt-0.5 ${toneClass}`} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-xs font-semibold text-ink truncate">
                      {item.title}
                    </p>
                    <p className="text-[11px] text-ink-secondary leading-snug">
                      {item.detail}
                    </p>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {/* Live / Selected Week 4 Bento Metrics */}
      <section className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl border border-edge bg-card p-3.5 shadow-xs space-y-1">
          <p className="text-[11px] text-ink-muted">Tugas Tuntas (7 Hari)</p>
          <p className="text-lg font-bold text-ink tabular-nums">
            {displayedMetrics.tasksCompleted} selesai
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums">
            {displayedMetrics.tasksPending} masih aktif
          </p>
        </div>

        <div className="rounded-2xl border border-edge bg-card p-3.5 shadow-xs space-y-1">
          <p className="text-[11px] text-ink-muted">Konsistensi Habit</p>
          <p className="text-lg font-bold text-ink tabular-nums">
            {displayedMetrics.habitConsistencyPct}%
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums">
            {displayedMetrics.focusMinutesTotal} mnt fokus
          </p>
        </div>

        <div className="rounded-2xl border border-edge bg-card p-3.5 shadow-xs space-y-1">
          <p className="text-[11px] text-ink-muted">Jajan Bulan Ini</p>
          <p className="text-lg font-bold text-ink tabular-nums">
            {displayedMetrics.expenseUsedPct}% / 80%
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums truncate">
            7h: {formatRupiah(displayedMetrics.totalExpenseRupiah)}
          </p>
        </div>

        <div className="rounded-2xl border border-edge bg-card p-3.5 shadow-xs space-y-1">
          <p className="text-[11px] text-ink-muted">Tabungan 7 Hari</p>
          <p className="text-lg font-bold text-success tabular-nums truncate">
            {formatRupiah(displayedMetrics.savingsAddedRupiah)}
          </p>
          <p className="text-[11px] text-ink-secondary tabular-nums">
            {displayedMetrics.recentGrades.length} nilai baru
          </p>
        </div>
      </section>

      {/* Week Selector */}
      {reports.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {reports.map((rep) => (
            <button
              key={rep.id}
              type="button"
              onClick={() => setSelectedWeekKey(rep.weekKey)}
              className={`min-h-[44px] px-3.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 tabular-nums cursor-pointer ${
                activeReport?.weekKey === rep.weekKey
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              {rep.weekKey}
            </button>
          ))}
        </div>
      )}

      {/* Lumo Narrative Review */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center gap-3.5">
          <LumoAvatar
            expression={isGenerating ? "THINKING" : "BRIEFING"}
            size={68}
          />
          <div className="min-w-0 flex-1 space-y-0.5">
            <h2 className="text-sm font-bold text-ink">
              {activeReport
                ? `Evaluasi Jujur Lumo (${activeReport.weekKey})`
                : `Rapor ${liveSnapshot.weekKey} Belum Disusun`}
            </h2>
            <p className="text-xs text-ink-muted tabular-nums truncate">
              {displayedMetrics.dateRangeLabel}
            </p>
          </div>
        </div>

        {activeReport ? (
          <>
            <p className="text-sm text-ink leading-relaxed whitespace-pre-line">
              {activeReport.narrativeReview}
            </p>

            <div className="rounded-2xl bg-surface-container-low border border-edge/70 p-3.5 flex items-start gap-2.5">
              <Compass className="h-5 w-5 text-primary shrink-0 mt-0.5" />
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-xs font-bold text-primary">
                  Langkah Minggu Depan
                </p>
                <p className="text-xs text-ink-secondary leading-relaxed whitespace-pre-line">
                  {activeReport.actionableAdvice}
                </p>
              </div>
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-edge p-6 text-center space-y-2">
            <ScrollText className="h-6 w-6 text-ink-muted mx-auto" />
            <p className="text-xs text-ink-secondary">
              Rapor mingguan otomatis terbit setiap Minggu 19:30 WIB, atau kamu bisa buat pratinjaunya sekarang.
            </p>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleGenerateReport}
            disabled={isGenerating}
            className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw
              className={`h-4 w-4 shrink-0 ${isGenerating ? "animate-spin" : ""}`}
            />
            <span>
              {isGenerating
                ? "Menyusun Rapor..."
                : "Buat / Perbarui Rapor Minggu Ini"}
            </span>
          </button>

          {activeReport && !activeReport.isRead && (
            <button
              type="button"
              onClick={() => handleMarkRead(activeReport.id)}
              disabled={isMarking}
              className="min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
              <span>Tandai Dibaca</span>
            </button>
          )}
        </div>
      </section>

      {wrappedMonths.length > 0 && (
        <div id="wrapped" className="scroll-mt-4">
          <LumoWrappedCard wrappedMonths={wrappedMonths} />
        </div>
      )}
    </div>
  );
}
