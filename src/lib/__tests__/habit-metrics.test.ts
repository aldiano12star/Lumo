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
});
