export interface BriefingScheduleItem {
  startTime: string;
  endTime: string;
  title: string;
  location?: string | null;
}

export interface BriefingUrgentTaskItem {
  title: string;
  subjectName?: string | null;
  statusLabel: "Terlambat" | "Hari ini" | "Besok";
}

export interface BriefingPendingHabitItem {
  title: string;
}

export interface DailyScheduleBriefingResult {
  title: string;
  body: string;
  telegramText: string;
  targetUrl: string;
}

/**
 * Pure 0-token formatter for the Morning Briefing (Schedules + Urgent Tasks + Pending Habits).
 */
export function buildDailyScheduleBriefing(params: {
  dayName: string;
  schedules: BriefingScheduleItem[];
  urgentTasks: BriefingUrgentTaskItem[];
  pendingHabits: BriefingPendingHabitItem[];
}): DailyScheduleBriefingResult {
  const { dayName, schedules, urgentTasks, pendingHabits } = params;
  const title = `Briefing Pagi • ${dayName}`;
  const sections: string[] = [];

  if (schedules.length > 0) {
    const shown = schedules.slice(0, 6);
    const lines = shown.map((s) => {
      const loc = s.location ? ` (${s.location})` : "";
      return `• ${s.startTime}–${s.endTime} ${s.title}${loc}`;
    });
    if (schedules.length > shown.length) {
      lines.push(`• +${schedules.length - shown.length} jadwal lainnya`);
    }
    sections.push(`Jadwal hari ini:\n${lines.join("\n")}`);
  } else {
    sections.push("Jadwal hari ini: kosong (waktunya atur ritme santai).");
  }

  if (urgentTasks.length > 0) {
    const shown = urgentTasks.slice(0, 5);
    const lines = shown.map((t) => {
      const subj = t.subjectName ? `[${t.subjectName}] ` : "";
      return `• ${t.statusLabel}: ${subj}${t.title}`;
    });
    if (urgentTasks.length > shown.length) {
      lines.push(`• +${urgentTasks.length - shown.length} tugas lainnya`);
    }
    sections.push(`Tugas mendesak:\n${lines.join("\n")}`);
  }

  if (pendingHabits.length > 0) {
    const sampleNames = pendingHabits
      .slice(0, 3)
      .map((h) => h.title)
      .join(", ");
    const suffix = pendingHabits.length > 3 ? ", dll." : "";
    sections.push(
      `Habit hari ini (${pendingHabits.length}): ${sampleNames}${suffix}.`
    );
  }

  if (
    schedules.length === 0 &&
    urgentTasks.length === 0 &&
    pendingHabits.length === 0
  ) {
    const calmBody =
      "Pagi! Hari ini jadwal dan tugas masih kosong. Nikmati pagi yang tenang atau buka Lumo untuk mulai merencanakan hari.";
    return {
      title,
      body: calmBody,
      telegramText: calmBody,
      targetUrl: "/",
    };
  }

  const body = sections.join("\n\n");
  return {
    title,
    body,
    telegramText: body,
    targetUrl: "/",
  };
}
