export const LIGHT_JAR_MAX_ORBS = 48;

export type OrbCategoryKey =
  | "spiritual"
  | "study"
  | "health"
  | "finance"
  | "general";

export interface OrbCategoryStyle {
  key: OrbCategoryKey;
  label: string;
  color: string;
  glowColor: string;
}

export const ORB_CATEGORY_STYLES: Record<OrbCategoryKey, OrbCategoryStyle> = {
  spiritual: {
    key: "spiritual",
    label: "Ibadah",
    color: "#E09F3E",
    glowColor: "rgba(240, 168, 72, 0.52)",
  },
  study: {
    key: "study",
    label: "Belajar",
    color: "#5C809E",
    glowColor: "rgba(116, 152, 184, 0.48)",
  },
  health: {
    key: "health",
    label: "Gerak",
    color: "#529B7B",
    glowColor: "rgba(82, 183, 136, 0.48)",
  },
  finance: {
    key: "finance",
    label: "Keuangan",
    color: "#D98A2B",
    glowColor: "rgba(235, 160, 74, 0.48)",
  },
  general: {
    key: "general",
    label: "Kebiasaan",
    color: "#D86A4C",
    glowColor: "rgba(229, 130, 103, 0.5)",
  },
};

export interface LightJarOrbActivity {
  id: string;
  habitTitle: string;
  habitType: "BOOLEAN" | "COUNTER";
  dateKey: string;
  isToday: boolean;
}

export interface LightJarOrb {
  id: string;
  label: string;
  categoryKey: OrbCategoryKey;
  color: string;
  glowColor: string;
  radius: number;
  isToday: boolean;
  isTest?: boolean;
}

export interface LightJarCategoryCount {
  key: OrbCategoryKey;
  label: string;
  color: string;
  count: number;
}

