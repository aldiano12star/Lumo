export const MINIGAME_STORAGE_KEY = "lumo:lab:minigame:v1";
export const MINIGAME_DURATION_SEC = 60;

export type MiniGameMode = "vocab_sprint" | "formula_blitz";

export interface MiniGameQuestion {
  id: string;
  badge: string;
  prompt: string;
  options: [string, string, string, string];
  correctAnswer: string;
}

export interface MiniGameHighScores {
  bestVocabScore: number;
  bestFormulaScore: number;
  totalGamesPlayed: number;
  lastPlayedAtIso: string | null;
}

export const DEFAULT_MINIGAME_SCORES: MiniGameHighScores = {
  bestVocabScore: 0,
  bestFormulaScore: 0,
  totalGamesPlayed: 0,
  lastPlayedAtIso: null,
};

interface VocabEntry {
  id: string;
  badge: string;
  prompt: string;
  answer: string;
  distractors: [string, string, string];
}

// 24 curated English + Javanese study vocab entries
export const VOCAB_QUESTION_BANK: readonly VocabEntry[] = [
  // English Academic (12)
  { id: "en-1", badge: "English", prompt: "Arti dari 'resilient'?", answer: "Tangguh / cepat pulih", distractors: ["Mudah menyerah", "Sangat lambat", "Kurang teliti"] },
  { id: "en-2", badge: "English", prompt: "Arti dari 'mitigate'?", answer: "Mengurangi dampak buruk", distractors: ["Memperbesar risiko", "Menunda keputusan", "Mengabaikan masalah"] },
  { id: "en-3", badge: "English", prompt: "Arti dari 'pragmatic'?", answer: "Praktis & realistis", distractors: ["Penuh khayalan", "Sulit dipahami", "Terlalu emosional"] },
  { id: "en-4", badge: "English", prompt: "Arti dari 'cohesive'?", answer: "Padu & saling menyatu", distractors: ["Terpecah belah", "Acak-acakan", "Sangat singkat"] },
  { id: "en-5", badge: "English", prompt: "Arti dari 'concise'?", answer: "Ringkas & padat", distractors: ["Bertele-tele", "Samar-samar", "Berisik"] },
  { id: "en-6", badge: "English", prompt: "Arti dari 'inevitable'?", answer: "Tak terelakkan", distractors: ["Bisa dibatalkan", "Sangat jarang", "Mungkin keliru"] },
  { id: "en-7", badge: "English", prompt: "Arti dari 'fluctuate'?", answer: "Naik-turun berubah", distractors: ["Diam membeku", "Lurus konstan", "Hilang total"] },
  { id: "en-8", badge: "English", prompt: "Arti dari 'diligent'?", answer: "Rajin & tekun", distractors: ["Ceroboh", "Suka menunda", "Terburu-buru"] },
  { id: "en-9", badge: "English", prompt: "Arti dari 'ambiguous'?", answer: "Bermakna ganda / ambigu", distractors: ["Sangat tegas", "Mudah ditebak", "Terbukti sah"] },
  { id: "en-10", badge: "English", prompt: "Arti dari 'leverage'?", answer: "Memanfaatkan keunggulan", distractors: ["Menghapus jejak", "Membatasi akses", "Menolak saran"] },
  { id: "en-11", badge: "English", prompt: "Arti dari 'coherent'?", answer: "Masuk akal & runtut", distractors: ["Membingungkan", "Terputus-putus", "Kuno"] },
  { id: "en-12", badge: "English", prompt: "Arti dari 'sustainable'?", answer: "Berkelanjutan", distractors: ["Sekali pakai", "Berbahaya", "Sementara"] },
  // Bahasa Jawa (12)
  { id: "jw-1", badge: "B. Jawa", prompt: "Krama Inggil dari 'mangan'?", answer: "Dhahar", distractors: ["Sare", "Tindak", "Ngendika"] },
  { id: "jw-2", badge: "B. Jawa", prompt: "Krama Inggil dari 'turu'?", answer: "Sare", distractors: ["Wungu", "Siram", "Mriksani"] },
  { id: "jw-3", badge: "B. Jawa", prompt: "Krama Inggil dari 'lunga'?", answer: "Tindak", distractors: ["Rawuh", "Kondur", "Lenggahan"] },
  { id: "jw-4", badge: "B. Jawa", prompt: "Krama Inggil dari 'ngomong'?", answer: "Ngendika", distractors: ["Mirengaken", "Dhahar", "Nyuwun"] },
  { id: "jw-5", badge: "B. Jawa", prompt: "Krama Inggil dari 'mulih'?", answer: "Kondur", distractors: ["Rawuh", "Tindak", "Sare"] },
  { id: "jw-6", badge: "B. Jawa", prompt: "Krama Inggil dari 'teka'?", answer: "Rawuh", distractors: ["Kondur", "Siram", "Tindak"] },
  { id: "jw-7", badge: "B. Jawa", prompt: "Krama Inggil dari 'adus'?", answer: "Siram", distractors: ["Sare", "Dhahar", "Wungu"] },
  { id: "jw-8", badge: "B. Jawa", prompt: "Krama Inggil dari 'tangi'?", answer: "Wungu", distractors: ["Sare", "Mriksani", "Mundhut"] },
  { id: "jw-9", badge: "B. Jawa", prompt: "Krama Inggil dari 'tuku'?", answer: "Mundhut", distractors: ["Maringi", "Nyerat", "Maos"] },
  { id: "jw-10", badge: "B. Jawa", prompt: "Krama Inggil dari 'maca'?", answer: "Maos", distractors: ["Nyerat", "Mriksani", "Kondur"] },
  { id: "jw-11", badge: "B. Jawa", prompt: "Krama Inggil dari 'nulis'?", answer: "Nyerat", distractors: ["Maos", "Ngendika", "Dhahar"] },
  { id: "jw-12", badge: "B. Jawa", prompt: "Krama Inggil dari 'omah'?", answer: "Dalem", distractors: ["Tindak", "Sare", "Rawuh"] },
] as const;

