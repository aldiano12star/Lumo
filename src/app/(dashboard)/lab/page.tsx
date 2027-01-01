import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { redirect } from "next/navigation";
import { LabHubClient } from "@/components/lab/LabHubClient";
import { getCachedSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getWibDateKey, getWibMonthRange } from "@/lib/date-wib";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import {
  buildLightJarOrbs,
  computeBestHabitStreak,
  evaluateAchievementCards,
  type LightJarOrbActivity,
} from "@/lib/lab-visuals";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Lab Eksperimen",
};

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

export default async function LabPage() {
  const session = await getCachedSession();
  if (!session?.user?.email) {
    redirect("/login");
  }

  const now = new Date();
  const todayKey = getWibDateKey(now);
  const jarStartKey = shiftDateKey(todayKey, -29); // Last 30 days
  const streakStartKey = shiftDateKey(todayKey, -89); // Last 90 days
  const { start: monthStart, end: monthEnd } = getWibMonthRange(now);

  const [
    profile,
    recentHabitLogs,
    totalHabitCompletions,
    completedTasksCount,
    completedQuestsCount,
    wallets,
    monthlyTxns,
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
      where: {
        dateKey: { gte: streakStartKey },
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
          gte: monthStart,
          lt: monthEnd,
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

  // Build Light Jar orbs from completed logs within last 30 days
  const jarActivities: LightJarOrbActivity[] = [];
  const completedDateKeys: string[] = [];
  const fullCounterDaySet = new Set<string>();

  for (const log of recentHabitLogs) {
    const target = Math.max(1, log.habit.targetCount ?? 1);
    const isFull =
      log.isCompleted || (log.habit.habitType === "COUNTER" && log.currentCount >= target);

    if (isFull) {
      completedDateKeys.push(log.dateKey);
      if (log.habit.habitType === "COUNTER" && target > 1) {
        fullCounterDaySet.add(log.dateKey);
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

  const jarOrbsSummary = buildLightJarOrbs(jarActivities);
  const bestHabitStreak = computeBestHabitStreak(completedDateKeys);

  const financeMetrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns,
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
    completedQuestsCount,
    completedTasksCount,
    financeTxnCount,
    basisDana: financeMetrics.basisDana,
    expenseLimitPct: financeMetrics.expenseLimitPct,
    expenseUsedPctOfBasis: financeMetrics.expenseUsedPctOfBasis,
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
            Fisika, kartu 3D, maskot interaktif, suara &amp; integrasi
          </p>
        </div>
      </header>

      <LabHubClient
        jarOrbsSummary={jarOrbsSummary}
        achievementCards={achievementCards}
      />
    </div>
  );
}
