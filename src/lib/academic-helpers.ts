import { getWibDateKey, getWibWeekdayIndex } from "@/lib/date-wib";

export interface ScheduleForSuggestion {
  id: string;
  dayOfWeek: number; // 1 = Senin .. 7 = Minggu
  startTime: string; // "HH:mm"
  isActive: boolean;
  subjectId: string | null;
}

export interface NextSubjectOccurrence {
  isoDate: string;
  dateTimeLocalValue: string; // "YYYY-MM-DDTHH:mm" in WIB
  label: string;
}

export interface SubjectForGrades {
  id: string;
  name: string;
  colorTag: string;
  targetGrade: number | null;
}

export interface GradeForSummary {
  subjectId: string;
  score: number;
}

export interface SubjectGradeSummary {
  subjectId: string;
  name: string;
  colorTag: string;
  targetGrade: number | null;
  averageScore: number | null;
  gradeCount: number;
  diffFromTarget: number | null;
  meetsKkm: boolean | null;
}

/**
 * Finds the next scheduled occurrence (strictly after today in WIB) for a subject.
 */
export function getNextSubjectOccurrence(
  subjectId: string,
  schedules: ScheduleForSuggestion[],
  nowWib: Date = new Date()
): NextSubjectOccurrence | null {
  const matching = schedules.filter(
    (s) => s.isActive && s.subjectId === subjectId
  );
  if (matching.length === 0) return null;

  const todayWibDay = getWibWeekdayIndex(nowWib) + 1; // 1..7
  const todayKey = getWibDateKey(nowWib);
  const [y, m, d] = todayKey.split("-").map(Number);

  let bestOffset = Number.POSITIVE_INFINITY;
  let bestTime = "07:00";

  for (const slot of matching) {
    const rawDiff = (slot.dayOfWeek - todayWibDay + 7) % 7;
    const offsetDays = rawDiff === 0 ? 7 : rawDiff;
    if (
      offsetDays < bestOffset ||
      (offsetDays === bestOffset && slot.startTime < bestTime)
    ) {
      bestOffset = offsetDays;
      bestTime = slot.startTime;
    }
  }

  if (!Number.isFinite(bestOffset)) return null;

  const [hh, mm] = bestTime.split(":").map(Number);
  // Build target date in WIB (UTC+7)
  const targetUtc = new Date(
    Date.UTC(y, m - 1, d + bestOffset, hh - 7, mm, 0, 0)
  );
  const targetDateKey = getWibDateKey(targetUtc);

  const label = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(targetUtc);

  return {
    isoDate: targetUtc.toISOString(),
    dateTimeLocalValue: `${targetDateKey}T${bestTime}`,
    label,
  };
}

export function calculateSubjectGradeSummaries(
  subjects: SubjectForGrades[],
  grades: GradeForSummary[],
  kkmDefault: number
): SubjectGradeSummary[] {
  const grouped = new Map<string, number[]>();
  for (const grade of grades) {
    const list = grouped.get(grade.subjectId) ?? [];
    list.push(grade.score);
    grouped.set(grade.subjectId, list);
  }

  return subjects.map((subject) => {
    const scores = grouped.get(subject.id) ?? [];
    const gradeCount = scores.length;
    const averageScore =
      gradeCount > 0
        ? Math.round(
            (scores.reduce((sum, s) => sum + s, 0) / gradeCount) * 10
          ) / 10
        : null;

    const diffFromTarget =
      averageScore !== null && subject.targetGrade !== null
        ? Math.round((averageScore - subject.targetGrade) * 10) / 10
        : null;

    const meetsKkm =
      averageScore !== null ? averageScore >= kkmDefault : null;

    return {
      subjectId: subject.id,
      name: subject.name,
      colorTag: subject.colorTag,
      targetGrade: subject.targetGrade,
      averageScore,
      gradeCount,
      diffFromTarget,
      meetsKkm,
    };
  });
}

export function toWibDateTimeLocal(date: Date): string {
  const dateKey = getWibDateKey(date);
  const timeStr = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  return `${dateKey}T${timeStr}`;
}

export function getWibCurrentWeekDates(now: Date = new Date()): Array<{
  dayOfWeek: number;
  shortLabel: string;
  dateNumber: number;
  dateKey: string;
}> {
  const labels = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];
  const todayKey = getWibDateKey(now);
  const [y, m, d] = todayKey.split("-").map(Number);
  const weekdayIdx = getWibWeekdayIndex(now); // 0..6
  const mondayDay = d - weekdayIdx;

  return labels.map((shortLabel, idx) => {
    const target = new Date(Date.UTC(y, m - 1, mondayDay + idx, 5, 0, 0));
    const dateKey = getWibDateKey(target);
    const dateNumber = Number(dateKey.split("-")[2]);
    return {
      dayOfWeek: idx + 1,
      shortLabel,
      dateNumber,
      dateKey,
    };
  });
}
