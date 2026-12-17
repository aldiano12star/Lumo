import { describe, expect, it } from "vitest";
import {
  getTaskDaysBeforeWib,
  getWibTimeParts,
  shouldSendTaskReminder,
  shouldTriggerScheduleSlot,
} from "@/lib/cron-schedule";

describe("cron schedule matching and idempotency", () => {
  it("triggers within 0..30 minute WIB window and skips when already triggered", () => {
    // 2026-12-16 06:12 WIB (2026-12-15T23:12:00Z)
    const now = new Date("2026-12-15T23:12:00Z");
    const wib = getWibTimeParts(now);

    expect(wib.dateKey).toBe("2026-12-16");
    expect(wib.minutesSinceMidnight).toBe(6 * 60 + 12);

    const freshSlot = {
      slotType: "MORNING_BRIEFING" as const,
      timeWib: "06:00",
      dayOfWeek: null,
      isEnabled: true,
      lastTriggeredKey: "2026-12-15",
    };
    expect(shouldTriggerScheduleSlot(freshSlot, wib)).toBe(true);

    const alreadyTriggeredSlot = {
      ...freshSlot,
      lastTriggeredKey: "2026-12-16",
    };
    expect(shouldTriggerScheduleSlot(alreadyTriggeredSlot, wib)).toBe(false);

    const outsideWindowSlot = {
      ...freshSlot,
      timeWib: "05:15", // 57 minutes ago > 30
    };
    expect(shouldTriggerScheduleSlot(outsideWindowSlot, wib)).toBe(false);
  });

  it("checks dayOfWeek for WEEKLY_WRAP", () => {
    // Sunday 2026-12-20 19:35 WIB (dayOfWeek = 7)
    const sunday = new Date("2026-12-20T12:35:00Z");
    const wib = getWibTimeParts(sunday);
    expect(wib.dayOfWeek).toBe(7);

    expect(
      shouldTriggerScheduleSlot(
        {
          slotType: "WEEKLY_WRAP",
          timeWib: "19:30",
          dayOfWeek: 7,
          isEnabled: true,
          lastTriggeredKey: null,
        },
        wib
      )
    ).toBe(true);

    expect(
      shouldTriggerScheduleSlot(
        {
          slotType: "WEEKLY_WRAP",
          timeWib: "19:30",
          dayOfWeek: 6,
          isEnabled: true,
          lastTriggeredKey: null,
        },
        wib
      )
    ).toBe(false);
  });
});

describe("H-3..H-1 task reminder escalation", () => {
  it("sends H-3/H-2 only for ULANGAN_UJIAN, TUGAS_KELOMPOK, or escalateH3=true", () => {
    const due = new Date("2026-12-19T00:00:00Z");
    const daysBefore = getTaskDaysBeforeWib(due, "2026-12-16");
    expect(daysBefore).toBe(3);

    expect(
      shouldSendTaskReminder(
        { taskType: "PR_BIASA", escalateH3: false },
        daysBefore
      )
    ).toBe(false);
    expect(
      shouldSendTaskReminder(
        { taskType: "PR_BIASA", escalateH3: true },
        daysBefore
      )
    ).toBe(true);
    expect(
      shouldSendTaskReminder(
        { taskType: "ULANGAN_UJIAN", escalateH3: false },
        daysBefore
      )
    ).toBe(true);
    expect(
      shouldSendTaskReminder(
        { taskType: "PR_BIASA", escalateH3: false },
        1
      )
    ).toBe(true);
  });
});