export interface LightJarOrbsSummary {
  orbs: LightJarOrb[];
  totalCompletions: number;
  overflowCount: number;
  todayCount: number;
  categoryCounts: LightJarCategoryCount[];
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function classifyHabitOrbCategory(title: string): OrbCategoryStyle {
  const lower = title.toLowerCase();

  if (
    lower.includes("salat") ||
    lower.includes("sholat") ||
    lower.includes("ibadah") ||
    lower.includes("quran") ||
    lower.includes("tadarus") ||
    lower.includes("dzikir") ||
    lower.includes("doa")
  ) {
    return ORB_CATEGORY_STYLES.spiritual;
  }

  if (
    lower.includes("baca") ||
    lower.includes("buku") ||
    lower.includes("latihan") ||
    lower.includes("belajar") ||
    lower.includes("soal") ||
    lower.includes("materi") ||
    lower.includes("tugas")
  ) {
    return ORB_CATEGORY_STYLES.study;
  }

  if (
    lower.includes("olahraga") ||
    lower.includes("lari") ||
    lower.includes("jalan") ||
    lower.includes("senam") ||
    lower.includes("workout") ||
    lower.includes("air") ||
    lower.includes("minum") ||
    lower.includes("tidur")
  ) {
    return ORB_CATEGORY_STYLES.health;
  }

  if (
    lower.includes("uang") ||
    lower.includes("pengeluaran") ||
    lower.includes("saldo") ||
    lower.includes("keuangan") ||
    lower.includes("nabung") ||
    lower.includes("tabung") ||
    lower.includes("jajan")
  ) {
    return ORB_CATEGORY_STYLES.finance;
  }

  return ORB_CATEGORY_STYLES.general;
}

/**
 * Maps habit completions into physics orbs capped safely for smooth 60fps Android rendering.
 * Today's orbs are prioritized first, followed by newest dateKeys.
 */
export function buildLightJarOrbs(
  activities: LightJarOrbActivity[],
  maxOrbs: number = LIGHT_JAR_MAX_ORBS
): LightJarOrbsSummary {
  const safeCap = Number.isFinite(maxOrbs)
    ? Math.max(0, Math.min(LIGHT_JAR_MAX_ORBS, Math.floor(maxOrbs)))
    : LIGHT_JAR_MAX_ORBS;

  if (activities.length === 0 || safeCap === 0) {
    return {
      orbs: [],
      totalCompletions: activities.length,
      overflowCount: activities.length,
      todayCount: 0,
      categoryCounts: [],
    };
  }

  const sorted = activities.slice().sort((a, b) => {
    if (a.isToday !== b.isToday) return a.isToday ? -1 : 1;
    if (a.dateKey !== b.dateKey) return a.dateKey > b.dateKey ? -1 : 1;
    return a.id.localeCompare(b.id);
  });

  const selected = sorted.slice(0, safeCap);
  const categoryMap = new Map<OrbCategoryKey, LightJarCategoryCount>();
  let todayCount = 0;

  const orbs: LightJarOrb[] = selected.map((act) => {
    const style = classifyHabitOrbCategory(act.habitTitle);
    const seed = hashString(act.id);
    const baseRadius = 10.5 + (seed % 4) * 0.85; // 10.5 .. 13.05
    const radius = act.isToday ? Math.min(14.5, baseRadius + 1.2) : baseRadius;

    if (act.isToday) todayCount += 1;

    const existing = categoryMap.get(style.key);
    if (existing) {
      existing.count += 1;
    } else {
      categoryMap.set(style.key, {
        key: style.key,
        label: style.label,
        color: style.color,
        count: 1,
      });
    }

    return {
      id: act.id,
      label: act.habitTitle,
      categoryKey: style.key,
      color: style.color,
      glowColor: style.glowColor,
      radius: Math.round(radius * 10) / 10,
      isToday: act.isToday,
    };
  });

  const categoryCounts = Array.from(categoryMap.values()).sort(
    (a, b) => b.count - a.count
  );

  return {
    orbs,
    totalCompletions: activities.length,
    overflowCount: Math.max(0, activities.length - orbs.length),
    todayCount,
    categoryCounts,
  };
}

export interface CardTiltInput {
  px?: number;
  py?: number;
  beta?: number | null;
  gamma?: number | null;
  maxDeg?: number;
}

export interface CardTiltState {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
  foilAngle: number;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

/**
 * Computes clamped 3D card tilt and holographic glare coordinates.
 * Safe against NaN, Infinity, or missing inputs.
 */
export function computeCardTilt(input: CardTiltInput): CardTiltState {
  const maxDeg =
    typeof input.maxDeg === "number" &&
    Number.isFinite(input.maxDeg) &&
    input.maxDeg > 0
      ? Math.min(24, input.maxDeg)
      : 14;

  const hasGyro =
    typeof input.beta === "number" &&
    Number.isFinite(input.beta) &&
    typeof input.gamma === "number" &&
    Number.isFinite(input.gamma);

  let nx = 0.5;
  let ny = 0.5;

  if (hasGyro) {
    // Comfortable phone tilt centered at beta=45deg, gamma=0deg
    nx = clamp(0.5 + (input.gamma as number) / 56, 0, 1);
    ny = clamp(0.5 + ((input.beta as number) - 45) / 56, 0, 1);
  } else {
    const rawPx = input.px;
    const rawPy = input.py;
    if (typeof rawPx === "number" && Number.isFinite(rawPx)) {
      nx = clamp(rawPx, 0, 1);
    }
    if (typeof rawPy === "number" && Number.isFinite(rawPy)) {
      ny = clamp(rawPy, 0, 1);
    }
  }

  const rotateY = round2(clamp((nx - 0.5) * 2 * maxDeg, -maxDeg, maxDeg));
  const rotateX = round2(clamp((0.5 - ny) * 2 * maxDeg, -maxDeg, maxDeg));
  const glareX = round2(nx * 100);
  const glareY = round2(ny * 100);
  const foilAngle = round2(115 + (nx - 0.5) * 44 + (ny - 0.5) * 24);

  return { rotateX, rotateY, glareX, glareY, foilAngle };
}

function addDaysUtc(dateKey: string, delta: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + delta, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

/**
 * Computes longest consecutive-day streak from unique completed WIB dateKeys ("YYYY-MM-DD").
 */
export function computeBestHabitStreak(dateKeys: string[]): number {
  const unique = Array.from(
    new Set(dateKeys.filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k)))
  ).sort();

