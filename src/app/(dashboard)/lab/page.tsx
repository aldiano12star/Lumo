import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { LabHubClient } from "@/components/lab/LabHubClient";
import { getCachedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWibDateKey, getWibMonthRangeFromKey } from "@/lib/date-wib";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import {
  buildLightJarOrbs,
  computeBestHabitStreak,
  evaluateAchievementCards,
  type LightJarOrbActivity,
} from "@/lib/lab-visuals";
import {
  addDaysToDateKey,
  buildYearHeatmap,
  type HeatmapDayInput,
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
  const yearStartKey = addDaysToDateKey(todayKey, -364);
  const jarStartKey = addDaysToDateKey(todayKey, -29);
  const streakStartKey = addDaysToDateKey(todayKey, -89);
  const currentMonthRange = getWibMonthRangeFromKey(currentMonthKey);

  const [
    profile,
    activeHabitCount,
    yearHabitLogs,
    totalHabitCompletions,
    completedTasksYear,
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
    prisma.habit.count({
      where: { isActive: true },
    }),
    prisma.habitLog.findMany({
      where: {
        dateKey: { gte: yearStartKey },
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
        completedAt: {
          gte: new Date(Date.UTC(Number(yearStartKey.slice(0, 4)), Number(yearStartKey.slice(5, 7)) - 1, Number(yearStartKey.slice(8, 10)), -7, 0, 0)),
        },
      },
      select: {
        completedAt: true,
      },
    }),
    prisma.task.count({
      where: { isCompleted: true },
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

  const jarActivities: LightJarOrbActivity[] = [];
  const streakCompletedDateKeys: string[] = [];
  const fullCounterDaySet = new Set<string>();
  const dailyMap: Record<string, HeatmapDayInput> = {};
  let totalHabitTicksYear = 0;

  for (const log of yearHabitLogs) {
    const target = Math.max(1, log.habit.targetCount ?? 1);
    const isFull =
      log.isCompleted ||
      (log.habit.habitType === "COUNTER" && log.currentCount >= target);
    const steps =
      log.currentCount > 0 ? log.currentCount : log.isCompleted ? 1 : 0;

    if (log.dateKey >= yearStartKey && log.dateKey <= todayKey) {
      totalHabitTicksYear += steps;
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
            Sound Studio, Kamar Lumo, Flashcard, Fisika &amp; Heatmap 365 hari
          </p>
        </div>
      </header>

      <LabHubClient
        initialTab={initialTab}
        jarOrbsSummary={jarOrbsSummary}
        achievementCards={achievementCards}
        yearHeatmap={yearHeatmap}
        rpgProgress={rpgProgress}
      />
    </div>
  );
}
