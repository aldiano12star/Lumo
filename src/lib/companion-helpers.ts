import { formatRupiah, getWibDateKey } from "@/lib/date-wib";

const WIB_TZ = "Asia/Jakarta";

function parseDateKeyToUtcNoon(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

function getWibCalendarDiffDays(fromKey: string, toKey: string): number {
  const fromMs = parseDateKeyToUtcNoon(fromKey).getTime();
  const toMs = parseDateKeyToUtcNoon(toKey).getTime();
  return Math.round((toMs - fromMs) / 86_400_000);
}

function getWibHourMinute(date: Date): { hh: number; mm: number } {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: WIB_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
  const [hhStr, mmStr] = parts.split(":");
  const hh = Number.parseInt(hhStr, 10);
  const mm = Number.parseInt(mmStr, 10);
  return { hh: hh === 24 ? 0 : hh, mm };
}

function buildWibDate(dateKey: string, hh: number, mm: number): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, hh - 7, mm, 0, 0));
}

function addDaysToDateKey(dateKey: string, days: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1, d + days, 12, 0, 0));
  return getWibDateKey(target);
}

/**
 * Computes the next dueDate in Asia/Jakarta (WIB):
 * - If null: tomorrow at 07:00 WIB.
 * - If past or today (WIB): tomorrow keeping current HH:mm WIB.
 * - If already future (> today WIB): current date + 1 day keeping HH:mm WIB.
 */
export function computeTomorrowDueDate(
  currentDueDate: Date | null,
  now: Date = new Date()
): Date {
  const todayKey = getWibDateKey(now);
  const tomorrowKey = addDaysToDateKey(todayKey, 1);

  if (!currentDueDate) {
    return buildWibDate(tomorrowKey, 7, 0);
  }

  const currentKey = getWibDateKey(currentDueDate);
  const { hh, mm } = getWibHourMinute(currentDueDate);
  const targetKey =
    currentKey <= todayKey ? tomorrowKey : addDaysToDateKey(currentKey, 1);

  return buildWibDate(targetKey, hh, mm);
}

export interface CountdownTaskCandidate {
  id: string;
  title: string;
  taskType: string;
  isPinned: boolean;
  isCompleted: boolean;
  dueDate: Date;
}

export interface CountdownTaskResult {
  id: string;
  title: string;
  taskType: string;
  daysLeft: number;
  countdownLabel: string;
}

/**
 * Picks the soonest upcoming active exam (ULANGAN_UJIAN) or pinned task in WIB.
 */
export function pickCountdownTask(
  tasks: CountdownTaskCandidate[],
  now: Date = new Date()
): CountdownTaskResult | null {
  const todayKey = getWibDateKey(now);

  const candidates = tasks
    .filter(
      (t) =>
        !t.isCompleted &&
        (t.taskType === "ULANGAN_UJIAN" || t.isPinned) &&
        getWibDateKey(t.dueDate) >= todayKey
    )
    .sort((a, b) => {
      const diff = a.dueDate.getTime() - b.dueDate.getTime();
      if (diff !== 0) return diff;
      if (a.taskType === "ULANGAN_UJIAN" && b.taskType !== "ULANGAN_UJIAN") {
        return -1;
      }
      if (b.taskType === "ULANGAN_UJIAN" && a.taskType !== "ULANGAN_UJIAN") {
        return 1;
      }
      return 0;
    });

  const best = candidates[0];
  if (!best) return null;

  const daysLeft = getWibCalendarDiffDays(todayKey, getWibDateKey(best.dueDate));
  const countdownLabel =
    daysLeft === 0 ? "Hari ini" : daysLeft === 1 ? "Besok" : `H-${daysLeft}`;

  return {
    id: best.id,
    title: best.title,
    taskType: best.taskType,
    daysLeft,
    countdownLabel,
  };
}

export interface SubjectInputForSummary {
  id: string;
  name: string;
  colorTag: string;
  targetGrade: number | null;
}

export interface GradeInputForSummary {
  subjectId: string;
  score: number;
  recordedAt: Date | string;
}

