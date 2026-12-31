import { getWibDateKey } from "@/lib/date-wib";
import { getWibCurrentWeekDates } from "@/lib/academic-helpers";

export type HabitDayStatus = "COMPLETED" | "SHIELDED" | "MISSED" | "UPCOMING";

export interface HabitForMetrics {
  id: string;
  createdAt: Date;
  targetCount?: number;
}

export interface HabitLogForMetrics {
  habitId: string;
  dateKey: string;
  isCompleted: boolean;
  currentCount?: number;
  xpAwarded: number;
}

export interface HabitSevenDayPoint {
  dateKey: string;
  shortLabel: string;
  status: HabitDayStatus;
}

export interface WeeklyTrendBar {
  label: string;
  pct: number;
  completedCount: number;
  targetCount: number;
}

export interface HabitMetricsSummary {
  monthlyConsistencyPct: number;
  monthlyTreeProgressPct: number;
  treeCompletedCount: number;
  treeTargetGoalCount: number;
  completedTodayCount: number;
  totalActiveHabits: number;
  xpEarnedToday: number;
  shieldsUsed: number;
  shieldsRemaining: number;
  missedDaysThisWeek: number;
  habitWeekMap: Record<string, HabitSevenDayPoint[]>;
  weeklyTrends: WeeklyTrendBar[];
}

function addDaysToKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

function enumerateDateKeys(startKey: string, endKey: string): string[] {
  if (startKey > endKey) return [];
  const keys: string[] = [];
  let cursor = startKey;
  while (cursor <= endKey) {
    keys.push(cursor);
    cursor = addDaysToKey(cursor, 1);
  }
  return keys;
}

