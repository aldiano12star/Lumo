import { prisma } from "@/lib/prisma";
import { getWibDateKey } from "@/lib/date-wib";
import { getWibCurrentWeekDates } from "@/lib/academic-helpers";
import { calculateHabitMetrics } from "@/lib/habit-metrics";
import { HabitConsistencyHeader } from "@/components/habits/HabitConsistencyHeader";
import {
  HabitListClient,
  type HabitCardItem,
} from "@/components/habits/HabitListClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Habit & Fokus",
};

export default async function HabitPage() {
  const now = new Date();
  const todayWibKey = getWibDateKey(now);
  const monthStartKey = `${todayWibKey.slice(0, 7)}-01`;
  const weekDays = getWibCurrentWeekDates(now);
  const weekStartKey = weekDays[0]?.dateKey ?? monthStartKey;
  const queryStartKey =
    weekStartKey < monthStartKey ? weekStartKey : monthStartKey;

  const [habits, logs, incompleteTasks] = await Promise.all([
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
      orderBy: { dueDate: "asc" },
      take: 20,
      select: { id: true, title: true },
    }),
  ]);

  const metrics = calculateHabitMetrics(habits, logs, todayWibKey, now);

  const todayLogMap = new Map(
    logs
      .filter((l) => l.dateKey === todayWibKey)
      .map((l) => [l.habitId, l])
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
      currentCount: todayLog?.currentCount ?? 0,
      isCompleted: todayLog?.isCompleted ?? false,
      weekPoints: metrics.habitWeekMap[h.id] ?? [],
    };
  });

  return (
    <div className="space-y-4 animate-page-enter">
      <header className="min-w-0">
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
          Kebiasaan &amp; Mode Fokus
        </h1>
        <p className="text-xs text-ink-muted truncate">
          Konsistensi anti-guilt dengan Perisai Streak 2x/minggu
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
        weeklyTrends={metrics.weeklyTrends}
        tasksForFocus={incompleteTasks}
        todayDateKey={todayWibKey}
      />
    </div>
  );
}
