import { describe, expect, it } from "vitest";
import { calculateHabitMetrics } from "@/lib/habit-metrics";

describe("calculateHabitMetrics", () => {
  it("calculates monthly consistency starting from habit creation date", () => {
    // Today: Wed 2026-12-16
    const nowDate = new Date("2026-12-16T05:00:00Z");
    const todayWibKey = "2026-12-16";

    // Habit created on 2026-12-14 -> active for 3 days (14, 15, 16)
    const habits = [
      { id: "h1", createdAt: new Date("2026-12-14T02:00:00Z") },
    ];
    const logs = [
      { habitId: "h1", dateKey: "2026-12-14", isCompleted: true, xpAwarded: 10 },
      { habitId: "h1", dateKey: "2026-12-16", isCompleted: true, xpAwarded: 10 },
    ];

    const summary = calculateHabitMetrics(habits, logs, todayWibKey, nowDate);
    // 2 completed out of 3 active days = 67%
    expect(summary.monthlyConsistencyPct).toBe(67);
    expect(summary.completedTodayCount).toBe(1);
    expect(summary.xpEarnedToday).toBe(10);
    // Missed 2026-12-15 -> absorbed by 1 Streak Shield (1 left)
    expect(summary.missedDaysThisWeek).toBe(1);
    expect(summary.shieldsUsed).toBe(1);
    expect(summary.shieldsRemaining).toBe(1);

    const tuesdayPoint = summary.habitWeekMap["h1"].find(
      (p) => p.dateKey === "2026-12-15"
    );
    expect(tuesdayPoint?.status).toBe("SHIELDED");
  });

  it("caps streak shields at 2 per week", () => {
    // Today: Thu 2026-12-17
    const nowDate = new Date("2026-12-17T05:00:00Z");
    const todayWibKey = "2026-12-17";
    const habits = [
      { id: "h1", createdAt: new Date("2026-12-01T02:00:00Z") },
    ];

    // Missed Mon, Tue, Wed (3 days)
    const summary = calculateHabitMetrics(habits, [], todayWibKey, nowDate);
    expect(summary.missedDaysThisWeek).toBe(3);
    expect(summary.shieldsUsed).toBe(2);
    expect(summary.shieldsRemaining).toBe(0);

    const wedPoint = summary.habitWeekMap["h1"].find(
      (p) => p.dateKey === "2026-12-16"
    );
    expect(wedPoint?.status).toBe("MISSED");
  });

  it("computes monthlyTreeProgressPct with 0 habits returning 0", () => {
    const nowDate = new Date("2026-12-16T05:00:00Z");
    const summary = calculateHabitMetrics([], [], "2026-12-16", nowDate);
    expect(summary.monthlyConsistencyPct).toBe(0);
    expect(summary.monthlyTreeProgressPct).toBe(0);
    expect(summary.treeCompletedCount).toBe(0);
    expect(summary.treeTargetGoalCount).toBe(0);
  });

  it("computes gradual full-month tree growth on day 1 vs 80% goal clamp", () => {
    const habits = [
      { id: "h1", createdAt: new Date("2026-12-01T01:00:00Z") },
    ];

    // Day 1 of 31-day month: 1 completed -> consistency 100%, tree 1 / (31*0.8=24.8) = 4%
    const day1 = calculateHabitMetrics(
      habits,
      [{ habitId: "h1", dateKey: "2026-12-01", isCompleted: true, xpAwarded: 10 }],
      "2026-12-01",
      new Date("2026-12-01T05:00:00Z")
    );
    expect(day1.monthlyConsistencyPct).toBe(100);
    expect(day1.monthlyTreeProgressPct).toBe(4);
    expect(day1.treeCompletedCount).toBe(1);
    expect(day1.treeTargetGoalCount).toBe(25);

    // 25 completed out of 31 (>= 80% threshold 24.8) -> 100%
    const logs25 = Array.from({ length: 25 }, (_, i) => ({
      habitId: "h1",
      dateKey: `2026-12-${String(i + 1).padStart(2, "0")}`,
      isCompleted: true,
      xpAwarded: 10,
    }));
    const day25 = calculateHabitMetrics(
      habits,
      logs25,
      "2026-12-25",
      new Date("2026-12-25T05:00:00Z")
    );
    expect(day25.monthlyTreeProgressPct).toBe(100);

    // 30 completed out of 31 (> 80%) -> still clamped at 100%
    const logs30 = Array.from({ length: 30 }, (_, i) => ({
      habitId: "h1",
      dateKey: `2026-12-${String(i + 1).padStart(2, "0")}`,
      isCompleted: true,
      xpAwarded: 10,
    }));
    const day30 = calculateHabitMetrics(
      habits,
      logs30,
      "2026-12-30",
      new Date("2026-12-30T05:00:00Z")
    );
    expect(day30.monthlyTreeProgressPct).toBe(100);
  });

  it("handles counter habits (0/5, 3/5, 5/5) and legacy completed logs with count 0", () => {
    const nowDate = new Date("2026-12-03T05:00:00Z");
    const habits = [
      { id: "counter-h", createdAt: new Date("2026-12-01T01:00:00Z"), targetCount: 5 },
      { id: "legacy-h", createdAt: new Date("2026-12-01T01:00:00Z"), targetCount: 1 },
    ];
    const logs = [
      // 0/5 on Dec 1 -> incomplete
      { habitId: "counter-h", dateKey: "2026-12-01", isCompleted: false, currentCount: 0, xpAwarded: 0 },
      // 3/5 on Dec 2 -> partial, incomplete
      { habitId: "counter-h", dateKey: "2026-12-02", isCompleted: false, currentCount: 3, xpAwarded: 0 },
      // 5/5 on Dec 3 -> completed even if flag was false
      { habitId: "counter-h", dateKey: "2026-12-03", isCompleted: false, currentCount: 5, xpAwarded: 10 },
      // Legacy boolean log: isCompleted true with currentCount 0 -> still counted complete
      { habitId: "legacy-h", dateKey: "2026-12-01", isCompleted: true, currentCount: 0, xpAwarded: 10 },
    ];

    const summary = calculateHabitMetrics(habits, logs, "2026-12-03", nowDate);
    // 2 completed out of 6 active habit-days (3 days x 2 habits) = 33%
    expect(summary.monthlyConsistencyPct).toBe(33);
    expect(summary.completedTodayCount).toBe(1);
    expect(Number.isNaN(summary.monthlyTreeProgressPct)).toBe(false);
  });
});
