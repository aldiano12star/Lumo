import { describe, expect, it } from "vitest";
import {
  CUSTOM_REMINDER_WINDOW_MINUTES,
  customReminderSchema,
  DEFAULT_CUSTOM_REMINDER_TITLE,
  isCustomReminderDue,
  parseTimeWibToMinutes,
  sortCustomReminders,
} from "@/lib/custom-reminders";

describe("parseTimeWibToMinutes", () => {
  it("parses strict HH:mm values and rejects malformed strings", () => {
    expect(parseTimeWibToMinutes("00:00")).toBe(0);
    expect(parseTimeWibToMinutes("06:30")).toBe(390);
    expect(parseTimeWibToMinutes("23:59")).toBe(1439);
    expect(parseTimeWibToMinutes("24:00")).toBeNull();
    expect(parseTimeWibToMinutes("7:05")).toBeNull();
    expect(parseTimeWibToMinutes("12:60")).toBeNull();
    expect(parseTimeWibToMinutes("abc")).toBeNull();
  });
});

describe("customReminderSchema", () => {
  it("applies default title, trims fields, and rejects empty message or invalid time", () => {
    const valid = customReminderSchema.safeParse({
      title: "   ",
      message: "  Minum air & cek PR besok!  ",
      timeWib: "20:30",
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.title).toBe(DEFAULT_CUSTOM_REMINDER_TITLE);
      expect(valid.data.message).toBe("Minum air & cek PR besok!");
      expect(valid.data.enabled).toBe(true);
    }

    expect(
      customReminderSchema.safeParse({
        title: "Tes",
        message: "   ",
        timeWib: "20:30",
      }).success
    ).toBe(false);

    expect(
      customReminderSchema.safeParse({
        title: "Tes",
        message: "Pesan valid",
        timeWib: "25:00",
      }).success
    ).toBe(false);
  });
});

describe("isCustomReminderDue", () => {
  const base = {
    timeWib: "20:30",
    enabled: true,
    lastSentDateWib: null,
  };

  it("matches exact time and within 30-min jitter window, rejecting before/after", () => {
    const exactMin = 20 * 60 + 30;
    expect(
      isCustomReminderDue(base, "2027-01-02", exactMin, CUSTOM_REMINDER_WINDOW_MINUTES)
    ).toBe(true);
    expect(
      isCustomReminderDue(base, "2027-01-02", exactMin + 18, CUSTOM_REMINDER_WINDOW_MINUTES)
    ).toBe(true);
    expect(
      isCustomReminderDue(base, "2027-01-02", exactMin + 30, CUSTOM_REMINDER_WINDOW_MINUTES)
    ).toBe(true);
    expect(
      isCustomReminderDue(base, "2027-01-02", exactMin - 1, CUSTOM_REMINDER_WINDOW_MINUTES)
    ).toBe(false);
    expect(
      isCustomReminderDue(base, "2027-01-02", exactMin + 31, CUSTOM_REMINDER_WINDOW_MINUTES)
    ).toBe(false);
  });

  it("rejects already-sent today or disabled reminders", () => {
    const exactMin = 20 * 60 + 30;
    expect(
      isCustomReminderDue(
        { ...base, lastSentDateWib: "2027-01-02" },
        "2027-01-02",
        exactMin
      )
    ).toBe(false);
    expect(
      isCustomReminderDue(
        { ...base, lastSentDateWib: "2027-01-01" },
        "2027-01-02",
        exactMin
      )
    ).toBe(true);
    expect(
      isCustomReminderDue({ ...base, enabled: false }, "2027-01-02", exactMin)
    ).toBe(false);
  });
});

describe("sortCustomReminders", () => {
  it("sorts chronologically from 00:00 to 23:59 with title tie-breaker", () => {
    const sorted = sortCustomReminders([
      { timeWib: "21:00", title: "Tidur" },
      { timeWib: "06:15", title: "Minum" },
      { timeWib: "06:15", title: "Bangun" },
      { timeWib: "15:30", title: "Istirahat" },
    ]);
    expect(sorted).toEqual([
      { timeWib: "06:15", title: "Bangun" },
      { timeWib: "06:15", title: "Minum" },
      { timeWib: "15:30", title: "Istirahat" },
      { timeWib: "21:00", title: "Tidur" },
    ]);
  });
});
