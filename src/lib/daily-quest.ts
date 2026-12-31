export type DailyQuestType =
  | "HABIT_BOOST"
  | "TASK_FOCUS"
  | "NORMAL"
  | "BONUS_DOUBLE_XP"
  | "RELAX_PASS";

export interface QuestCandidateHabit {
  id: string;
  title: string;
  allowQuestModifier: boolean;
  isActive?: boolean;
}

export interface QuestCandidateTask {
  id: string;
  title: string;
  dueDate: Date | string;
  isPinned?: boolean;
  isCompleted?: boolean;
}

export interface GeneratedDailyQuest {
  dateKey: string;
  questKey: string;
  questType: DailyQuestType;
  title: string;
  description: string;
  bonusXp: number;
  targetHabitId: string | null;
  targetHabitTitle: string | null;
  targetTaskId: string | null;
  targetTaskTitle: string | null;
  eligibleHabits: Array<{ id: string; title: string }>;
}

/**
 * Deterministic 32-bit FNV-1a hash from a string seed (0 AI tokens, stable per WIB dateKey).
 */
function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function buildHabitBoostCopy(habitTitle: string): {
  title: string;
  description: string;
} {
  const lower = habitTitle.toLowerCase();

  if (
    lower.includes("olahraga") ||
    lower.includes("lari") ||
    lower.includes("workout") ||
    lower.includes("senam") ||
    lower.includes("jalan")
  ) {
    return {
      title: `Boost: ${habitTitle}`,
      description:
        "Tambah durasi jadi 30 menit (2× lipat) hari ini kalau badan lagi fit!",
    };
  }

  if (lower.includes("baca") || lower.includes("buku")) {
    return {
      title: `Boost: ${habitTitle}`,
      description: "Baca sedikit lebih jauh: 7+ halaman hari ini!",
    };
  }

  if (
    lower.includes("latihan") ||
    lower.includes("soal") ||
    lower.includes("materi") ||
    lower.includes("belajar")
  ) {
    return {
      title: `Boost: ${habitTitle}`,
      description: "Kerjakan 1 ronde ekstra atau 25 menit fokus hari ini!",
    };
  }

  if (
    lower.includes("pengeluaran") ||
    lower.includes("saldo") ||
    lower.includes("uang") ||
    lower.includes("keuangan") ||
    lower.includes("nabung")
  ) {
    return {
      title: `Boost: ${habitTitle}`,
      description: "Cek saldo & rapikan catatan minggu ini sebentar!",
    };
  }

  return {
    title: `Boost: ${habitTitle}`,
    description:
      "Selesaikan dengan ekstra fokus hari ini untuk klaim +20 XP bonus!",
  };
}

function toTimestamp(val: Date | string): number {
  return val instanceof Date ? val.getTime() : new Date(val).getTime();
}

export function generateDailyQuest(params: {
  dateKey: string;
  habits: QuestCandidateHabit[];
  activeTasks: QuestCandidateTask[];
}): GeneratedDailyQuest {
  const { dateKey, habits, activeTasks } = params;

  const eligibleHabits = habits.filter(
    (h) => (h.isActive ?? true) && h.allowQuestModifier === true
  );

  const pendingTasks = activeTasks
    .filter((t) => !t.isCompleted)
    .slice()
    .sort((a, b) => {
      const dueDiff = toTimestamp(a.dueDate) - toTimestamp(b.dueDate);
      if (dueDiff !== 0) return dueDiff;
      if (Boolean(a.isPinned) !== Boolean(b.isPinned)) {
        return a.isPinned ? -1 : 1;
      }
      return a.title.localeCompare(b.title);
    });

  const baseHash = hashSeed(`lumo-quest:${dateKey}`);
  const roll = baseHash % 100; // 0..99
  const pickIndex = hashSeed(`lumo-pick:${dateKey}`);

  const makeNormal = (): GeneratedDailyQuest => ({
    dateKey,
    questKey: `${dateKey}:NORMAL`,
    questType: "NORMAL",
    title: "Hari Normal",
    description:
      "Cukup jaga ritme inti seperti biasa, santai saja tanpa beban tambahan.",
    bonusXp: 0,
    targetHabitId: null,
    targetHabitTitle: null,
    targetTaskId: null,
    targetTaskTitle: null,
    eligibleHabits: eligibleHabits.map((h) => ({ id: h.id, title: h.title })),
  });

  const makeHabitBoost = (): GeneratedDailyQuest | null => {
    if (eligibleHabits.length === 0) return null;
    const habit = eligibleHabits[pickIndex % eligibleHabits.length];
    const copy = buildHabitBoostCopy(habit.title);
    return {
      dateKey,
      questKey: `${dateKey}:HABIT_BOOST:${habit.id}`,
      questType: "HABIT_BOOST",
      title: copy.title,
      description: copy.description,
      bonusXp: 20,
      targetHabitId: habit.id,
      targetHabitTitle: habit.title,
      targetTaskId: null,
      targetTaskTitle: null,
      eligibleHabits: eligibleHabits.map((h) => ({ id: h.id, title: h.title })),
    };
  };

  const makeTaskFocus = (): GeneratedDailyQuest | null => {
    if (pendingTasks.length === 0) return null;
    const task = pendingTasks[0];
    return {
      dateKey,
      questKey: `${dateKey}:TASK_FOCUS:${task.id}`,
      questType: "TASK_FOCUS",
      title: "Quest Anti-Tunda",
      description: `Selesaikan sekarang: ${task.title}`,
      bonusXp: 25,
      targetHabitId: null,
      targetHabitTitle: null,
      targetTaskId: task.id,
      targetTaskTitle: task.title,
      eligibleHabits: eligibleHabits.map((h) => ({ id: h.id, title: h.title })),
    };
  };

  const makeBonusDoubleXp = (): GeneratedDailyQuest => ({
    dateKey,
    questKey: `${dateKey}:BONUS_DOUBLE_XP`,
    questType: "BONUS_DOUBLE_XP",
    title: "Bonus Cahaya",
    description:
      "Klaim +25 XP ekstra setelah minimal 1 habit inti selesai hari ini!",
    bonusXp: 25,
    targetHabitId: null,
    targetHabitTitle: null,
    targetTaskId: null,
    targetTaskTitle: null,
    eligibleHabits: eligibleHabits.map((h) => ({ id: h.id, title: h.title })),
  });

  const makeRelaxPass = (): GeneratedDailyQuest | null => {
    if (eligibleHabits.length === 0) return null;
    return {
      dateKey,
      questKey: `${dateKey}:RELAX_PASS`,
      questType: "RELAX_PASS",
      title: "Hari Santai",
      description:
        "Kamu boleh membebaskan 1 habit fleksibel pilihanmu hari ini tanpa merasa bersalah!",
      bonusXp: 10,
      targetHabitId: null,
      targetHabitTitle: null,
      targetTaskId: null,
      targetTaskTitle: null,
      eligibleHabits: eligibleHabits.map((h) => ({ id: h.id, title: h.title })),
    };
  };

  // Weighted deterministic roll (0..99)
  if (roll <= 34) {
    return makeHabitBoost() ?? makeTaskFocus() ?? makeNormal();
  }
  if (roll <= 64) {
    return makeTaskFocus() ?? makeHabitBoost() ?? makeNormal();
  }
  if (roll <= 84) {
    return makeNormal();
  }

  // 85..99 alternates deterministically between BONUS_DOUBLE_XP and RELAX_PASS
  if ((baseHash >>> 1) % 2 === 0) {
    return makeRelaxPass() ?? makeBonusDoubleXp();
  }
  return makeBonusDoubleXp();
}
