import { prisma } from "@/lib/prisma";
import { formatIndonesianMonthLabel, getWibDateKey } from "@/lib/date-wib";
import { getWibCurrentWeekDates } from "@/lib/academic-helpers";
import { calculateHabitMetrics } from "@/lib/habit-metrics";
import { generateDailyQuest } from "@/lib/daily-quest";
import { getMemoriesSummary } from "@/server/queries/memories-summary";
import type { DailyQuestStatusValue } from "@/components/habits/DailyQuestCard";
import { HabitConsistencyHeader } from "@/components/habits/HabitConsistencyHeader";
import {
  HabitListClient,
  type HabitCardItem,
} from "@/components/habits/HabitListClient";
import type { HeatmapDayItem } from "@/components/habits/HabitGrowthGarden";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Habit & Fokus",
};

function buildMonthlyHeatmapDays(
  habits: Array<{ id: string; createdAt: Date }>,
  logs: Array<{ habitId: string; dateKey: string; isCompleted: boolean }>,
  todayWibKey: string,
  shieldedKeys: Set<string>
): HeatmapDayItem[] {
  const [yearStr, monthStr] = todayWibKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr); // 1..12
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const completedSet = new Set<string>();
  for (const log of logs) {
    if (log.isCompleted) {
      completedSet.add(`${log.habitId}::${log.dateKey}`);
    }
  }

  const habitCreatedKeys = habits.map((h) => ({
    id: h.id,
    createdKey: getWibDateKey(h.createdAt),
  }));

  const days: HeatmapDayItem[] = [];
  for (let day = 1; day <= daysInMonth; day++) {
    const dateKey = `${yearStr}-${monthStr}-${String(day).padStart(2, "0")}`;
    const noonUtc = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const utcDay = noonUtc.getUTCDay(); // 0=Sun..6=Sat
    const weekdayIndex = utcDay === 0 ? 6 : utcDay - 1; // 0=Sen..6=Min

    const label = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(noonUtc);

    const activeOnDay = habitCreatedKeys.filter(
      (h) => h.createdKey <= dateKey
    );
    const completedCount = activeOnDay.filter((h) =>
      completedSet.has(`${h.id}::${dateKey}`)
    ).length;

    days.push({
      dateKey,
      dayNumber: day,
      weekdayIndex,
      label,
      completedCount,
      totalCount: activeOnDay.length,
      isFuture: dateKey > todayWibKey,
      isToday: dateKey === todayWibKey,
      isShielded: shieldedKeys.has(dateKey),
    });
  }

  return days;
}

export default async function HabitPage() {
  const now = new Date();
  const todayWibKey = getWibDateKey(now);
  const monthKey = todayWibKey.slice(0, 7);
  const monthStartKey = `${monthKey}-01`;
  const monthLabel = formatIndonesianMonthLabel(monthKey);
  const weekDays = getWibCurrentWeekDates(now);
  const weekStartKey = weekDays[0]?.dateKey ?? monthStartKey;
  const queryStartKey =
    weekStartKey < monthStartKey ? weekStartKey : monthStartKey;

  const [habits, logs, incompleteTasks, questLog, memoriesSummary] =
    await Promise.all([
    prisma.habit.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.habitLog.findMany({
      where: {
        dateKey: {
          gte: queryStartKey,
        },
      },
      select: {
        habitId: true,
        dateKey: true,
        currentCount: true,
        isCompleted: true,
        xpAwarded: true,
      },
    }),
    prisma.task.findMany({
      where: { isCompleted: false },
      orderBy: [{ isPinned: "desc" }, { dueDate: "asc" }],
      take: 20,
      select: { id: true, title: true, dueDate: true, isPinned: true },
    }),
    prisma.dailyQuestLog.findUnique({
      where: {
        userId_dateKey: {
          userId: "fauzan-primary",
          dateKey: todayWibKey,
        },
      },
      select: {
        status: true,
        bonusXp: true,
      },
    }),
    getMemoriesSummary(now, { includeFinance: false }),
  ]);

  const dailyQuest = generateDailyQuest({
    dateKey: todayWibKey,
    habits: habits.map((h) => ({
      id: h.id,
      title: h.title,
      allowQuestModifier: h.allowQuestModifier,
      isActive: h.isActive,
    })),
    activeTasks: incompleteTasks,
  });

  const dailyQuestStatus: DailyQuestStatusValue =
    questLog?.status === "COMPLETED" || questLog?.status === "DISMISSED"
      ? questLog.status
      : "ACTIVE";

  const metrics = calculateHabitMetrics(habits, logs, todayWibKey, now);

  const shieldedKeys = new Set<string>();
  for (const points of Object.values(metrics.habitWeekMap)) {
    for (const pt of points) {
      if (pt.status === "SHIELDED") shieldedKeys.add(pt.dateKey);
    }
  }

  const heatmapDays = buildMonthlyHeatmapDays(
    habits,
    logs,
    todayWibKey,
    shieldedKeys
  );

  const todayLogMap = new Map(
    logs.filter((l) => l.dateKey === todayWibKey).map((l) => [l.habitId, l])
  );

  const habitItems: HabitCardItem[] = habits.map((h) => {
    const todayLog = todayLogMap.get(h.id);
    return {
      id: h.id,
      title: h.title,
      description: h.description,
      habitType: h.habitType,
      targetCount: h.targetCount,
      unitLabel: h.unitLabel,
      timeOfDay: h.timeOfDay,
      allowQuestModifier: h.allowQuestModifier,
      currentCount: todayLog?.currentCount ?? 0,
      isCompleted: todayLog?.isCompleted ?? false,
      weekPoints: metrics.habitWeekMap[h.id] ?? [],
    };
  });

  return (
    <div className="space-y-4">
      <header className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
          Kebiasaan &amp; Mode Fokus
        </h1>
        <p className="text-xs text-ink-muted">
          Rutinitas ringan dengan Perisai Streak
        </p>
      </header>

      <HabitConsistencyHeader
        monthlyConsistencyPct={metrics.monthlyConsistencyPct}
        completedTodayCount={metrics.completedTodayCount}
        totalActiveHabits={metrics.totalActiveHabits}
        xpEarnedToday={metrics.xpEarnedToday}
        shieldsRemaining={metrics.shieldsRemaining}
        shieldsUsed={metrics.shieldsUsed}
      />

      <HabitListClient
        habits={habitItems}
        monthlyConsistencyPct={metrics.monthlyConsistencyPct}
        treeProgressPct={metrics.monthlyTreeProgressPct}
        treeCompletedCount={metrics.treeCompletedCount}
        treeTargetGoalCount={metrics.treeTargetGoalCount}
        monthLabel={monthLabel}
        heatmapDays={heatmapDays}
        memoryForest={memoriesSummary.memoryForest}
        tasksForFocus={incompleteTasks.map(({ id, title }) => ({ id, title }))}
        todayDateKey={todayWibKey}
        dailyQuest={dailyQuest}
        dailyQuestStatus={dailyQuestStatus}
        dailyQuestBonusXp={questLog?.bonusXp}
      />
    </div>
  );
}
