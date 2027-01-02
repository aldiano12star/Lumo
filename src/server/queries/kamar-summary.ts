import { prisma } from "@/lib/prisma";
import { getWibDateKey, getWibMonthRangeFromKey } from "@/lib/date-wib";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import {
  computeBestHabitStreak,
  type AchievementStatsInput,
} from "@/lib/lab-visuals";
import {
  computeServerEarnedCoins,
  type RpgProgressSummary,
} from "@/lib/lab-rpg";

/**
 * Super-light parallel aggregate query for Beranda (/) to show live coin balance
 * without pulling raw log rows.
 */
export async function getHomeKamarTeaser(): Promise<{
  serverEarnedCoins: number;
}> {
  const [habitStepAgg, completedTasksTotal, completedQuestsTotal] =
    await Promise.all([
      prisma.habitLog.aggregate({
        where: { OR: [{ currentCount: { gt: 0 } }, { isCompleted: true }] },
        _sum: { currentCount: true },
      }),
      prisma.task.count({ where: { isCompleted: true } }),
      prisma.dailyQuestLog.count({
        where: { userId: "fauzan-primary", status: "COMPLETED" },
      }),
    ]);

  const totalHabitTicks = habitStepAgg._sum.currentCount ?? 0;
  return {
    serverEarnedCoins: computeServerEarnedCoins({
      totalHabitTicks,
      totalTasksDone: completedTasksTotal,
      totalQuestsDone: completedQuestsTotal,
    }),
  };
}

export interface KamarSummaryResult {
  rpgProgress: RpgProgressSummary;
  achievementStats: AchievementStatsInput;
}

/**
 * Shared read-only aggregator for /kamar (15-item shop + 20 tiered/secret cards).
 */
export async function getKamarSummary(
  now: Date = new Date()
): Promise<KamarSummaryResult> {
  const todayKey = getWibDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);
  const currentMonthRange = getWibMonthRangeFromKey(currentMonthKey);

  const [
    profile,
    habitLogs,
    completedTasksTotal,
    completedQuestsTotal,
    wallets,
    currentMonthTxns,
    financeTxnCount,
  ] = await Promise.all([
    prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
      select: {
        totalXp: true,
        level: true,
        expenseLimitPct: true,
        savingsTargetPct: true,
      },
    }),
    prisma.habitLog.findMany({
      where: { OR: [{ currentCount: { gt: 0 } }, { isCompleted: true }] },
      select: {
        dateKey: true,
        currentCount: true,
        isCompleted: true,
        habit: {
          select: {
            habitType: true,
            targetCount: true,
          },
        },
      },
    }),
    prisma.task.count({ where: { isCompleted: true } }),
    prisma.dailyQuestLog.count({
      where: { userId: "fauzan-primary", status: "COMPLETED" },
    }),
    prisma.wallet.findMany({
      select: { id: true, type: true, balance: true },
    }),
    prisma.financeTransaction.findMany({
      where: {
        occurredAt: {
          gte: currentMonthRange.start,
          lt: currentMonthRange.end,
        },
      },
      select: {
        type: true,
        amount: true,
        category: true,
        fromWalletId: true,
        toWalletId: true,
        occurredAt: true,
      },
    }),
    prisma.financeTransaction.count(),
  ]);

  let totalHabitTicks = 0;
  const completedDateKeys: string[] = [];
  const fullCounterDaySet = new Set<string>();

  for (const log of habitLogs) {
    const target = Math.max(1, log.habit.targetCount ?? 1);
    const steps =
      log.currentCount > 0 ? log.currentCount : log.isCompleted ? 1 : 0;
    totalHabitTicks += steps;

    const isFull =
      log.isCompleted ||
      (log.habit.habitType === "COUNTER" && log.currentCount >= target);
    if (isFull) {
      completedDateKeys.push(log.dateKey);
      if (log.habit.habitType === "COUNTER" && target > 1) {
        fullCounterDaySet.add(log.dateKey);
      }
    }
  }

  const bestHabitStreak = computeBestHabitStreak(completedDateKeys);
  const financeMetrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns: currentMonthTxns,
    weeklyExpenseTxns: [],
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
  });

  const totalXp = profile?.totalXp ?? 0;
  const rpgProgress: RpgProgressSummary = {
    totalXp,
    totalHabitTicks,
    totalTasksDone: completedTasksTotal,
    totalQuestsDone: completedQuestsTotal,
    serverEarnedCoins: computeServerEarnedCoins({
      totalHabitTicks,
      totalTasksDone: completedTasksTotal,
      totalQuestsDone: completedQuestsTotal,
    }),
  };

  const achievementStats: AchievementStatsInput = {
    level: profile?.level ?? 1,
    totalXp,
    totalHabitCompletions: totalHabitTicks,
    fullCounterHabitDays: fullCounterDaySet.size,
    bestHabitStreak,
    completedQuestsCount: completedQuestsTotal,
    completedTasksCount: completedTasksTotal,
    financeTxnCount,
    basisDana: financeMetrics.basisDana,
    expenseLimitPct: financeMetrics.expenseLimitPct,
    expenseUsedPctOfBasis: financeMetrics.expenseUsedPctOfBasis,
  };

  return { rpgProgress, achievementStats };
}
