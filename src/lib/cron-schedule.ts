import {
  getWibDateKey,
  getWibHour,
  getWibIsoWeekKey,
  getWibWeekdayIndex,
} from "@/lib/date-wib";

export interface WibTimeParts {
  dateKey: string;
  weekKey: string;
  dayOfWeek: number; // 1=Senin .. 7=Minggu
  minutesSinceMidnight: number;
}

export interface ScheduleSlotLike {
  slotType:
    | "MORNING_BRIEFING"
    | "AFTERNOON_CHECKIN"
    | "EVENING_HABIT"
    | "WEEKLY_WRAP";
  timeWib: string;
  dayOfWeek: number | null;
  isEnabled: boolean;
  lastTriggeredKey: string | null;
}

export interface TaskReminderCandidate {
  taskType: "PR_BIASA" | "TUGAS_SENDIRI" | "TUGAS_KELOMPOK" | "ULANGAN_UJIAN";
  escalateH3: boolean;
}

export function parseTimeWibToMinutes(timeWib: string): number {
  const [hStr, mStr] = timeWib.split(":");
  const h = Number.parseInt(hStr ?? "0", 10);
  const m = Number.parseInt(mStr ?? "0", 10);
  return h * 60 + m;
}

export function getWibTimeParts(now: Date = new Date()): WibTimeParts {
  const dateKey = getWibDateKey(now);
  const weekKey = getWibIsoWeekKey(now);
  const dayOfWeek = getWibWeekdayIndex(now) + 1;
  const hour = getWibHour(now);
  const minuteStr = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    minute: "2-digit",
  }).format(now);
  const minute = Number.parseInt(minuteStr, 10) || 0;

  return {
    dateKey,
    weekKey,
    dayOfWeek,
    minutesSinceMidnight: hour * 60 + minute,
  };
}

export function getTriggerKeyForSlot(
  slotType: ScheduleSlotLike["slotType"],
  wibParts: WibTimeParts
): string {
  return slotType === "WEEKLY_WRAP" ? wibParts.weekKey : wibParts.dateKey;
}

export function shouldTriggerScheduleSlot(
  slot: ScheduleSlotLike,
  wibParts: WibTimeParts
): boolean {
  if (!slot.isEnabled) return false;

  if (
    slot.slotType === "WEEKLY_WRAP" &&
    slot.dayOfWeek !== null &&
    slot.dayOfWeek !== wibParts.dayOfWeek
  ) {
    return false;
  }

  const triggerKey = getTriggerKeyForSlot(slot.slotType, wibParts);
  if (slot.lastTriggeredKey === triggerKey) {
    return false;
  }

  const slotMinutes = parseTimeWibToMinutes(slot.timeWib);
  const delta = wibParts.minutesSinceMidnight - slotMinutes;
  return delta >= 0 && delta <= 30;
}

export function getTaskDaysBeforeWib(
  dueDate: Date,
  todayDateKey: string
): number {
  const dueKey = getWibDateKey(dueDate);
  const dueMs = Date.parse(`${dueKey}T00:00:00Z`);
  const todayMs = Date.parse(`${todayDateKey}T00:00:00Z`);
  return Math.round((dueMs - todayMs) / 86_400_000);
}

export function shouldSendTaskReminder(
  task: TaskReminderCandidate,
  daysBefore: number
): boolean {
  if (daysBefore === 1) return true;
  if (daysBefore === 2 || daysBefore === 3) {
    return (
      task.escalateH3 ||
      task.taskType === "ULANGAN_UJIAN" ||
      task.taskType === "TUGAS_KELOMPOK"
    );
  }
  return false;
}
