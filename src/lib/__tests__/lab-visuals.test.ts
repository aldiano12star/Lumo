import { describe, expect, it } from "vitest";
import {
  buildLightJarOrbs,
  computeBestHabitStreak,
  computeCardTilt,
  evaluateAchievementCards,
  LIGHT_JAR_MAX_ORBS,
  type LightJarOrbActivity,
} from "@/lib/lab-visuals";

describe("buildLightJarOrbs", () => {
  it("handles empty activity list safely", () => {
    const res = buildLightJarOrbs([]);
    expect(res.orbs).toEqual([]);
    expect(res.totalCompletions).toBe(0);
    expect(res.overflowCount).toBe(0);
    expect(res.todayCount).toBe(0);
    expect(res.categoryCounts).toEqual([]);
  });

  it("caps orbs at 48 and prioritizes today's completions", () => {
    const activities: LightJarOrbActivity[] = [];
    for (let i = 0; i < 55; i++) {
      activities.push({
        id: `old-${i}`,
        habitTitle: "Membaca buku",
        habitType: "BOOLEAN",
        dateKey: "2026-12-10",
        isToday: false,
      });
    }
    activities.push(
      {
        id: "today-1",
        habitTitle: "Salat 5 Waktu",
        habitType: "COUNTER",
        dateKey: "2027-01-02",
        isToday: true,
      },
      {
        id: "today-2",
        habitTitle: "Olahraga ringan",
        habitType: "BOOLEAN",
        dateKey: "2027-01-02",
        isToday: true,
      }
    );

    const res = buildLightJarOrbs(activities);
    expect(res.orbs.length).toBe(LIGHT_JAR_MAX_ORBS);
    expect(res.totalCompletions).toBe(57);
    expect(res.overflowCount).toBe(9);
    expect(res.todayCount).toBe(2);
    expect(res.orbs[0].isToday).toBe(true);
    expect(res.orbs[1].isToday).toBe(true);
    expect(res.orbs.slice(0, 2).map((o) => o.id).sort()).toEqual([
      "today-1",
      "today-2",
    ]);
  });
});

describe("computeCardTilt", () => {
  it("returns neutral zero tilt at center (0.5, 0.5)", () => {
    const tilt = computeCardTilt({ px: 0.5, py: 0.5 });
    expect(tilt.rotateX).toBe(0);
    expect(tilt.rotateY).toBe(0);
    expect(tilt.glareX).toBe(50);
    expect(tilt.glareY).toBe(50);
  });

  it("clamps rotation angles safely and survives NaN/Infinity", () => {
    const extreme = computeCardTilt({ px: 99, py: -99, maxDeg: 14 });
    expect(Math.abs(extreme.rotateX)).toBeLessThanOrEqual(14);
    expect(Math.abs(extreme.rotateY)).toBeLessThanOrEqual(14);
    expect(extreme.glareX).toBe(100);
    expect(extreme.glareY).toBe(0);

    const nanSafe = computeCardTilt({
      px: Number.NaN,
      py: Number.POSITIVE_INFINITY,
    });
    expect(nanSafe.rotateX).toBe(0);
    expect(nanSafe.rotateY).toBe(0);
    expect(nanSafe.glareX).toBe(50);
    expect(nanSafe.glareY).toBe(50);

    const gyro = computeCardTilt({ beta: 100, gamma: -100, maxDeg: 14 });
    expect(Math.abs(gyro.rotateX)).toBeLessThanOrEqual(14);
    expect(Math.abs(gyro.rotateY)).toBeLessThanOrEqual(14);
  });
});

describe("computeBestHabitStreak", () => {
  it("computes longest consecutive day streak cleanly", () => {
    expect(computeBestHabitStreak([])).toBe(0);
    expect(
      computeBestHabitStreak([
        "2026-12-28",
        "2026-12-29",
        "2026-12-30",
        "2027-01-01",
        "2027-01-02",
        "2027-01-02", // duplicate same day ignored
      ])
    ).toBe(3);
  });
});

describe("evaluateAchievementCards", () => {
  it("unlocks only lab-explorer on brand-new zero stats and clamps progress", () => {
    const cards = evaluateAchievementCards({
      level: 1,
      totalXp: 0,
      totalHabitCompletions: 0,
      fullCounterHabitDays: 0,
      bestHabitStreak: 0,
      completedQuestsCount: 0,
      completedTasksCount: 0,
      financeTxnCount: 0,
      basisDana: 0,
      expenseLimitPct: 80,
      expenseUsedPctOfBasis: 0,
    });

    expect(cards.length).toBe(8);
    const explorer = cards.find((c) => c.id === "lab-explorer");
    expect(explorer?.unlocked).toBe(true);

    const unlockedIds = cards.filter((c) => c.unlocked).map((c) => c.id);
    expect(unlockedIds).toEqual(["lab-explorer"]);
    for (const c of cards) {
      expect(c.progressCurrent).toBeLessThanOrEqual(c.progressTarget);
      expect(c.progressCurrent).toBeGreaterThanOrEqual(0);
    }
  });

  it("unlocks earned cards accurately and keeps progress capped at target", () => {
    const cards = evaluateAchievementCards({
      level: 5,
      totalXp: 1200,
      totalHabitCompletions: 30,
      fullCounterHabitDays: 4,
      bestHabitStreak: 12,
      completedQuestsCount: 3,
      completedTasksCount: 18,
      financeTxnCount: 10,
      basisDana: 500_000,
      expenseLimitPct: 80,
      expenseUsedPctOfBasis: 42,
    });

    expect(cards.every((c) => c.unlocked)).toBe(true);
    for (const c of cards) {
      expect(c.progressCurrent).toBe(c.progressTarget);
    }
  });
});
