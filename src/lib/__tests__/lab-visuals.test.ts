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

    const nanSafe = computeCardTilt({
      px: Number.NaN,
      py: Number.POSITIVE_INFINITY,
    });
    expect(nanSafe.rotateX).toBe(0);
    expect(nanSafe.rotateY).toBe(0);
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
        "2027-01-02",
      ])
    ).toBe(3);
  });
});

describe("evaluateAchievementCards (18 tiered + 2 secret = 20)", () => {
  it("returns 20 cards with 2 masked secret cards on zero stats", () => {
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
      ownedRoomItemsCount: 0,
      secretFlags: { alpha: false, beta: false },
    });

    expect(cards.length).toBe(20);
    expect(cards.every((c) => !c.unlocked)).toBe(true);

    const secrets = cards.filter((c) => c.isSecret);
    expect(secrets.length).toBe(2);
    for (const s of secrets) {
      expect(s.title).toBe("Pencapaian Misterius");
      expect(s.subtitle).toBe("???");
      expect(s.progressLabel).toBe("???");
      expect(s.requirementText).toContain("Rahasia");
    }
  });

  it("reveals secret cards and unlocks all 20 tiers cleanly when achieved", () => {
    const cards = evaluateAchievementCards({
      level: 6,
      totalXp: 2500,
      totalHabitCompletions: 280,
      fullCounterHabitDays: 10,
      bestHabitStreak: 35,
      completedQuestsCount: 15,
      completedTasksCount: 40,
      financeTxnCount: 10,
      basisDana: 500_000,
      expenseLimitPct: 80,
      expenseUsedPctOfBasis: 40,
      ownedRoomItemsCount: 5,
      secretFlags: { alpha: true, beta: true },
    });

    expect(cards.length).toBe(20);
    expect(cards.every((c) => c.unlocked)).toBe(true);
    for (const c of cards) {
      expect(c.progressCurrent).toBe(c.progressTarget);
      expect(c.title).not.toBe("Pencapaian Misterius");
    }
  });

  it("evaluates tiered progression accurately in mid-journey", () => {
    const cards = evaluateAchievementCards({
      level: 2,
      totalXp: 150,
      totalHabitCompletions: 20, // unlocks tier 1 & 2, not 3 & 4
      fullCounterHabitDays: 2, // unlocks tier 1, not 2
      bestHabitStreak: 5, // unlocks tier 1, not 2 & 3
      completedQuestsCount: 2, // unlocks tier 1, not 2
      completedTasksCount: 12, // unlocks tier 1 & 2, not 3
      financeTxnCount: 4, // unlocks tier 1, not 2 (needs 5)
      basisDana: 100_000,
      expenseLimitPct: 80,
      expenseUsedPctOfBasis: 50,
      ownedRoomItemsCount: 3, // unlocks room-tier-1
    });

    const isUnlocked = (id: string) =>
      cards.find((c) => c.id === id)?.unlocked ?? false;
    expect(isUnlocked("habit-tier-1")).toBe(true);
    expect(isUnlocked("habit-tier-2")).toBe(true);
    expect(isUnlocked("habit-tier-3")).toBe(false);
    expect(isUnlocked("streak-tier-1")).toBe(true);
    expect(isUnlocked("streak-tier-2")).toBe(false);
    expect(isUnlocked("finance-tier-1")).toBe(true);
    expect(isUnlocked("finance-tier-2")).toBe(false);
    expect(isUnlocked("room-tier-1")).toBe(true);
  });
});