  if (unique.length === 0) return 0;

  let best = 1;
  let current = 1;

  for (let i = 1; i < unique.length; i++) {
    if (addDaysUtc(unique[i - 1], 1) === unique[i]) {
      current += 1;
      if (current > best) best = current;
    } else {
      current = 1;
    }
  }

  return best;
}

export type AchievementRarity = "Biasa" | "Langka" | "Epik" | "Legendaris";

export type AchievementEmblem =
  | "Sprout"
  | "MoonStar"
  | "Flame"
  | "Compass"
  | "CheckCircle2"
  | "Wallet"
  | "Sparkles"
  | "FlaskConical";

export interface AchievementStatsInput {
  level: number;
  totalXp: number;
  totalHabitCompletions: number;
  fullCounterHabitDays: number;
  bestHabitStreak: number;
  completedQuestsCount: number;
  completedTasksCount: number;
  financeTxnCount: number;
  basisDana: number;
  expenseLimitPct: number;
  expenseUsedPctOfBasis: number;
}

export interface AchievementCard {
  id: string;
  title: string;
  subtitle: string;
  rarity: AchievementRarity;
  unlocked: boolean;
  progressCurrent: number;
  progressTarget: number;
  progressLabel: string;
  emblem: AchievementEmblem;
  requirementText: string;
  flavorQuote: string;
}

/**
 * Evaluates 8 collectible holographic achievement cards from live read-only DB metrics.
 */
export function evaluateAchievementCards(
  stats: AchievementStatsInput
): AchievementCard[] {
  const safeLevel = Math.max(1, Math.floor(stats.level || 1));
  const safeHabits = Math.max(0, Math.floor(stats.totalHabitCompletions || 0));
  const safeCounterDays = Math.max(0, Math.floor(stats.fullCounterHabitDays || 0));
  const safeStreak = Math.max(0, Math.floor(stats.bestHabitStreak || 0));
  const safeQuests = Math.max(0, Math.floor(stats.completedQuestsCount || 0));
  const safeTasks = Math.max(0, Math.floor(stats.completedTasksCount || 0));
  const safeTxns = Math.max(0, Math.floor(stats.financeTxnCount || 0));
  const safeLimitPct = Math.max(1, stats.expenseLimitPct || 80);
  const safeUsedPct = Math.max(0, stats.expenseUsedPctOfBasis || 0);

  const firstSeedUnlocked = safeHabits >= 1;
  const counterUnlocked = safeCounterDays >= 1;
  const streakUnlocked = safeStreak >= 3;
  const questUnlocked = safeQuests >= 1;
  const taskUnlocked = safeTasks >= 5;
  const financeUnlocked =
    safeTxns >= 3 && stats.basisDana > 0 && safeUsedPct <= safeLimitPct;
  const levelUnlocked = safeLevel >= 3;

  return [
    {
      id: "first-seed",
      title: "Benih Pertama",
      subtitle: "Langkah kecil yang nyata",
      rarity: "Biasa",
      unlocked: firstSeedUnlocked,
      progressCurrent: Math.min(1, safeHabits),
      progressTarget: 1,
      progressLabel: firstSeedUnlocked ? "1/1 habit" : "0/1 habit",
      emblem: "Sprout",
      requirementText: "Selesaikan minimal 1 habit harian.",
      flavorQuote:
        "Setiap hutan tenang selalu dimulai dari satu tunas kecil yang disiram hari ini.",
    },
    {
      id: "five-times-keeper",
      title: "Penjaga Lima Waktu",
      subtitle: "Penuh dari subuh ke isya",
      rarity: "Epik",
      unlocked: counterUnlocked,
      progressCurrent: Math.min(1, safeCounterDays),
      progressTarget: 1,
      progressLabel: counterUnlocked
        ? `${safeCounterDays} hari penuh`
        : "0/1 hari penuh",
      emblem: "MoonStar",
      requirementText:
        "Tuntaskan habit bertarget penuh (mis. Salat 5/5) minimal 1 hari.",
      flavorQuote:
        "Ketika hari terasa sibuk, menjaga ritme ibadah jadi jangkar paling teduh.",
    },
    {
      id: "consistency-flame",
      title: "Api Konsistensi",
      subtitle: "Tiga hari tak terputus",
      rarity: "Langka",
      unlocked: streakUnlocked,
      progressCurrent: Math.min(3, safeStreak),
      progressTarget: 3,
      progressLabel: `${Math.min(3, safeStreak)}/3 hari`,
      emblem: "Flame",
      requirementText: "Pertahankan streak habit minimal 3 hari berturut-turut.",
      flavorQuote:
        "Bukan soal sempurna setiap jam, tapi kembali menyalakan api kecil esok pagi.",
    },
    {
      id: "quest-hunter",
      title: "Pemburu Quest",
      subtitle: "Berani ambil bonus harian",
      rarity: "Langka",
      unlocked: questUnlocked,
      progressCurrent: Math.min(1, safeQuests),
      progressTarget: 1,
      progressLabel: questUnlocked
        ? `${safeQuests} quest tuntas`
        : "0/1 quest",
      emblem: "Compass",
      requirementText: "Selesaikan minimal 1 Daily Quest dari Lumo.",
      flavorQuote:
        "Tantangan kecil membuat hari biasa terasa seperti petualangan singkat.",
    },
    {
      id: "task-conqueror",
      title: "Penakluk Tugas",
      subtitle: "Lima PR resmi selesai",
      rarity: "Biasa",
      unlocked: taskUnlocked,
      progressCurrent: Math.min(5, safeTasks),
      progressTarget: 5,
      progressLabel: `${Math.min(5, safeTasks)}/5 tugas`,
      emblem: "CheckCircle2",
      requirementText: "Selesaikan minimal 5 tugas akademik di Lumo.",
      flavorQuote:
        "Satu centang tugas yang selesai hari ini menghemat banyak cemas malam nanti.",
    },
    {
      id: "finance-8020",
      title: "Pengatur 80/20",
      subtitle: "Jajan terkendali, hati tenang",
      rarity: "Epik",
      unlocked: financeUnlocked,
      progressCurrent: financeUnlocked ? 3 : Math.min(2, safeTxns),
      progressTarget: 3,
      progressLabel: financeUnlocked
        ? `${Math.round(safeUsedPct)}% / ${safeLimitPct}%`
        : safeTxns < 3
        ? `${safeTxns}/3 catatan`
        : `Melebihi ${safeLimitPct}%`,
      emblem: "Wallet",
      requirementText: `Catat min. 3 transaksi dan jaga pengeluaran ≤ ${safeLimitPct}% batas dana.`,
      flavorQuote:
        "Bukan pelit pada diri sendiri—hanya memberi ruang bagi mimpi besarmu di depan.",
    },
    {
      id: "level-up-light",
      title: "Cahaya Naik Level",
      subtitle: "Sinar Lumo kian terang",
      rarity: "Legendaris",
      unlocked: levelUnlocked,
      progressCurrent: Math.min(3, safeLevel),
      progressTarget: 3,
      progressLabel: `Lv. ${safeLevel}/3`,
      emblem: "Sparkles",
      requirementText: "Capai Level 3 melalui XP tugas, habit, fokus & quest.",
      flavorQuote:
        "Kamu dan Lumo tumbuh bersama. Pelan-pelan tapi pasti, cahayamu terasa jauh lebih hangat.",
    },
    {
      id: "lab-explorer",
      title: "Penjelajah Lab",
      subtitle: "Berani mencoba ide baru",
      rarity: "Biasa",
      unlocked: true,
      progressCurrent: 1,
      progressTarget: 1,
      progressLabel: "Terbuka",
      emblem: "FlaskConical",
      requirementText: "Kunjungi ruang eksperimen Lab Lumo.",
      flavorQuote:
        "Selamat datang di bengkel kecil kita! Coba miringkan kartu ini pelan-pelan.",
    },
  ];
}
