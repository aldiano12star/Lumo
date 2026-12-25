import { Prisma } from "@prisma/client";
import {
  getWibIsoWeekKey,
  getWibLast7DaysRange,
  getWibMonthRange,
} from "@/lib/date-wib";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import {
  generateWeeklyWrapContent,
  type WeeklyMetricsSnapshot,
} from "@/lib/gemini";
import { calculateHabitMetrics } from "@/lib/habit-metrics";
import { prisma } from "@/lib/prisma";

export async function computeCurrentWeekSnapshot(now: Date = new Date()): Promise<{
  weekKey: string;
  start: Date;
  end: Date;
  snapshot: WeeklyMetricsSnapshot;
}> {
  const weekKey = getWibIsoWeekKey(now);
  const { start, end, startKey, endKey } = getWibLast7DaysRange(now);
  const { start: monthStart, end: monthEnd } = getWibMonthRange(now);

  const [
    profile,
    tasksCompleted,
    tasksPending,
    habits,
    habitLogs,
    wallets,
    monthlyTxns,
    weeklyTxns,
    recentGrades,
    focusAgg,
  ] = await Promise.all([
    prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
      select: { expenseLimitPct: true, savingsTargetPct: true },
    }),
    prisma.task.count({
      where: {
        isCompleted: true,
        completedAt: { gte: start, lt: end },
      },
    }),
    prisma.task.count({
      where: { isCompleted: false },
    }),
    prisma.habit.findMany({
      where: { isActive: true },
      select: { id: true, createdAt: true },
    }),
    prisma.habitLog.findMany({
      where: { dateKey: { gte: startKey, lte: endKey } },
      select: {
        habitId: true,
        dateKey: true,
        isCompleted: true,
        xpAwarded: true,
      },
    }),
    prisma.wallet.findMany({
      select: { id: true, type: true, balance: true },
    }),
    prisma.financeTransaction.findMany({
      where: { occurredAt: { gte: monthStart, lt: monthEnd } },
      select: {
        type: true,
        amount: true,
        category: true,
        fromWalletId: true,
        toWalletId: true,
        occurredAt: true,
      },
    }),
    prisma.financeTransaction.findMany({
      where: { occurredAt: { gte: start, lt: end } },
      select: {
        type: true,
        amount: true,
        fromWalletId: true,
        toWalletId: true,
      },
    }),
    prisma.gradeRecord.findMany({
      where: { recordedAt: { gte: start, lt: end } },
      include: { subject: { select: { name: true } } },
      orderBy: { recordedAt: "desc" },
      take: 10,
    }),
    prisma.focusSession.aggregate({
      where: {
        status: "COMPLETED",
        startedAt: { gte: start, lt: end },
      },
      _sum: { completedMinutes: true },
    }),
  ]);

  const habitMetrics = calculateHabitMetrics(habits, habitLogs, endKey, now);
  const financeMetrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns,
    weeklyExpenseTxns: [],
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
  });

  const savingsWalletId = wallets.find((w) => w.type === "SAVINGS")?.id;
  let totalExpense7d = 0;
  let savingsAdded7d = 0;
  for (const t of weeklyTxns) {
    if (t.type === "EXPENSE") totalExpense7d += t.amount;
    if (t.type === "TRANSFER" && savingsWalletId) {
      if (t.toWalletId === savingsWalletId) savingsAdded7d += t.amount;
      if (t.fromWalletId === savingsWalletId) savingsAdded7d -= t.amount;
    }
  }

  return {
    weekKey,
    start,
    end,
    snapshot: {
      weekKey,
      dateRangeLabel: `${startKey} s.d. ${endKey}`,
      tasksCompleted,
      tasksPending,
      habitConsistencyPct: habitMetrics.monthlyConsistencyPct,
      expenseUsedPct: financeMetrics.expenseUsedPctOfBasis,
      totalExpenseRupiah: totalExpense7d,
      savingsAddedRupiah: savingsAdded7d,
      recentGrades: recentGrades.map((g) => ({
        subject: g.subject.name,
        score: g.score,
        category: g.category,
      })),
      focusMinutesTotal: focusAgg._sum.completedMinutes ?? 0,
    },
  };
}

export async function generateAndSaveWeeklyReport() {
  const { weekKey, start, end, snapshot } = await computeCurrentWeekSnapshot();
  const report = await generateWeeklyWrapContent({ metricsSnapshot: snapshot });

  return prisma.weeklyReport.upsert({
    where: { weekKey },
    update: {
      startDate: start,
      endDate: end,
      metricsSnapshot: snapshot as unknown as Prisma.InputJsonValue,
      narrativeReview: report.narrativeReview,
      actionableAdvice: report.actionableAdvice,
      isRead: false,
    },
    create: {
      weekKey,
      startDate: start,
      endDate: end,
      metricsSnapshot: snapshot as unknown as Prisma.InputJsonValue,
      narrativeReview: report.narrativeReview,
      actionableAdvice: report.actionableAdvice,
    },
  });
}
