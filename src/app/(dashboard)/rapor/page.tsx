import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { computeWeeklyHighlights } from "@/lib/companion-helpers";
import { getWibDateKey, getWibLast7DaysRange } from "@/lib/date-wib";
import { prisma } from "@/lib/prisma";
import type { WeeklyMetricsSnapshot } from "@/lib/gemini";
import { computeCurrentWeekSnapshot } from "@/server/helpers/briefing-report";
import { getMemoriesSummary } from "@/server/queries/memories-summary";
import {
  WeeklyReportClientView,
  type WeeklyReportItem,
} from "@/components/report/WeeklyReportClientView";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Rapor Mingguan",
};

export default async function RaporPage() {
  const now = new Date();
  const { start: currStart, end: currEnd, startKey: currStartKey, endKey: currEndKey } =
    getWibLast7DaysRange(now);
  const prevEnd = currStart;
  const prevStart = new Date(currStart.getTime() - 7 * 86_400_000);
  const prevStartKey = getWibDateKey(prevStart);
  const prevEndKey = getWibDateKey(new Date(currStart.getTime() - 1000));

  const [
    reports,
    currentWeek,
    prevExpenseAgg,
    currHabitLogs,
    prevHabitCompletedCount,
    prevTasksCompleted,
    memoriesSummary,
  ] = await Promise.all([
    prisma.weeklyReport.findMany({
      orderBy: { weekKey: "desc" },
      take: 12,
    }),
    computeCurrentWeekSnapshot(now),
    prisma.financeTransaction.aggregate({
      where: {
        type: "EXPENSE",
        occurredAt: { gte: prevStart, lt: prevEnd },
      },
      _sum: { amount: true },
    }),
    prisma.habitLog.findMany({
      where: {
        dateKey: { gte: currStartKey, lte: currEndKey },
        isCompleted: true,
      },
      include: { habit: { select: { title: true } } },
    }),
    prisma.habitLog.count({
      where: {
        dateKey: { gte: prevStartKey, lte: prevEndKey },
        isCompleted: true,
      },
    }),
    prisma.task.count({
      where: {
        isCompleted: true,
        completedAt: { gte: prevStart, lt: prevEnd },
      },
    }),
    getMemoriesSummary(now, { includeFinance: true }),
  ]);

  // Pick top completed habit this week
  const habitCountMap = new Map<string, { title: string; count: number }>();
  for (const log of currHabitLogs) {
    const existing = habitCountMap.get(log.habitId);
    if (existing) existing.count += 1;
    else habitCountMap.set(log.habitId, { title: log.habit.title, count: 1 });
  }
  const topHabit = Array.from(habitCountMap.values()).sort(
    (a, b) => b.count - a.count
  )[0];

  // Pick top grade from current week snapshot
  const topGrade = currentWeek.snapshot.recentGrades
    .slice()
    .sort((a, b) => b.score - a.score)[0];

  const weeklyHighlights = computeWeeklyHighlights(
    {
      totalExpenseRupiah: currentWeek.snapshot.totalExpenseRupiah,
      habitCompletedCount: currHabitLogs.length,
      tasksCompleted: currentWeek.snapshot.tasksCompleted,
      topHabitTitle: topHabit?.title ?? null,
      topGradeSubject: topGrade?.subject ?? null,
      topGradeScore: topGrade?.score ?? null,
    },
    {
      totalExpenseRupiah: prevExpenseAgg._sum.amount ?? 0,
      habitCompletedCount: prevHabitCompletedCount,
      tasksCompleted: prevTasksCompleted,
    }
  );

  // Also ensure currEnd is unused warning-free
  void currEnd;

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
    <div className="space-y-4">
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
        highlights={weeklyHighlights}
        wrappedMonths={memoriesSummary.wrappedMonths}
      />
    </div>
  );
}