const STATIC_FORMULA_BANK: readonly VocabEntry[] = [
  { id: "fm-1", badge: "Trig", prompt: "Nilai sin 30°?", answer: "1/2", distractors: ["√3/2", "√2/2", "1"] },
  { id: "fm-2", badge: "Trig", prompt: "Nilai cos 60°?", answer: "1/2", distractors: ["0", "√3/2", "1"] },
  { id: "fm-3", badge: "Trig", prompt: "Nilai tan 45°?", answer: "1", distractors: ["0", "1/2", "√3"] },
  { id: "fm-4", badge: "Trig", prompt: "sin²x + cos²x = ?", answer: "1", distractors: ["0", "2", "tan x"] },
  { id: "fm-5", badge: "Trig", prompt: "Nilai sin 90°?", answer: "1", distractors: ["0", "1/2", "√2/2"] },
  { id: "fm-6", badge: "Trig", prompt: "Nilai cos 0°?", answer: "1", distractors: ["0", "-1", "1/2"] },
  { id: "fm-7", badge: "Trig", prompt: "Nilai sin 45°?", answer: "√2/2", distractors: ["1/2", "√3/2", "1"] },
  { id: "fm-8", badge: "Fungsi", prompt: "(f ∘ g)(x) artinya?", answer: "f(g(x))", distractors: ["g(f(x))", "f(x) + g(x)", "f(x) × g(x)"] },
  { id: "fm-9", badge: "Fungsi", prompt: "Grafik f(x) & f⁻¹(x) simetris di?", answer: "y = x", distractors: ["Sumbu x", "Sumbu y", "y = -x"] },
  { id: "fm-10", badge: "Lingkaran", prompt: "Sudut Pusat vs Sudut Keliling?", answer: "2 × Keliling", distractors: ["Sama besar", "1/2 × Keliling", "3 × Keliling"] },
] as const;