export type GradeTrendDirection = "up" | "down" | "flat" | null;

export interface EnrichedSubjectGradeSummary {
  subjectId: string;
  name: string;
  colorTag: string;
  targetGrade: number | null;
  averageScore: number | null;
  gradeCount: number;
  diffFromTarget: number | null;
  meetsKkm: boolean | null;
  trend: GradeTrendDirection;
  trendDelta: number | null;
}

export interface GradesOverallSummary {
  overallAverage: number | null;
  gradedSubjectCount: number;
  totalGradeCount: number;
  ptnSubjectCount: number;
  ptnTargetAverage: number | null;
  ptnDiff: number | null;
  subjects: EnrichedSubjectGradeSummary[];
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

export function computeGradesSummary(
  subjects: SubjectInputForSummary[],
  grades: GradeInputForSummary[],
  kkmDefault: number
): GradesOverallSummary {
  const grouped = new Map<string, Array<{ score: number; time: number }>>();

  for (const grade of grades) {
    const time =
      grade.recordedAt instanceof Date
        ? grade.recordedAt.getTime()
        : new Date(grade.recordedAt).getTime();
    const list = grouped.get(grade.subjectId) ?? [];
    list.push({ score: grade.score, time: Number.isNaN(time) ? 0 : time });
    grouped.set(grade.subjectId, list);
  }

  let totalScoreSum = 0;
  let totalGradeCount = 0;
  let gradedSubjectCount = 0;

  let ptnAvgSum = 0;
  let ptnTargetSum = 0;
  let ptnSubjectCount = 0;

  const subjectSummaries: EnrichedSubjectGradeSummary[] = subjects.map(
    (subject) => {
      const list = (grouped.get(subject.id) ?? [])
        .slice()
        .sort((a, b) => b.time - a.time);
      const gradeCount = list.length;

      let averageScore: number | null = null;
      let trend: GradeTrendDirection = null;
      let trendDelta: number | null = null;

      if (gradeCount > 0) {
        const sum = list.reduce((acc, g) => acc + g.score, 0);
        averageScore = round1(sum / gradeCount);
        totalScoreSum += sum;
        totalGradeCount += gradeCount;
        gradedSubjectCount += 1;
      }

      if (gradeCount >= 2) {
        const latest = list[0].score;
        const previous = list[1].score;
        const delta = round1(latest - previous);
        trendDelta = delta;
        trend = delta > 0 ? "up" : delta < 0 ? "down" : "flat";
      }

      const diffFromTarget =
        averageScore !== null && subject.targetGrade !== null
          ? round1(averageScore - subject.targetGrade)
          : null;

      if (averageScore !== null && subject.targetGrade !== null) {
        ptnAvgSum += averageScore;
        ptnTargetSum += subject.targetGrade;
        ptnSubjectCount += 1;
      }

      return {
        subjectId: subject.id,
        name: subject.name,
        colorTag: subject.colorTag,
        targetGrade: subject.targetGrade,
        averageScore,
        gradeCount,
        diffFromTarget,
        meetsKkm: averageScore !== null ? averageScore >= kkmDefault : null,
        trend,
        trendDelta,
      };
    }
  );

  const overallAverage =
    totalGradeCount > 0 ? round1(totalScoreSum / totalGradeCount) : null;

  const ptnTargetAverage =
    ptnSubjectCount > 0 ? round1(ptnTargetSum / ptnSubjectCount) : null;
  const ptnCurrentAverage =
    ptnSubjectCount > 0 ? ptnAvgSum / ptnSubjectCount : null;
  const ptnDiff =
    ptnCurrentAverage !== null && ptnTargetAverage !== null
      ? round1(ptnCurrentAverage - ptnTargetAverage)
      : null;

  return {
    overallAverage,
    gradedSubjectCount,
    totalGradeCount,
    ptnSubjectCount,
    ptnTargetAverage,
    ptnDiff,
    subjects: subjectSummaries,
  };
}

export interface WeeklyComparisonPeriod {
  totalExpenseRupiah: number;
  habitCompletedCount: number;
  tasksCompleted: number;
  topHabitTitle?: string | null;
  topGradeSubject?: string | null;
  topGradeScore?: number | null;
}

export interface WeeklyHighlightItem {
  category: "FINANCE" | "HABIT" | "ACADEMIC";
  title: string;
  detail: string;
  tone: "positive" | "warning" | "neutral";
}

/**
 * Generates up to 3 deterministic weekly highlights comparing current 7d vs previous 7d.
 * Zero AI tokens used.
 */
export function computeWeeklyHighlights(
  current: WeeklyComparisonPeriod,
  prev: WeeklyComparisonPeriod
): WeeklyHighlightItem[] {
  const highlights: WeeklyHighlightItem[] = [];

  // 1. Finance highlight
  if (current.totalExpenseRupiah > 0 || prev.totalExpenseRupiah > 0) {
    if (prev.totalExpenseRupiah > 0) {
      const diff = current.totalExpenseRupiah - prev.totalExpenseRupiah;
      const pct = Math.abs(
        Math.round((diff / prev.totalExpenseRupiah) * 100)
      );
      if (diff < 0) {
        highlights.push({
          category: "FINANCE",
          title: `Jajan turun ${pct}%`,
          detail: `Hemat ${formatRupiah(Math.abs(diff))} dibanding minggu lalu.`,
          tone: "positive",
        });
      } else if (diff > 0) {
        highlights.push({
          category: "FINANCE",
          title: `Jajan naik ${pct}%`,
          detail: `Bertambah ${formatRupiah(diff)} dibanding minggu lalu.`,
          tone: "warning",
        });
      } else {
        highlights.push({
          category: "FINANCE",
          title: "Pengeluaran stabil",
          detail: `Sama persis ${formatRupiah(current.totalExpenseRupiah)} seperti minggu lalu.`,
          tone: "neutral",
        });
      }
    } else {
      highlights.push({
        category: "FINANCE",
        title: `Pengeluaran ${formatRupiah(current.totalExpenseRupiah)}`,
        detail: "Tercatat dalam 7 hari terakhir.",
        tone: "neutral",
      });
    }
  }

  // 2. Habit highlight
  if (current.habitCompletedCount > 0 || prev.habitCompletedCount > 0) {
    const diff = current.habitCompletedCount - prev.habitCompletedCount;
    const habitNote = current.topHabitTitle
      ? ` Paling rutin: ${current.topHabitTitle}.`
      : "";
    if (prev.habitCompletedCount > 0 && diff > 0) {
      highlights.push({
        category: "HABIT",
        title: `+${diff} centang habit`,
        detail: `Total ${current.habitCompletedCount} kali minggu ini.${habitNote}`,
        tone: "positive",
      });
    } else if (prev.habitCompletedCount > 0 && diff < 0) {
      highlights.push({
        category: "HABIT",
        title: `${current.habitCompletedCount} centang habit`,
        detail: `Turun ${Math.abs(diff)} kali dari minggu lalu.${habitNote}`,
        tone: "warning",
      });
    } else {
      highlights.push({
        category: "HABIT",
        title: `${current.habitCompletedCount} centang habit`,
        detail: current.topHabitTitle
          ? `Paling konsisten: ${current.topHabitTitle}.`
          : "Tercatat dalam 7 hari terakhir.",
        tone: "positive",
      });
    }
  }

  // 3. Academic / task highlight
  if (current.tasksCompleted > 0 || current.topGradeSubject) {
    const gradeNote =
      current.topGradeSubject && current.topGradeScore !== null && current.topGradeScore !== undefined
        ? ` Nilai terbaik: ${current.topGradeSubject} (${current.topGradeScore}).`
        : "";
    const diffTasks = current.tasksCompleted - prev.tasksCompleted;
    const compareNote =
      prev.tasksCompleted > 0 && diffTasks !== 0
        ? ` (${diffTasks > 0 ? "+" : ""}${diffTasks} vs minggu lalu)`
        : "";

    highlights.push({
      category: "ACADEMIC",
      title: `${current.tasksCompleted} tugas selesai${compareNote}`,
      detail: gradeNote.trim() || "Terus jaga ritme tugasmu minggu depan.",
      tone: current.tasksCompleted >= prev.tasksCompleted ? "positive" : "neutral",
    });
  }

  return highlights.slice(0, 3);
}

// ==========================================
// SEMESTER 1-5 GRADE BREAKDOWN HELPERS
// ==========================================

export type AcademicSemester = 1 | 2 | 3 | 4 | 5;

export interface SemesterGradeEntryInput {
  score: number;
  title?: string | null;
  recordedAt: Date | string;
}

export interface SemesterBreakdownItem {
  semester: AcademicSemester;
  label: string;
  averageScore: number | null;
  gradeCount: number;
}

export interface SubjectSemesterBreakdown {
  semesters: SemesterBreakdownItem[];
  overallAverage: number | null;
  highestScore: number | null;
  totalCount: number;
  targetGrade: number | null;
  diffFromTarget: number | null;
  isTargetMet: boolean | null;
}

/**
 * Resolves academic semester 1..5 from an explicit title token (e.g. "Rapor Sem 3",
 * "Semester 2", "Smt 4") with chronological WIB fallback matching SMA X–XII cadence.
 */
export function detectGradeSemester(
  title: string | null | undefined,
  recordedAt: Date | string
): AcademicSemester | null {
  if (typeof title === "string" && title.trim()) {
    const match = title.match(/\b(?:sem(?:ester)?|smt)\.?\s*([1-5])\b/i);
    if (match) {
      return Number(match[1]) as AcademicSemester;
    }
  }

  const dt = recordedAt instanceof Date ? recordedAt : new Date(recordedAt);
  if (Number.isNaN(dt.getTime())) {
    return null;
  }

  const monthKey = getWibDateKey(dt).slice(0, 7);
  if (monthKey <= "2025-12") return 1;
  if (monthKey <= "2026-06") return 2;
  if (monthKey <= "2026-12") return 3;
  if (monthKey <= "2027-06") return 4;
  return 5;
}

export function computeSubjectSemesterBreakdown(
  grades: readonly SemesterGradeEntryInput[],
  targetGrade: number | null
): SubjectSemesterBreakdown {
  const buckets = new Map<AcademicSemester, number[]>();
  const allScores: number[] = [];

  for (const grade of grades) {
    if (typeof grade.score !== "number" || !Number.isFinite(grade.score)) {
      continue;
    }
    allScores.push(grade.score);
    const sem = detectGradeSemester(grade.title, grade.recordedAt);
    if (sem !== null) {
      const list = buckets.get(sem) ?? [];
      list.push(grade.score);
      buckets.set(sem, list);
    }
  }

  const semesters: SemesterBreakdownItem[] = ([1, 2, 3, 4, 5] as const).map(
    (semester) => {
      const list = buckets.get(semester) ?? [];
      const averageScore =
        list.length > 0
          ? round1(list.reduce((acc, s) => acc + s, 0) / list.length)
          : null;
      return {
        semester,
        label: `Semester ${semester}`,
        averageScore,
        gradeCount: list.length,
      };
    }
  );

  const totalCount = allScores.length;
  const overallAverage =
    totalCount > 0
      ? round1(allScores.reduce((acc, s) => acc + s, 0) / totalCount)
      : null;
  const highestScore = totalCount > 0 ? round1(Math.max(...allScores)) : null;

  const hasTarget =
    typeof targetGrade === "number" && Number.isFinite(targetGrade);
  const diffFromTarget =
    overallAverage !== null && hasTarget
      ? round1(overallAverage - targetGrade)
      : null;

  return {
    semesters,
    overallAverage,
    highestScore,
    totalCount,
    targetGrade: hasTarget ? targetGrade : null,
    diffFromTarget,
    isTargetMet: diffFromTarget !== null ? diffFromTarget >= 0 : null,
  };
}
