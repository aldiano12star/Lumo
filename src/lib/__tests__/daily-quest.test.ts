import { describe, expect, it } from "vitest";
import { generateDailyQuest } from "@/lib/daily-quest";

describe("generateDailyQuest", () => {
  const mixedHabits = [
    { id: "h-sacred-1", title: "Salat 5 Waktu", allowQuestModifier: false },
    {
      id: "h-sacred-2",
      title: "Kurangi Kebiasaan Buruk",
      allowQuestModifier: false,
    },
    { id: "h-flex-1", title: "Olahraga ringan", allowQuestModifier: true },
    { id: "h-flex-2", title: "Baca buku", allowQuestModifier: true },
  ];

  const sampleTasks = [
    {
      id: "t1",
      title: "PR Matematika Hal 45",
      dueDate: new Date("2027-01-02T07:00:00+07:00"),
      isPinned: false,
      isCompleted: false,
    },
    {
      id: "t2",
      title: "Laporan Praktikum Fisika",
      dueDate: new Date("2027-01-05T07:00:00+07:00"),
      isPinned: true,
      isCompleted: false,
    },
  ];

  it("is deterministic for the same dateKey", () => {
    const q1 = generateDailyQuest({
      dateKey: "2027-01-01",
      habits: mixedHabits,
      activeTasks: sampleTasks,
    });
    const q2 = generateDailyQuest({
      dateKey: "2027-01-01",
      habits: mixedHabits,
      activeTasks: sampleTasks,
    });
    expect(q1).toEqual(q2);
  });

  it("never picks allowQuestModifier: false habits for HABIT_BOOST or RELAX_PASS across 120 dates", () => {
    const seenTypes = new Set<string>();

    for (let dayOffset = 0; dayOffset < 120; dayOffset++) {
      const d = new Date(Date.UTC(2027, 0, 1 + dayOffset, 12, 0, 0));
      const dateKey = d.toISOString().slice(0, 10);
      const quest = generateDailyQuest({
        dateKey,
        habits: mixedHabits,
        activeTasks: sampleTasks,
      });

      seenTypes.add(quest.questType);

      expect(quest.title.length).toBeGreaterThan(0);
      expect(quest.description.length).toBeGreaterThan(0);

      if (quest.questType === "HABIT_BOOST") {
        expect(quest.targetHabitId).not.toBe("h-sacred-1");
        expect(quest.targetHabitId).not.toBe("h-sacred-2");
        expect(["h-flex-1", "h-flex-2"]).toContain(quest.targetHabitId);
        expect(quest.bonusXp).toBe(20);
      }

      if (quest.questType === "RELAX_PASS") {
        expect(quest.bonusXp).toBe(10);
        const eligibleIds = quest.eligibleHabits.map((h) => h.id);
        expect(eligibleIds).not.toContain("h-sacred-1");
        expect(eligibleIds).not.toContain("h-sacred-2");
      }

      if (quest.questType === "TASK_FOCUS") {
        expect(quest.targetTaskId).toBe("t1");
        expect(quest.bonusXp).toBe(25);
      }

      if (quest.questType === "NORMAL") {
        expect(quest.bonusXp).toBe(0);
      }

      if (quest.questType === "BONUS_DOUBLE_XP") {
        expect(quest.bonusXp).toBe(25);
      }
    }

    // All primary quest buckets should appear across 120 dates
    expect(seenTypes.has("HABIT_BOOST")).toBe(true);
    expect(seenTypes.has("TASK_FOCUS")).toBe(true);
    expect(seenTypes.has("NORMAL")).toBe(true);
  });

  it("falls back safely when no eligible habits or tasks exist", () => {
    const onlySacred = [
      { id: "h-sacred-1", title: "Salat 5 Waktu", allowQuestModifier: false },
    ];
    for (let dayOffset = 0; dayOffset < 60; dayOffset++) {
      const d = new Date(Date.UTC(2027, 2, 1 + dayOffset, 12, 0, 0));
      const dateKey = d.toISOString().slice(0, 10);
      const quest = generateDailyQuest({
        dateKey,
        habits: onlySacred,
        activeTasks: [],
      });
      expect(["NORMAL", "BONUS_DOUBLE_XP"]).toContain(quest.questType);
      expect(quest.targetHabitId).toBeNull();
      expect(quest.targetTaskId).toBeNull();
      expect(quest.eligibleHabits).toHaveLength(0);
    }
  });
});
