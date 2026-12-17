import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getWibDateKey, getWibWeekdayIndex } from "@/lib/date-wib";
import {
  getWibCurrentWeekDates,
  toWibDateTimeLocal,
} from "@/lib/academic-helpers";
import { AcademicClientShell } from "@/components/tasks/AcademicClientShell";
import type { TaskCardItem } from "@/components/tasks/TaskMemoGrid";
import type { GradeRecordItem } from "@/components/tasks/AcademicGradesPanel";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Tugas & Akademik",
};

function formatShortDateWib(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }).format(date);
}

export default async function TugasPage() {
  const now = new Date();
  const weekDays = getWibCurrentWeekDates(now);
  const todayDayOfWeek = getWibWeekdayIndex(now) + 1;

  const [profile, subjects, schedules, tasks, grades] = await Promise.all([
    prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
      select: { kkmDefault: true },
    }),
    prisma.subject.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, colorTag: true, targetGrade: true },
    }),
    prisma.weeklySchedule.findMany({
      where: { isActive: true },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      select: {
        id: true,
        dayOfWeek: true,
        startTime: true,
        endTime: true,
        title: true,
        activityType: true,
        location: true,
        subjectId: true,
      },
    }),
    prisma.task.findMany({
      include: {
        subject: { select: { name: true, colorTag: true } },
      },
      orderBy: [{ isPinned: "desc" }, { dueDate: "asc" }],
    }),
    prisma.gradeRecord.findMany({
      include: {
        subject: { select: { name: true } },
      },
      orderBy: { recordedAt: "desc" },
    }),
  ]);

  const serializedTasks: TaskCardItem[] = tasks.map((t) => ({
    id: t.id,
    title: t.title,
    notes: t.notes,
    taskType: t.taskType,
    dueDateIso: t.dueDate.toISOString(),
    dueDateLocal: toWibDateTimeLocal(t.dueDate),
    dueDateShortLabel: formatShortDateWib(t.dueDate),
    isPinned: t.isPinned,
    isCompleted: t.isCompleted,
    escalateH3: t.escalateH3,
    subjectId: t.subjectId,
    subjectName: t.subject?.name ?? null,
    subjectColor: t.subject?.colorTag ?? null,
  }));

  const dueDateKeys = Array.from(
    new Set(tasks.filter((t) => !t.isCompleted).map((t) => getWibDateKey(t.dueDate)))
  );

  const serializedGrades: GradeRecordItem[] = grades.map((g) => ({
    id: g.id,
    subjectId: g.subjectId,
    subjectName: g.subject.name,
    category: g.category,
    score: g.score,
    title: g.title,
    recordedAtLabel: formatShortDateWib(g.recordedAt),
  }));

  return (
    <div className="space-y-4 animate-page-enter">
      <header className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link
            href="/"
            aria-label="Kembali ke Beranda"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors shrink-0"
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
              Tugas &amp; Akademik
            </h1>
            <p className="text-xs text-ink-muted truncate">
              Memo-slip tugas, jadwal mingguan, dan rekap nilai PTN
            </p>
          </div>
        </div>
      </header>

      <AcademicClientShell
        tasks={serializedTasks}
        subjects={subjects}
        schedules={schedules}
        grades={serializedGrades}
        weekDays={weekDays}
        todayDayOfWeek={todayDayOfWeek}
        dueDateKeys={dueDateKeys}
        kkmDefault={profile?.kkmDefault ?? 75}
      />
    </div>
  );
}