export function calculateHabitMetrics(
  habits: HabitForMetrics[],
  logs: HabitLogForMetrics[],
  todayWibKey: string,
  nowDate: Date = new Date()
): HabitMetricsSummary {
  const habitTargetMap = new Map<string, number>();
  for (const habit of habits) {
    habitTargetMap.set(habit.id, Math.max(1, habit.targetCount ?? 1));
  }

  const completedSet = new Set<string>();
  let xpEarnedToday = 0;

  for (const log of logs) {
    const target = habitTargetMap.get(log.habitId) ?? 1;
    const countReached =
      typeof log.currentCount === "number" &&
      target > 1 &&
      log.currentCount >= target;
    if (log.isCompleted || countReached) {
      completedSet.add(`${log.habitId}::${log.dateKey}`);
    }
    if (log.dateKey === todayWibKey) {
      xpEarnedToday += log.xpAwarded;
    }
  }

  const monthStartKey = `${todayWibKey.slice(0, 7)}-01`;
  const [monthYear, monthNum] = todayWibKey.slice(0, 7).split("-").map(Number);
  const daysInMonth = new Date(Date.UTC(monthYear, monthNum, 0)).getUTCDate();
  const monthEndKey = `${todayWibKey.slice(0, 7)}-${String(daysInMonth).padStart(
    2,
    "0"
  )}`;
  const monthDaysUpToToday = enumerateDateKeys(monthStartKey, todayWibKey);

  let totalTargetDays = 0;
  let treeTargetFullMonth = 0;
  let totalCompletedMonth = 0;
  let completedTodayCount = 0;

  const habitCreatedKeys = new Map<string, string>();
  for (const habit of habits) {
    const createdKey = getWibDateKey(habit.createdAt);
    habitCreatedKeys.set(habit.id, createdKey);

    if (completedSet.has(`${habit.id}::${todayWibKey}`)) {
      completedTodayCount += 1;
    }

    const activeStartKey =
      createdKey > monthStartKey ? createdKey : monthStartKey;
    const activeDays = enumerateDateKeys(activeStartKey, todayWibKey);
    totalTargetDays += activeDays.length;

    const fullMonthActiveDays = enumerateDateKeys(activeStartKey, monthEndKey);
    treeTargetFullMonth += fullMonthActiveDays.length;

    for (const dayKey of activeDays) {
      if (completedSet.has(`${habit.id}::${dayKey}`)) {
        totalCompletedMonth += 1;
      }
    }
  }

  const monthlyConsistencyPct =
    totalTargetDays > 0
      ? Math.min(100, Math.round((totalCompletedMonth / totalTargetDays) * 100))
      : 0;

  const treeThreshold = treeTargetFullMonth * 0.8;
  const monthlyTreeProgressPct =
    treeTargetFullMonth > 0
      ? Math.min(100, Math.round((totalCompletedMonth / treeThreshold) * 100))
      : 0;
  const treeTargetGoalCount =
    treeTargetFullMonth > 0 ? Math.ceil(treeThreshold) : 0;

  // Weekly Streak Shield (max 2 per week across missed days before today)
  const weekDays = getWibCurrentWeekDates(nowDate);
  const shieldedDaySet = new Set<string>();
  let missedDaysThisWeek = 0;

  for (const day of weekDays) {
    if (day.dateKey >= todayWibKey) continue;

    const existingHabitsOnDay = habits.filter(
      (h) => (habitCreatedKeys.get(h.id) ?? monthStartKey) <= day.dateKey
    );
    if (existingHabitsOnDay.length === 0) continue;

    const allCompletedOnDay = existingHabitsOnDay.every((h) =>
      completedSet.has(`${h.id}::${day.dateKey}`)
    );

    if (!allCompletedOnDay) {
      missedDaysThisWeek += 1;
      if (shieldedDaySet.size < 2) {
        shieldedDaySet.add(day.dateKey);
      }
    }
  }

  const shieldsUsed = Math.min(2, missedDaysThisWeek);
  const shieldsRemaining = 2 - shieldsUsed;

  // Per-habit 7-day status map
  const habitWeekMap: Record<string, HabitSevenDayPoint[]> = {};
  for (const habit of habits) {
    const createdKey = habitCreatedKeys.get(habit.id) ?? monthStartKey;
    habitWeekMap[habit.id] = weekDays.map((day) => {
      const isCompleted = completedSet.has(`${habit.id}::${day.dateKey}`);
      let status: HabitDayStatus;
      if (isCompleted) {
        status = "COMPLETED";
      } else if (day.dateKey >= todayWibKey || day.dateKey < createdKey) {
        status = "UPCOMING";
      } else if (shieldedDaySet.has(day.dateKey)) {
        status = "SHIELDED";
      } else {
        status = "MISSED";
      }

      return {
        dateKey: day.dateKey,
        shortLabel: day.shortLabel,
        status,
      };
    });
  }

  // Monthly weekly trends (Minggu 1..4/5)
  const weekBuckets = new Map<
    number,
    { completedCount: number; targetCount: number }
  >();

  for (const dayKey of monthDaysUpToToday) {
    const dayOfMonth = Number(dayKey.slice(8, 10));
    const weekIdx = Math.min(4, Math.ceil(dayOfMonth / 7)); // 1..4 (days 22-31 grouped into Minggu 4)
    const bucket = weekBuckets.get(weekIdx) ?? {
      completedCount: 0,
      targetCount: 0,
    };

    for (const habit of habits) {
      const createdKey = habitCreatedKeys.get(habit.id) ?? monthStartKey;
      if (createdKey <= dayKey) {
        bucket.targetCount += 1;
        if (completedSet.has(`${habit.id}::${dayKey}`)) {
          bucket.completedCount += 1;
        }
      }
    }

    weekBuckets.set(weekIdx, bucket);
  }

  const weeklyTrends: WeeklyTrendBar[] = [1, 2, 3, 4]
    .filter((w) => weekBuckets.has(w))
    .map((w) => {
      const bucket = weekBuckets.get(w)!;
      const pct =
        bucket.targetCount > 0
          ? Math.min(
              100,
              Math.round((bucket.completedCount / bucket.targetCount) * 100)
            )
          : 0;
      return {
        label: `Minggu ${w}`,
        pct,
        completedCount: bucket.completedCount,
        targetCount: bucket.targetCount,
      };
    });

  return {
    monthlyConsistencyPct,
    monthlyTreeProgressPct,
    treeCompletedCount: totalCompletedMonth,
    treeTargetGoalCount,
    completedTodayCount,
    totalActiveHabits: habits.length,
    xpEarnedToday,
    shieldsUsed,
    shieldsRemaining,
    missedDaysThisWeek,
    habitWeekMap,
    weeklyTrends,
  };
}
