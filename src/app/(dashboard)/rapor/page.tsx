import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import type { WeeklyMetricsSnapshot } from "@/lib/gemini";
import { computeCurrentWeekSnapshot } from "@/server/helpers/briefing-report";
import {
  WeeklyReportClientView,
  type WeeklyReportItem,
} from "@/components/report/WeeklyReportClientView";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Rapor Mingguan",
};

export default async function RaporPage() {
  const [reports, currentWeek] = await Promise.all([
    prisma.weeklyReport.findMany({
      orderBy: { weekKey: "desc" },
      take: 12,
    }),
    computeCurrentWeekSnapshot(),
  ]);

  const serializedReports: WeeklyReportItem[] = reports.map((r) => {
    const snap = r.metricsSnapshot as unknown as WeeklyMetricsSnapshot | null;
    return {
      id: r.id,
      weekKey: r.weekKey,
      dateRangeLabel: snap?.dateRangeLabel ?? r.weekKey,
      narrativeReview: r.narrativeReview,
      actionableAdvice: r.actionableAdvice,
      isRead: r.isRead,
      metricsSnapshot: snap,
    };
  });

  return (
    <div className="space-y-4 animate-page-enter">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link
            href="/"
            aria-label="Kembali ke Beranda"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
              Rapor Mingguan Lumo
            </h1>
            <p className="text-xs text-ink-muted truncate">
              Evaluasi jujur &amp; saran praktis untuk minggu depan
            </p>
          </div>
        </div>
      </header>

      <WeeklyReportClientView
        reports={serializedReports}
        liveSnapshot={currentWeek.snapshot}
      />
    </div>
  );
}
