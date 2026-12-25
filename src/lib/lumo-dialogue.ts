import { formatRupiah } from "@/lib/date-wib";

export type LumoExpression =
  | "IDLE"
  | "HAPPY"
  | "SLEEPY"
  | "THINKING"
  | "BRIEFING";

export interface LumoDialogueInput {
  wibHour: number;
  pendingTaskCount: number;
  completedHabitsToday: number;
  totalHabitsToday: number;
  safeRemainingExpense: number;
  hasFinanceBasis?: boolean;
}

export function buildLumoDialogue(input: LumoDialogueInput): {
  expression: LumoExpression;
  message: string;
} {
  const {
    wibHour,
    pendingTaskCount,
    completedHabitsToday,
    totalHabitsToday,
    safeRemainingExpense,
    hasFinanceBasis = true,
  } = input;

  const financeSentence = hasFinanceBasis
    ? `Sisa batas jajan aman bulan ini masih ${formatRupiah(safeRemainingExpense)}.`
    : "Yuk catat uang saku pertamamu biar batas jajan aman bisa dihitung.";

  if (
    totalHabitsToday > 0 &&
    completedHabitsToday === totalHabitsToday &&
    pendingTaskCount === 0
  ) {
    return {
      expression: "HAPPY",
      message:
        "Semua habit hari ini beres dan tugas aman! Waktunya istirahat atau santai sebentar tanpa rasa bersalah.",
    };
  }

  if (totalHabitsToday > 0 && completedHabitsToday === totalHabitsToday) {
    return {
      expression: "HAPPY",
      message: `Mantap, semua ${totalHabitsToday} habit hari ini sudah tuntas! Tinggal ${pendingTaskCount} tugas lagi yang menunggu.`,
    };
  }

  if (wibHour >= 22 || wibHour < 5) {
    return {
      expression: "SLEEPY",
      message:
        "Sudah larut malam nih. Kalau ada yang belum selesai hari ini, tidak apa-apa—besok kita lanjut pelan-pelan lagi.",
    };
  }

  if (pendingTaskCount > 0) {
    const remainingHabits = Math.max(0, totalHabitsToday - completedHabitsToday);
    const habitHint =
      remainingHabits > 0
        ? ` dan ${remainingHabits} habit masih terbuka`
        : "";
    return {
      expression: "IDLE",
      message: `Ada ${pendingTaskCount} tugas terdekat${habitHint}. ${financeSentence}`,
    };
  }

  return {
    expression: "IDLE",
    message: hasFinanceBasis
      ? `Hari ini terasa lapang! Sisa batas jajan amanmu ${formatRupiah(safeRemainingExpense)}. Mau mulai fokus sebentar?`
      : "Hari ini terasa lapang! Yuk catat uang saku pertamamu atau tambah jadwal biar Lumo makin membantu.",
  };
}
