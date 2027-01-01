import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { LabHubClient } from "@/components/lab/LabHubClient";
import { getCachedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  getWibDateKey,
  getWibMonthRangeFromKey,
} from "@/lib/date-wib";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import {
  buildLightJarOrbs,
  computeBestHabitStreak,
  evaluateAchievementCards,
  type LightJarOrbActivity,
} from "@/lib/lab-visuals";
import {
  addDaysToDateKey,
  buildMemoryForest,
  buildMonthlyWrapped,
  buildYearHeatmap,
  getDaysInMonthKey,
  shiftMonthKeySafe,
  type HeatmapDayInput,
  type MemoryMonthInput,
} from "@/lib/lab-memories";
import {
  computeServerEarnedCoins,
  type RpgProgressSummary,
} from "@/lib/lab-rpg";
import { parseLabTabParam } from "@/lib/command-palette";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lab Eksperimen",
};

export default async function LabPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const session = await getCachedSession();
  if (!session?.user?.email) {
    redirect("/login");
  }

  const resolvedSearchParams = await searchParams;
  const initialTab = parseLabTabParam(resolvedSearchParams?.tab);

  const now = new Date();
  const todayKey = getWibDateKey(now);
  const currentMonthKey = todayKey.slice(0, 7);
  const earliestMonthKey = shiftMonthKeySafe(currentMonthKey, -11);
  const yearStartKey = addDaysToDateKey(todayKey, -364); // Exact 365 days
  const jarStartKey = addDaysToDateKey(todayKey, -29); // Last 30 days
  const streakStartKey = addDaysToDateKey(todayKey, -89); // Last 90 days

  const earliestMonthRangeStart = getWibMonthRangeFromKey(earliestMonthKey).start;
  const currentMonthRange = getWibMonthRangeFromKey(currentMonthKey);

  // Use the earlier bound so 1 single indexed query serves both 365d heatmap and 12m forest
  const queryStartDateKey =
    `${earliestMonthKey}-01` < yearStartKey
      ? `${earliestMonthKey}-01`
      : yearStartKey;

  const [
    profile,
    activeHabitCount,
    yearHabitLogs,
    totalHabitCompletions,
    completedTasksYear,
    completedTasksTotal,
    completedQuestsYear,
    completedQuestsTotal,
    wallets,
    yearTxns,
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
    prisma.habit.count({
      where: { isActive: true },
    }),
    prisma.habitLog.findMany({
      where: {
        dateKey: { gte: queryStartDateKey },
        OR: [{ isCompleted: true }, { currentCount: { gt: 0 } }],
      },
      select: {
        id: true,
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
      orderBy: [{ dateKey: "desc" }],
    }),
    prisma.habitLog.count({
      where: { isCompleted: true },
    }),
    prisma.task.findMany({
      where: {
        isCompleted: true,
        completedAt: { gte: earliestMonthRangeStart },
      },
      select: {
        completedAt: true,
      },
    }),
    prisma.task.count({
      where: { isCompleted: true },
    }),
    prisma.dailyQuestLog.findMany({
      where: {
        userId: "fauzan-primary",
        status: "COMPLETED",
        dateKey: { gte: `${earliestMonthKey}-01` },
      },
      select: {
        dateKey: true,
      },
    }),
    prisma.dailyQuestLog.count({
      where: {
        userId: "fauzan-primary",
        status: "COMPLETED",
      },
    }),
    prisma.wallet.findMany({
      select: { id: true, type: true, balance: true },
    }),
    prisma.financeTransaction.findMany({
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
    }),
    prisma.financeTransaction.count(),
  ]);

  // 1. Aggregate Light Jar orbs (30d), streaks (90d), Heatmap (365d), and Memory Forest (12m)
  const jarActivities: LightJarOrbActivity[] = [];
  const streakCompletedDateKeys: string[] = [];
  const fullCounterDaySet = new Set<string>();

  const dailyMap: Record<string, HeatmapDayInput> = {};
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

  for (const log of yearHabitLogs) {
    const target = Math.max(1, log.habit.targetCount ?? 1);
    const isFull =
      log.isCompleted ||
      (log.habit.habitType === "COUNTER" && log.currentCount >= target);
    const steps =
      log.currentCount > 0 ? log.currentCount : log.isCompleted ? 1 : 0;

    // Heatmap daily map (365d)
    if (log.dateKey >= yearStartKey && log.dateKey <= todayKey) {
      const day = dailyMap[log.dateKey] ?? {
        dateKey: log.dateKey,
        habitSteps: 0,
        habitsCompleted: 0,
        tasksCompleted: 0,
        isPerfectDay: false,
      };
      day.habitSteps += steps;
      if (isFull) day.habitsCompleted += 1;
      if (activeHabitCount > 0 && day.habitsCompleted >= activeHabitCount) {
        day.isPerfectDay = true;
      }
      dailyMap[log.dateKey] = day;
    }

    // Memory forest monthly habit buckets (12m)
    const mk = log.dateKey.slice(0, 7);
    if (mk >= earliestMonthKey && mk <= currentMonthKey) {
      const bucket = ensureMonthBucket(mk);
      bucket.totalHabitSteps = (bucket.totalHabitSteps ?? 0) + steps;
      if (isFull) {
        dayCompletedHabitCounts.set(
          log.dateKey,
          (dayCompletedHabitCounts.get(log.dateKey) ?? 0) + 1
        );
        bucket.totalCompletions = (bucket.totalCompletions ?? 0) + 1;
        const perHabit = monthHabitCounts.get(mk) ?? new Map<string, number>();
        perHabit.set(
          log.habit.title,
          (perHabit.get(log.habit.title) ?? 0) + 1
        );
        monthHabitCounts.set(mk, perHabit);
      }

      if (steps > 0) {
        const activeSet = monthActiveDaySets.get(mk) ?? new Set<string>();
        activeSet.add(log.dateKey);
        monthActiveDaySets.set(mk, activeSet);
      }
    }

    // Light Jar (30d) & Achievement stats (90d)
    if (isFull) {
      if (log.dateKey >= streakStartKey) {
        streakCompletedDateKeys.push(log.dateKey);
        if (log.habit.habitType === "COUNTER" && target > 1) {
          fullCounterDaySet.add(log.dateKey);
        }
      }
      if (log.dateKey >= jarStartKey) {
        jarActivities.push({
          id: log.id,
          habitTitle: log.habit.title,
          habitType: log.habit.habitType,
          dateKey: log.dateKey,
          isToday: log.dateKey === todayKey,
        });
      }
    }
  }

  // Merge completed tasks into Heatmap + Memory Forest
  for (const task of completedTasksYear) {
    if (!task.completedAt) continue;
    const dk = getWibDateKey(task.completedAt);
    if (dk >= yearStartKey && dk <= todayKey) {
      const day = dailyMap[dk] ?? {
        dateKey: dk,
        habitSteps: 0,
        habitsCompleted: 0,
        tasksCompleted: 0,
      };
      day.tasksCompleted += 1;
      dailyMap[dk] = day;
    }

    const mk = dk.slice(0, 7);
    if (mk >= earliestMonthKey && mk <= currentMonthKey) {
      const bucket = ensureMonthBucket(mk);
      bucket.tasksDone = (bucket.tasksDone ?? 0) + 1;
      const activeSet = monthActiveDaySets.get(mk) ?? new Set<string>();
      activeSet.add(dk);
      monthActiveDaySets.set(mk, activeSet);
    }
  }

  // Merge completed Daily Quests into Memory Forest
  for (const q of completedQuestsYear) {
    const mk = q.dateKey.slice(0, 7);
    if (mk >= earliestMonthKey && mk <= currentMonthKey) {
      const bucket = ensureMonthBucket(mk);
      bucket.questsDone = (bucket.questsDone ?? 0) + 1;
    }
  }

  // Merge monthly finance aggregates (12m)
  const currentMonthTxns: typeof yearTxns = [];
  const savingsWallet = wallets.find((w) => w.type === "SAVINGS");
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

  // Mark perfect days accurately for all 12 full months (including leading boundary days)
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

  // Finalize per-month active days, perfect days, top habit, and best streak
  for (let i = 0; i < 12; i++) {
    const mk = shiftMonthKeySafe(currentMonthKey, -i);
    const bucket = ensureMonthBucket(mk);
    const activeSet = monthActiveDaySets.get(mk);
    bucket.activeDays = activeSet ? activeSet.size : 0;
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

    // Clamp activeDays to actual days in month for safety
    bucket.activeDays = Math.min(getDaysInMonthKey(mk), bucket.activeDays ?? 0);
  }

  const jarOrbsSummary = buildLightJarOrbs(jarActivities);
  const bestHabitStreak = computeBestHabitStreak(streakCompletedDateKeys);

  const financeMetrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns: currentMonthTxns,
    weeklyExpenseTxns: [],
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
  });

  const achievementCards = evaluateAchievementCards({
    level: profile?.level ?? 1,
    totalXp: profile?.totalXp ?? 0,
    totalHabitCompletions,
    fullCounterHabitDays: fullCounterDaySet.size,
    bestHabitStreak,
    completedQuestsCount: completedQuestsTotal,
    completedTasksCount: completedTasksTotal,
    financeTxnCount,
    basisDana: financeMetrics.basisDana,
    expenseLimitPct: financeMetrics.expenseLimitPct,
    expenseUsedPctOfBasis: financeMetrics.expenseUsedPctOfBasis,
  });

  const yearHeatmap = buildYearHeatmap(todayKey, dailyMap);
  const memoryForest = buildMemoryForest(todayKey, monthInputs);
  const totalHabitTicksYear = memoryForest.reduce(
    (sum, m) => sum + m.totalHabitSteps,
    0
  );
  const totalXp = profile?.totalXp ?? 0;
  const rpgProgress: RpgProgressSummary = {
    totalXp,
    totalHabitTicks: totalHabitTicksYear,
    totalTasksDone: completedTasksTotal,
    totalQuestsDone: completedQuestsTotal,
    serverEarnedCoins: computeServerEarnedCoins({
      totalXp,
      totalHabitTicks: totalHabitTicksYear,
      totalTasksDone: completedTasksTotal,
      totalQuestsDone: completedQuestsTotal,
    }),
  };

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

  return (
    <div className="space-y-4">
      <header className="flex items-center gap-2">
        <Link
          href="/pengaturan"
          aria-label="Kembali ke Pengaturan"
          className="min-h-[44px] min-w-[44px] -ml-2 rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors shrink-0"
        >
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
            Lab Eksperimen Lumo
          </h1>
          <p className="text-xs text-ink-muted truncate">
            Kamar, boss ujian, fisika, kartu 3D &amp; kenangan
          </p>
        </div>
      </header>

      <LabHubClient
        initialTab={initialTab}
        jarOrbsSummary={jarOrbsSummary}
        achievementCards={achievementCards}
        memoryForest={memoryForest}
        yearHeatmap={yearHeatmap}
        wrappedMonths={wrappedMonths}
        rpgProgress={rpgProgress}
      />
    </div>
  );
}
