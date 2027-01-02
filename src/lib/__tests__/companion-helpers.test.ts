import { describe, expect, it } from "vitest";
import {
  computeGradesSummary,
  computeSubjectSemesterBreakdown,
  computeTomorrowDueDate,
  computeWeeklyHighlights,
  detectGradeSemester,
  pickCountdownTask,
} from "@/lib/companion-helpers";
import { getWibDateKey } from "@/lib/date-wib";

describe("computeTomorrowDueDate", () => {
  it("defaults null dueDate to tomorrow 07:00 WIB", () => {
    // 2026-12-25 10:00 WIB = 2026-12-25 03:00 UTC
    const now = new Date("2026-12-25T03:00:00Z");
    const result = computeTomorrowDueDate(null, now);
    expect(getWibDateKey(result)).toBe("2026-12-26");
    expect(result.toISOString()).toBe("2026-12-26T00:00:00.000Z"); // 07:00 WIB
  });

  it("shifts overdue or today task to tomorrow keeping HH:mm WIB", () => {
    const now = new Date("2026-12-25T03:00:00Z"); // 2026-12-25 10:00 WIB
    const overdue = new Date("2026-12-22T06:30:00Z"); // 2026-12-22 13:30 WIB
    const result = computeTomorrowDueDate(overdue, now);
    expect(getWibDateKey(result)).toBe("2026-12-26");
    expect(result.toISOString()).toBe("2026-12-26T06:30:00.000Z"); // 13:30 WIB
  });

  it("shifts future task by +1 day keeping HH:mm WIB", () => {
    const now = new Date("2026-12-25T03:00:00Z");
    const future = new Date("2026-12-28T01:15:00Z"); // 2026-12-28 08:15 WIB
    const result = computeTomorrowDueDate(future, now);
    expect(getWibDateKey(result)).toBe("2026-12-29");
    expect(result.toISOString()).toBe("2026-12-29T01:15:00.000Z");
  });
});

describe("pickCountdownTask", () => {
  it("picks soonest upcoming exam or pinned task and ignores completed/past", () => {
    const now = new Date("2026-12-25T03:00:00Z"); // 2026-12-25 WIB
    const picked = pickCountdownTask(
      [
        {
          id: "t-done",
          title: "Ulangan Lama",
          taskType: "ULANGAN_UJIAN",
          isPinned: true,
          isCompleted: true,
          dueDate: new Date("2026-12-26T01:00:00Z"),
        },
        {
          id: "t-normal",
          title: "PR Biasa",
          taskType: "PR_BIASA",
          isPinned: false,
          isCompleted: false,
          dueDate: new Date("2026-12-25T08:00:00Z"),
        },
        {
          id: "t-exam",
          title: "Ulangan Fisika",
          taskType: "ULANGAN_UJIAN",
          isPinned: false,
          isCompleted: false,
          dueDate: new Date("2026-12-28T01:00:00Z"),
        },
      ],
      now
    );

    expect(picked).not.toBeNull();
    expect(picked?.id).toBe("t-exam");
    expect(picked?.countdownLabel).toBe("H-3");
  });

  it("returns null when no exam or pinned upcoming task exists", () => {
    const now = new Date("2026-12-25T03:00:00Z");
    const picked = pickCountdownTask(
      [
        {
          id: "t-past",
          title: "Ulangan Kemarin",
          taskType: "ULANGAN_UJIAN",
          isPinned: true,
          isCompleted: false,
          dueDate: new Date("2026-12-24T01:00:00Z"),
        },
      ],
      now
    );
    expect(picked).toBeNull();
  });
});

describe("computeGradesSummary", () => {
  it("computes overall average, PTN diff, and 2-latest trend", () => {
    const summary = computeGradesSummary(
      [
        { id: "m1", name: "Matematika", colorTag: "#D86A4C", targetGrade: 90 },
        { id: "m2", name: "Kimia", colorTag: "#2E7D5B", targetGrade: null },
      ],
      [
        { subjectId: "m1", score: 80, recordedAt: "2026-12-01T00:00:00Z" },
        { subjectId: "m1", score: 88, recordedAt: "2026-12-10T00:00:00Z" },
        { subjectId: "m2", score: 78, recordedAt: "2026-12-05T00:00:00Z" },
      ],
      75
    );

    expect(summary.gradedSubjectCount).toBe(2);
    expect(summary.totalGradeCount).toBe(3);
    expect(summary.overallAverage).toBe(82);
    expect(summary.ptnSubjectCount).toBe(1);
    expect(summary.ptnTargetAverage).toBe(90);
    expect(summary.ptnDiff).toBe(-6); // m1 avg 84 - 90 = -6

    const mat = summary.subjects.find((s) => s.subjectId === "m1");
    expect(mat?.trend).toBe("up");
    expect(mat?.trendDelta).toBe(8);

    const kim = summary.subjects.find((s) => s.subjectId === "m2");
    expect(kim?.trend).toBeNull();
    expect(kim?.diffFromTarget).toBeNull();
  });
});

