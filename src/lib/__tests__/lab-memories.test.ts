import { describe, expect, it } from "vitest";
import {
  buildMemoryForest,
  buildMonthlyWrapped,
  buildYearHeatmap,
  isTreeSpecies,
  mapGrowthScoreToStage,
} from "@/lib/lab-memories";

describe("buildYearHeatmap", () => {
  it("covers exact 365 days ending today WIB with empty-safe output", () => {
    const res = buildYearHeatmap("2027-01-02", {});
    const inRangeCells = res.weeks
      .flat()
      .filter((c) => !c.isOutOfRange && !c.isFuture);

    expect(inRangeCells.length).toBe(365);
    expect(inRangeCells[0].dateKey).toBe("2026-01-03");
    expect(inRangeCells[inRangeCells.length - 1].dateKey).toBe("2027-01-02");
    expect(inRangeCells[inRangeCells.length - 1].isToday).toBe(true);
    expect(res.totalActivities).toBe(0);
    expect(res.activeDays).toBe(0);
    expect(res.longestStreak365).toBe(0);
    expect(res.currentStreak).toBe(0);
    expect(res.busiestMonthLabel).toBe("-");
  });

  it("computes intensity levels 0..4, streaks across Dec->Jan, and busiest month", () => {
    const res = buildYearHeatmap("2027-01-02", {
      "2026-12-30": { habitSteps: 1, tasksCompleted: 0 }, // total 1 -> lvl 1
      "2026-12-31": { habitSteps: 2, tasksCompleted: 1 }, // total 3 -> lvl 2
      "2027-01-01": { habitSteps: 4, tasksCompleted: 2 }, // total 6 -> lvl 3
      "2027-01-02": { habitSteps: 5, tasksCompleted: 0, isPerfectDay: true }, // perfect -> lvl 4
    });

    const cellByKey = new Map(res.weeks.flat().map((c) => [c.dateKey, c]));
    expect(cellByKey.get("2026-12-29")?.level).toBe(0);
    expect(cellByKey.get("2026-12-30")?.level).toBe(1);
    expect(cellByKey.get("2026-12-31")?.level).toBe(2);
    expect(cellByKey.get("2027-01-01")?.level).toBe(3);
    expect(cellByKey.get("2027-01-02")?.level).toBe(4);
    expect(res.activeDays).toBe(4);
    expect(res.totalActivities).toBe(15);
    expect(res.longestStreak365).toBe(4);
    expect(res.currentStreak).toBe(4);
    expect(res.busiestMonthLabel).toBe("Jan 2027");
  });
});

describe("buildMemoryForest", () => {
  it("generates 12 unique consecutive months crossing year boundary cleanly", () => {
    const forest = buildMemoryForest("2027-01-02", {
      "2027-01": {
        activeDays: 2,
        totalCompletions: 4,
        tasksDone: 1,
        perfectDays: 0,
      },
      "2026-12": {
        activeDays: 24,
        totalCompletions: 35,
        tasksDone: 8,
        perfectDays: 6,
      },
    });

    expect(forest.length).toBe(12);
    const keys = new Set(forest.map((m) => m.monthKey));
    expect(keys.size).toBe(12);
    expect(forest[0].monthKey).toBe("2027-01");
    expect(forest[1].monthKey).toBe("2026-12");
    expect(forest[11].monthKey).toBe("2026-02");

    expect(forest[1].stage).toBe(5);
    expect(forest[1].stageLabel).toBe("Mekar Penuh");
    expect(forest[2].stage).toBe(0);
    expect(forest[2].stageLabel).toBe("Lahan Kosong");
    expect(isTreeSpecies(forest[0].defaultSpecies)).toBe(true);
    expect(isTreeSpecies("kaktus")).toBe(false);
  });

  it("maps growth score thresholds to stages 0..5", () => {
    expect(mapGrowthScoreToStage(0, false)).toBe(0);
    expect(mapGrowthScoreToStage(10, true)).toBe(1);
    expect(mapGrowthScoreToStage(25, true)).toBe(2);
    expect(mapGrowthScoreToStage(45, true)).toBe(3);
    expect(mapGrowthScoreToStage(65, true)).toBe(4);
    expect(mapGrowthScoreToStage(88, true)).toBe(5);
  });
});

describe("buildMonthlyWrapped", () => {
  it("handles zero finance basis safely without NaN/Infinity", () => {
    const forest = buildMemoryForest("2027-01-02", {});
    const wrapped = buildMonthlyWrapped({
      month: forest[0],
      input: { incomeMonth: 0, expenseMonth: 0 },
      expenseLimitPct: 80,
      savingsTargetPct: 20,
      basisDana: 0,
      level: 1,
      totalXp: 0,
    });

    expect(wrapped.expenseRatioPct).toBeNull();
    expect(Number.isNaN(wrapped.level)).toBe(false);
    expect(wrapped.personaTitle).toBe("Perintis Awal Bulan");
    expect(wrapped.savingsStatusLabel).toBe("Belum tercatat");
  });

  it("computes accurate persona and metrics for an active month", () => {
    const forest = buildMemoryForest("2027-01-02", {
      "2026-12": {
        activeDays: 20,
        totalCompletions: 28,
        totalHabitSteps: 85,
        perfectDays: 5,
        tasksDone: 9,
        questsDone: 4,
      },
    });
    const dec = forest[1];
    const wrapped = buildMonthlyWrapped({
      month: dec,
      input: {
        topHabitName: "Salat 5 Waktu",
        bestStreakInMonth: 9,
        incomeMonth: 500_000,
        expenseMonth: 250_000,
      },
      expenseLimitPct: 80,
      savingsTargetPct: 20,
      basisDana: 500_000,
      level: 3,
      totalXp: 460,
    });

    expect(wrapped.personaTitle).toBe("Penjaga Cahaya Konsisten");
    expect(wrapped.expenseRatioPct).toBe(50);
    expect(wrapped.savingsStatusLabel).toBe("Sangat Hemat");
    expect(wrapped.topHabitName).toBe("Salat 5 Waktu");
    expect(wrapped.bestStreakInMonth).toBe(9);
  });
});
