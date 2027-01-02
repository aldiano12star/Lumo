import { z } from "zod";

export const MAX_CUSTOM_REMINDERS = 20;
// Matches built-in cron window in src/lib/cron-schedule.ts (0..30 min WIB)
export const CUSTOM_REMINDER_WINDOW_MINUTES = 30;
export const DEFAULT_CUSTOM_REMINDER_TITLE = "Pengingat Lumo";

const TIME_WIB_REGEX = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

export const customReminderSchema = z.object({
  title: z
    .string()
    .trim()
    .max(60, "Judul maksimal 60 karakter.")
    .optional()
    .transform((val) =>
      val && val.length > 0 ? val : DEFAULT_CUSTOM_REMINDER_TITLE
    ),
  message: z
    .string()
    .trim()
    .min(1, "Teks notifikasi wajib diisi.")
    .max(240, "Teks notifikasi maksimal 240 karakter."),
  timeWib: z
    .string()
    .trim()
    .regex(TIME_WIB_REGEX, "Format jam harus HH:mm (00:00–23:59)."),
  enabled: z.boolean().optional().default(true),
});

export type CustomReminderInput = z.input<typeof customReminderSchema>;
export type ParsedCustomReminder = z.infer<typeof customReminderSchema>;

export interface CustomReminderLike {
  id: string;
  title: string;
  message: string;
  timeWib: string;
  enabled: boolean;
  lastSentDateWib: string | null;
}

/**
 * Parses strict "HH:mm" (00:00..23:59) into minutes since midnight (0..1439).
 * Returns null for any invalid input.
 */
export function parseTimeWibToMinutes(timeWib: string): number | null {
  if (typeof timeWib !== "string") return null;
  const trimmed = timeWib.trim();
  if (!TIME_WIB_REGEX.test(trimmed)) return null;
  const [hStr, mStr] = trimmed.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isInteger(h) || !Number.isInteger(m)) return null;
  return h * 60 + m;
}

/**
 * True only when enabled, not yet sent today WIB, and within [0, windowMinutes] after timeWib.
 */
export function isCustomReminderDue(
  reminder: Pick<CustomReminderLike, "timeWib" | "enabled" | "lastSentDateWib">,
  currentWibDate: string,
  currentWibMinutes: number,
  windowMinutes: number = CUSTOM_REMINDER_WINDOW_MINUTES
): boolean {
  if (!reminder.enabled) return false;
  if (reminder.lastSentDateWib === currentWibDate) return false;
  if (!Number.isFinite(currentWibMinutes)) return false;

  const targetMinutes = parseTimeWibToMinutes(reminder.timeWib);
  if (targetMinutes === null) return false;

  const safeWindow = Math.max(0, windowMinutes);
  const delta = currentWibMinutes - targetMinutes;
  return delta >= 0 && delta <= safeWindow;
}

/**
 * Sorts custom reminders chronologically from 00:00 to 23:59 WIB.
 */
export function sortCustomReminders<
  T extends Pick<CustomReminderLike, "timeWib" | "title">
>(items: readonly T[]): T[] {
  return [...items].sort((a, b) => {
    const mA = parseTimeWibToMinutes(a.timeWib) ?? Number.MAX_SAFE_INTEGER;
    const mB = parseTimeWibToMinutes(b.timeWib) ?? Number.MAX_SAFE_INTEGER;
    if (mA !== mB) return mA - mB;
    return a.title.localeCompare(b.title, "id", { sensitivity: "base" });
  });
}