function shuffleOptions(
  correct: string,
  distractors: [string, string, string]
): [string, string, string, string] {
  const arr = [correct, ...distractors];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr as [string, string, string, string];
}

export function generateMiniGameQuestion(
  mode: MiniGameMode,
  prevQuestionId?: string | null
): MiniGameQuestion {
  if (mode === "vocab_sprint") {
    const pool = VOCAB_QUESTION_BANK.filter((q) => q.id !== prevQuestionId);
    const pick = pool[Math.floor(Math.random() * pool.length)] ?? VOCAB_QUESTION_BANK[0];
    return {
      id: pick.id,
      badge: pick.badge,
      prompt: pick.prompt,
      correctAnswer: pick.answer,
      options: shuffleOptions(pick.answer, pick.distractors),
    };
  }

  // Formula blitz: mix static trig/function questions + dynamic mental math
  const useMentalMath = Math.random() < 0.4;
  if (useMentalMath) {
    const a = 6 + Math.floor(Math.random() * 14);
    const b = 3 + Math.floor(Math.random() * 9);
    const isMul = Math.random() < 0.55;
    const ans = isMul ? a * b : a + b * 2;
    const prompt = isMul ? `${a} × ${b} = ?` : `${a} + 2 × ${b} = ?`;
    const d1 = String(ans + 2);
    const d2 = String(Math.max(1, ans - 3));
    const d3 = String(ans + 5);
    return {
      id: `math-${Date.now()}-${a}-${b}`,
      badge: "Hitung Cepat",
      prompt,
      correctAnswer: String(ans),
      options: shuffleOptions(String(ans), [d1, d2, d3]),
    };
  }

  const pool = STATIC_FORMULA_BANK.filter((q) => q.id !== prevQuestionId);
  const pick = pool[Math.floor(Math.random() * pool.length)] ?? STATIC_FORMULA_BANK[0];
  return {
    id: pick.id,
    badge: pick.badge,
    prompt: pick.prompt,
    correctAnswer: pick.answer,
    options: shuffleOptions(pick.answer, pick.distractors),
  };
}

/**
 * Deterministic scoring: +10 base + combo bonus (+5 per 3 streak, capped at +20).
 */
export function computeMiniGameAnswerScore(
  isCorrect: boolean,
  currentStreak: number
): { pointsAdded: number; nextStreak: number; comboBonus: number } {
  if (!isCorrect) {
    return { pointsAdded: 0, nextStreak: 0, comboBonus: 0 };
  }
  const safeStreak = Math.max(0, Math.floor(currentStreak || 0));
  const nextStreak = safeStreak + 1;
  const comboTier = Math.floor(nextStreak / 3);
  const comboBonus = Math.min(20, comboTier * 5);
  return {
    pointsAdded: 10 + comboBonus,
    nextStreak,
    comboBonus,
  };
}

function nonNegInt(val: unknown): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.floor(val));
}

export function normalizeMiniGameScores(raw: unknown): MiniGameHighScores {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_MINIGAME_SCORES };
  }
  const obj = raw as Record<string, unknown>;
  return {
    bestVocabScore: nonNegInt(obj.bestVocabScore),
    bestFormulaScore: nonNegInt(obj.bestFormulaScore),
    totalGamesPlayed: nonNegInt(obj.totalGamesPlayed),
    lastPlayedAtIso:
      typeof obj.lastPlayedAtIso === "string" ? obj.lastPlayedAtIso : null,
  };
}

export function loadMiniGameScores(): MiniGameHighScores {
  if (typeof window === "undefined") return { ...DEFAULT_MINIGAME_SCORES };
  try {
    const raw = window.localStorage.getItem(MINIGAME_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_MINIGAME_SCORES };
    return normalizeMiniGameScores(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_MINIGAME_SCORES };
  }
}

export function saveMiniGameScores(scores: MiniGameHighScores): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MINIGAME_STORAGE_KEY, JSON.stringify(scores));
  } catch {
    // Ignore storage issues
  }
}
