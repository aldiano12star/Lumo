import { describe, expect, it } from "vitest";
import {
  calculateSubjectGradeSummaries,
  getNextSubjectOccurrence,
} from "@/lib/academic-helpers";

describe("getNextSubjectOccurrence", () => {
  it("suggests next Monday when today is Wednesday and schedule has Mon & Wed", () => {
    // 2026-12-16 10:00 WIB (Wednesday)
    const nowWib = new Date("2026-12-16T03:00:00Z");
    const schedules = [
      { id: "s1", dayOfWeek: 1, startTime: "07:15", isActive: true, subjectId: "math" },
      { id: "s2", dayOfWeek: 3, startTime: "09:00", isActive: true, subjectId: "math" },
    ];

    const suggestion = getNextSubjectOccurrence("math", schedules, nowWib);
    expect(suggestion).not.toBeNull();
    expect(suggestion?.dateTimeLocalValue).toBe("2026-12-21T07:15");
    expect(suggestion?.label).toContain("Senin");
  });

  it("wraps to +7 days when the only schedule is today's weekday", () => {
    const nowWib = new Date("2026-12-16T03:00:00Z"); // Wednesday
    const schedules = [
      { id: "s1", dayOfWeek: 3, startTime: "13:00", isActive: true, subjectId: "chem" },
    ];

    const suggestion = getNextSubjectOccurrence("chem", schedules, nowWib);
    expect(suggestion?.dateTimeLocalValue).toBe("2026-12-23T13:00");
  });
});

describe("calculateSubjectGradeSummaries", () => {
  it("computes average, KKM status, and optional targetGrade delta", () => {
    const subjects = [
      { id: "math", name: "Matematika", colorTag: "#D86A4C", targetGrade: 88 },
      { id: "bio", name: "Biologi", colorTag: "#5C768D", targetGrade: null },
    ];
    const grades = [
      { subjectId: "math", score: 80 },
      { subjectId: "math", score: 90 },
    ];

    const summaries = calculateSubjectGradeSummaries(subjects, grades, 75);
    expect(summaries[0]).toMatchObject({
      averageScore: 85,
      gradeCount: 2,
      diffFromTarget: -3,
      meetsKkm: true,
    });
    expect(summaries[1]).toMatchObject({
      averageScore: null,
      gradeCount: 0,
      diffFromTarget: null,
      meetsKkm: null,
    });
  });
});
