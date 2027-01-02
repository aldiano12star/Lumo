import { prisma } from "@/lib/prisma";
import { getWibDateKey, getWibMonthRangeFromKey } from "@/lib/date-wib";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import { computeBestHabitStreak } from "@/lib/lab-visuals";
import {
  buildMemoryForest,
  buildMonthlyWrapped,
  getDaysInMonthKey,
  MEMORY_FOREST_START_MONTH,
  shiftMonthKeySafe,
  type MemoryForestMonth,
  type MemoryMonthInput,
  type MonthlyWrappedData,
} from "@/lib/lab-memories";

export interface MemoriesSummaryOptions {
  includeFinance?: boolean;
}

export interface MemoriesSummaryResult {
  memoryForest: MemoryForestMonth[];
  wrappedMonths: MonthlyWrappedData[];
}

/**
 * Shared read-only aggregator for dynamic Memory Forest (/habit, since Jan 2027)
 * and Lumo Wrapped (/rapor). Uses minimal select projections without sending raw rows.
 */
export async function getMemoriesSummary(
  now: Date = new Date(),
  options: MemoriesSummaryOptions = {}
): Promise<MemoriesSummaryResult> {
  const includeFinance = options.includeFinance ?? false;
  const todayKey = getWibDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);
  const earliestMonthKey =
    currentMonthKey < MEMORY_FOREST_START_MONTH
      ? currentMonthKey
      : MEMORY_FOREST_START_MONTH;
  const earliestMonthRangeStart = getWibMonthRangeFromKey(earliestMonthKey).start;
  const currentMonthRange = getWibMonthRangeFromKey(currentMonthKey);

  const [
    profile,
    activeHabitCount,
    habitLogs,
    completedTasks,
    completedQuests,
    wallets,
    yearTxns,
  ] = await Promise.all([
    includeFinance
      ? prisma.userProfile.findUnique({
          where: { id: "fauzan-primary" },
          select: {
            totalXp: true,
            level: true,
            expenseLimitPct: true,
            savingsTargetPct: true,
          },
        })
      : Promise.resolve(null),
    prisma.habit.count({ where: { isActive: true } }),
    prisma.habitLog.findMany({
      where: {
        dateKey: { gte: `${earliestMonthKey}-01` },
        OR: [{ isCompleted: true }, { currentCount: { gt: 0 } }],
      },
      select: {
        dateKey: true,
        currentCount: true,
        isCompleted: true,
        habit: {
          select: {
            title: true,
            habitType: true,
            targetCount: true,
          },
        },
      },
    }),
    prisma.task.findMany({
      where: {
        isCompleted: true,
        completedAt: { gte: earliestMonthRangeStart },
      },
      select: { completedAt: true },
    }),
    prisma.dailyQuestLog.findMany({
      where: {
        userId: "fauzan-primary",
        status: "COMPLETED",
        dateKey: { gte: `${earliestMonthKey}-01` },
      },
      select: { dateKey: true },
    }),
    includeFinance
      ? prisma.wallet.findMany({
          select: { id: true, type: true, balance: true },
        })
      : Promise.resolve([]),
    includeFinance
      ? prisma.financeTransaction.findMany({
          where: {
            occurredAt: {
              gte: earliestMonthRangeStart,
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
        })
      : Promise.resolve([]),
  ]);

  const monthHabitCounts = new Map<string, Map<string, number>>();
  const monthActiveDaySets = new Map<string, Set<string>>();
  const dayCompletedHabitCounts = new Map<string, number>();
  const monthPerfectDaySets = new Map<string, Set<string>>();
  const monthInputs: Record<string, Partial<MemoryMonthInput>> = {};

  const ensureMonthBucket = (mk: string) => {
    if (!monthInputs[mk]) {
      monthInputs[mk] = {
        monthKey: mk,
        activeDays: 0,
        totalCompletions: 0,
        totalHabitSteps: 0,
        perfectDays: 0,
        tasksDone: 0,
        questsDone: 0,
        topHabitName: null,
        bestStreakInMonth: 0,
        incomeMonth: 0,
        expenseMonth: 0,
        savingsNetMonth: 0,
      };
    }
    return monthInputs[mk]!;
  };

  for (const log of habitLogs) {
    const mk = log.dateKey.slice(0, 7);
    if (mk < earliestMonthKey || mk > currentMonthKey) continue;

    const target = Math.max(1, log.habit.targetCount ?? 1);
    const isFull =
      log.isCompleted ||
      (log.habit.habitType === "COUNTER" && log.currentCount >= target);
    const steps =
      log.currentCount > 0 ? log.currentCount : log.isCompleted ? 1 : 0;

    const bucket = ensureMonthBucket(mk);
    bucket.totalHabitSteps = (bucket.totalHabitSteps ?? 0) + steps;
    if (isFull) {
      dayCompletedHabitCounts.set(
        log.dateKey,
        (dayCompletedHabitCounts.get(log.dateKey) ?? 0) + 1
      );
      bucket.totalCompletions = (bucket.totalCompletions ?? 0) + 1;
      const perHabit = monthHabitCounts.get(mk) ?? new Map<string, number>();
      perHabit.set(log.habit.title, (perHabit.get(log.habit.title) ?? 0) + 1);
      monthHabitCounts.set(mk, perHabit);
    }

    if (steps > 0) {
      const activeSet = monthActiveDaySets.get(mk) ?? new Set<string>();
      activeSet.add(log.dateKey);
      monthActiveDaySets.set(mk, activeSet);
    }
  }

  for (const task of completedTasks) {
    if (!task.completedAt) continue;
    const dk = getWibDateKey(task.completedAt);
    const mk = dk.slice(0, 7);
    if (mk < earliestMonthKey || mk > currentMonthKey) continue;

    const bucket = ensureMonthBucket(mk);
    bucket.tasksDone = (bucket.tasksDone ?? 0) + 1;
    const activeSet = monthActiveDaySets.get(mk) ?? new Set<string>();
    activeSet.add(dk);
    monthActiveDaySets.set(mk, activeSet);
  }

  for (const q of completedQuests) {
    const mk = q.dateKey.slice(0, 7);
    if (mk < earliestMonthKey || mk > currentMonthKey) continue;
    const bucket = ensureMonthBucket(mk);
    bucket.questsDone = (bucket.questsDone ?? 0) + 1;
  }

  const currentMonthTxns: Array<(typeof yearTxns)[number]> = [];
  const savingsWallet = wallets.find((w) => w.type === "SAVINGS");
  if (includeFinance) {
    for (const txn of yearTxns) {
      const mk = getWibDateKey(txn.occurredAt).slice(0, 7);
      if (mk === currentMonthKey) {
        currentMonthTxns.push(txn);
      }
      if (mk >= earliestMonthKey && mk <= currentMonthKey) {
        const bucket = ensureMonthBucket(mk);
        if (txn.type === "INCOME") {
          bucket.incomeMonth = (bucket.incomeMonth ?? 0) + txn.amount;
        } else if (txn.type === "EXPENSE") {
          bucket.expenseMonth = (bucket.expenseMonth ?? 0) + txn.amount;
        } else if (txn.type === "TRANSFER" && savingsWallet) {
          if (txn.toWalletId === savingsWallet.id) {
            bucket.savingsNetMonth = (bucket.savingsNetMonth ?? 0) + txn.amount;
          }
          if (txn.fromWalletId === savingsWallet.id) {
            bucket.savingsNetMonth = (bucket.savingsNetMonth ?? 0) - txn.amount;
          }
        }
      }
    }
  }

  if (activeHabitCount > 0) {
    dayCompletedHabitCounts.forEach((cnt, dk) => {
      if (cnt >= activeHabitCount) {
        const mk = dk.slice(0, 7);
        const perfSet = monthPerfectDaySets.get(mk) ?? new Set<string>();
        perfSet.add(dk);
        monthPerfectDaySets.set(mk, perfSet);
      }
    });
  }

  let cursor = currentMonthKey;
  let guard = 0;
  while (cursor >= earliestMonthKey && guard < 600) {
    const mk = cursor;
    cursor = shiftMonthKeySafe(cursor, -1);
    guard += 1;

    const bucket = ensureMonthBucket(mk);
    const activeSet = monthActiveDaySets.get(mk);
    bucket.activeDays = Math.min(getDaysInMonthKey(mk), activeSet?.size ?? 0);
    bucket.perfectDays = monthPerfectDaySets.get(mk)?.size ?? 0;

    if (activeSet && activeSet.size > 0) {
      bucket.bestStreakInMonth = computeBestHabitStreak(Array.from(activeSet));
    }

    const perHabit = monthHabitCounts.get(mk);
    if (perHabit && perHabit.size > 0) {
      let bestName: string | null = null;
      let bestCnt = 0;
      perHabit.forEach((cnt, name) => {
        if (cnt > bestCnt) {
          bestCnt = cnt;
          bestName = name;
        }
      });
      bucket.topHabitName = bestName;
    }
  }

  const memoryForest = buildMemoryForest(todayKey, monthInputs);
  if (!includeFinance) {
    return { memoryForest, wrappedMonths: [] };
  }

  const financeMetrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns: currentMonthTxns,
    weeklyExpenseTxns: [],
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
  });

  const wrappedMonths = memoryForest.map((month) => {
    const input = monthInputs[month.monthKey] ?? {};
    const basisForMonth =
      (input.incomeMonth ?? 0) > 0
        ? (input.incomeMonth ?? 0)
        : month.monthKey === currentMonthKey
        ? financeMetrics.basisDana
        : 0;
    return buildMonthlyWrapped({
      month,
      input,
      expenseLimitPct: profile?.expenseLimitPct ?? 80,
      savingsTargetPct: profile?.savingsTargetPct ?? 20,
      basisDana: basisForMonth,
      level: profile?.level ?? 1,
      totalXp: profile?.totalXp ?? 0,
    });
  });

  return { memoryForest, wrappedMonths };
}