describe("computeWeeklyHighlights", () => {
  it("handles zero previous week safely and skips empty metrics", () => {
    const items = computeWeeklyHighlights(
      {
        totalExpenseRupiah: 50000,
        habitCompletedCount: 0,
        tasksCompleted: 3,
      },
      {
        totalExpenseRupiah: 0,
        habitCompletedCount: 0,
        tasksCompleted: 0,
      }
    );

    expect(items).toHaveLength(2);
    expect(items[0].category).toBe("FINANCE");
    expect(items[1].category).toBe("ACADEMIC");
  });

  it("computes percentage drop in expenses and habit delta", () => {
    const items = computeWeeklyHighlights(
      {
        totalExpenseRupiah: 75000,
        habitCompletedCount: 8,
        tasksCompleted: 4,
        topHabitTitle: "Minum Air",
      },
      {
        totalExpenseRupiah: 100000,
        habitCompletedCount: 5,
        tasksCompleted: 2,
      }
    );

    expect(items[0].title).toBe("Jajan turun 25%");
    expect(items[0].tone).toBe("positive");
    expect(items[1].title).toBe("+3 centang habit");
    expect(items[2].title).toBe("4 tugas selesai (+2 vs minggu lalu)");
  });
});

describe("detectGradeSemester & computeSubjectSemesterBreakdown", () => {
  it("parses explicit semester tokens and falls back to WIB academic cadence", () => {
    expect(detectGradeSemester("Rapor Sem 1 (X F)", "2025-12-19T05:00:00Z")).toBe(1);
    expect(detectGradeSemester("Rapor Sem 3 (XI B)", "2026-12-18T05:00:00Z")).toBe(3);
    expect(detectGradeSemester("PTS Smt 4", "2027-03-10T05:00:00Z")).toBe(4);
    expect(detectGradeSemester("UH Termokimia", "2026-03-15T05:00:00Z")).toBe(2);
    expect(detectGradeSemester("Ujian Akhir", "2027-10-01T05:00:00Z")).toBe(5);
    expect(detectGradeSemester(null, "invalid-date")).toBeNull();
  });

  it("groups grades into ordered Semesters 1..5 with empty slots and accurate averages", () => {
    const res = computeSubjectSemesterBreakdown(
      [
        {
          score: 85,
          title: "Rapor Sem 1 (X F)",
          recordedAt: "2025-12-19T05:00:00Z",
        },
        {
          score: 87,
          title: "Rapor Sem 2 (X F)",
          recordedAt: "2026-06-19T05:00:00Z",
        },
        {
          score: 88,
          title: "Rapor Sem 3 (XI B)",
          recordedAt: "2026-12-18T05:00:00Z",
        },
        {
          score: 92,
          title: "UH Sem 3",
          recordedAt: "2026-11-10T05:00:00Z",
        },
      ],
      89
    );

    expect(res.semesters.map((s) => s.semester)).toEqual([1, 2, 3, 4, 5]);
    expect(res.semesters[0]).toMatchObject({ averageScore: 85, gradeCount: 1 });
    expect(res.semesters[1]).toMatchObject({ averageScore: 87, gradeCount: 1 });
    expect(res.semesters[2]).toMatchObject({ averageScore: 90, gradeCount: 2 });
    expect(res.semesters[3]).toMatchObject({ averageScore: null, gradeCount: 0 });
    expect(res.semesters[4]).toMatchObject({ averageScore: null, gradeCount: 0 });
    expect(res.overallAverage).toBe(88);
    expect(res.highestScore).toBe(92);
    expect(res.diffFromTarget).toBe(-1);
    expect(res.isTargetMet).toBe(false);
  });

  it("handles zero grades safely without NaN", () => {
    const empty = computeSubjectSemesterBreakdown([], null);
    expect(empty.semesters).toHaveLength(5);
    expect(empty.overallAverage).toBeNull();
    expect(empty.highestScore).toBeNull();
    expect(empty.diffFromTarget).toBeNull();
    expect(empty.isTargetMet).toBeNull();
  });
});
