import { describe, expect, it } from "vitest";
import { buildDailyScheduleBriefing } from "@/lib/morning-briefing";

describe("buildDailyScheduleBriefing", () => {
  it("formats schedules, urgent tasks, and pending habits cleanly", () => {
    const result = buildDailyScheduleBriefing({
      dayName: "Jumat",
      schedules: [
        {
          startTime: "07:15",
          endTime: "08:45",
          title: "Matematika",
          location: "R.11A",
        },
        {
          startTime: "09:00",
          endTime: "10:30",
          title: "Kimia <Lab>",
        },
      ],
      urgentTasks: [
        {
          title: "PR Termokimia & Reaksi",
          subjectName: "Kimia",
          statusLabel: "Terlambat",
        },
        {
          title: "Ulangan Fisika",
          subjectName: "Fisika",
          statusLabel: "Hari ini",
        },
      ],
      pendingHabits: [
        { title: "Minum Air" },
        { title: "Baca 10 Menit" },
      ],
    });

    expect(result.title).toBe("Briefing Pagi • Jumat");
    expect(result.targetUrl).toBe("/");
    expect(result.body).toContain("07:15–08:45 Matematika (R.11A)");
    expect(result.body).toContain("Kimia <Lab>");
    expect(result.body).toContain("Terlambat: [Kimia] PR Termokimia & Reaksi");
    expect(result.body).toContain("Habit hari ini (2): Minum Air, Baca 10 Menit.");
  });

  it("returns a calm message when schedules, tasks, and habits are empty", () => {
    const result = buildDailyScheduleBriefing({
      dayName: "Minggu",
      schedules: [],
      urgentTasks: [],
      pendingHabits: [],
    });

    expect(result.targetUrl).toBe("/");
    expect(result.body).toContain("masih kosong");
  });
});
