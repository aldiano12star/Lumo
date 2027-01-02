export const LIGHT_JAR_MAX_ORBS = 48;
export const SECRETS_STORAGE_KEY = "lumo:secrets:v1";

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
    const baseRadius = 10.5 + (seed % 4) * 0.85;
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

// Local persistent flags for client-discovered secret unlocks (zero DB changes)
export interface SecretUnlockFlags {
  alpha: boolean;
  beta: boolean;
}

export function loadSecretFlags(): SecretUnlockFlags {
  if (typeof window === "undefined") {
    return { alpha: false, beta: false };
  }
  try {
    const raw = window.localStorage.getItem(SECRETS_STORAGE_KEY);
    if (!raw) return { alpha: false, beta: false };
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      alpha: Boolean(parsed?.alpha),
      beta: Boolean(parsed?.beta),
    };
  } catch {
    return { alpha: false, beta: false };
  }
}

export function recordSecretFlag(key: keyof SecretUnlockFlags): void {
  if (typeof window === "undefined") return;
  try {
    const current = loadSecretFlags();
    if (current[key]) return;
    window.localStorage.setItem(
      SECRETS_STORAGE_KEY,
      JSON.stringify({ ...current, [key]: true })
    );
  } catch {
    // Ignore storage errors
  }
}

export type AchievementRarity =
  | "Biasa"
  | "Langka"
  | "Epik"
  | "Legendaris"
  | "Rahasia";

export type AchievementEmblem =
  | "Sprout"
  | "MoonStar"
  | "Flame"
  | "Compass"
  | "CheckCircle2"
  | "Wallet"
  | "Sparkles"
  | "Store"
  | "Award"
  | "HelpCircle"
  | "Moon"
  | "HeartHandshake";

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
  ownedRoomItemsCount?: number;
  secretFlags?: SecretUnlockFlags;
}

export interface AchievementCard {
  id: string;
  seriesLabel: string;
  title: string;
  subtitle: string;
  rarity: AchievementRarity;
  unlocked: boolean;
  isSecret?: boolean;
  progressCurrent: number;
  progressTarget: number;
  progressLabel: string;
  emblem: AchievementEmblem;
  requirementText: string;
  flavorQuote: string;
}

function buildMaskedSecretCard(id: string): AchievementCard {
  return {
    id,
    seriesLabel: "Misterius",
    title: "Pencapaian Misterius",
    subtitle: "???",
    rarity: "Rahasia",
    unlocked: false,
    isSecret: true,
    progressCurrent: 0,
    progressTarget: 1,
    progressLabel: "???",
    emblem: "HelpCircle",
    requirementText: "Rahasia — terus jelajahi Lumo untuk menemukannya.",
    flavorQuote: "Ada kejutan kecil yang hanya terbuka di momen tak terduga.",
  };
}

/**
 * Evaluates 20 collectible holographic achievement cards:
 * 18 tiered progression cards + 2 secret cards (masked when locked).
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
  const safeRoomItems = Math.max(0, Math.floor(stats.ownedRoomItemsCount || 0));
  const safeLimitPct = Math.max(1, stats.expenseLimitPct || 80);
  const safeUsedPct = Math.max(0, stats.expenseUsedPctOfBasis || 0);
  const secrets = stats.secretFlags ?? { alpha: false, beta: false };

  const financeRuleUnlocked =
    safeTxns >= 5 && stats.basisDana > 0 && safeUsedPct <= safeLimitPct;

  const secretAlphaCard: AchievementCard = secrets.alpha
    ? {
        id: "secret-night-whisper",
        seriesLabel: "Misterius",
        title: "Sahabat Larut Malam",
        subtitle: "Sunyi malam ditemani Lumo",
        rarity: "Rahasia",
        unlocked: true,
        isSecret: true,
        progressCurrent: 1,
        progressTarget: 1,
        progressLabel: "Terungkap",
        emblem: "Moon",
        requirementText: "Sapa atau buka Lumo di antara pukul 23:00–04:59 WIB.",
        flavorQuote:
          "Saat dunia sudah sunyi, jangan lupa istirahat cukup juga ya.",
      }
    : buildMaskedSecretCard("secret-night-whisper");

  const secretBetaCard: AchievementCard = secrets.beta
    ? {
        id: "secret-dizzy-friend",
        seriesLabel: "Misterius",
        title: "Penggoda Lumo",
        subtitle: "Bikin Lumo pusing gemas",
        rarity: "Rahasia",
        unlocked: true,
        isSecret: true,
        progressCurrent: 1,
        progressTarget: 1,
        progressLabel: "Terungkap",
        emblem: "HeartHandshake",
        requirementText: "Ketuk Lumo 5 kali cepat berturut-turut di Beranda.",
        flavorQuote: "Hehe, pelan-pelan! Lumo langsung ikut senyum karenamu.",
      }
    : buildMaskedSecretCard("secret-dizzy-friend");

  return [
    // 1. Jalur Kebiasaan (4 jenjang)
    {
      id: "habit-tier-1",
      seriesLabel: "Kebiasaan · I",
      title: "Benih Pertama",
      subtitle: "Langkah kecil yang nyata",
      rarity: "Biasa",
      unlocked: safeHabits >= 1,
      progressCurrent: Math.min(1, safeHabits),
      progressTarget: 1,
      progressLabel: `${Math.min(1, safeHabits)}/1 langkah`,
      emblem: "Sprout",
      requirementText: "Catat minimal 1 langkah habit harian.",
      flavorQuote: "Setiap hutan tenang selalu dimulai dari satu tunas kecil.",
    },
    {
      id: "habit-tier-2",
      seriesLabel: "Kebiasaan · II",
      title: "Langkah Konsisten",
      subtitle: "Ritme mulai terasa nyaman",
      rarity: "Langka",
      unlocked: safeHabits >= 15,
      progressCurrent: Math.min(15, safeHabits),
      progressTarget: 15,
      progressLabel: `${Math.min(15, safeHabits)}/15 langkah`,
      emblem: "Sprout",
      requirementText: "Kumpulkan total 15 langkah habit.",
      flavorQuote: "Tangan yang terbiasa merawat hal kecil akan mudah menjaga hal besar.",
    },
    {
      id: "habit-tier-3",
      seriesLabel: "Kebiasaan · III",
      title: "Pengumpul Cahaya",
      subtitle: "Tujuh puluh lima jejak hangat",
      rarity: "Epik",
      unlocked: safeHabits >= 75,
      progressCurrent: Math.min(75, safeHabits),
      progressTarget: 75,
      progressLabel: `${Math.min(75, safeHabits)}/75 langkah`,
      emblem: "Sparkles",
      requirementText: "Kumpulkan total 75 langkah habit.",
      flavorQuote: "Konsistensimu diam-diam menyalakan banyak lentera di hari sibuk.",
    },
    {
      id: "habit-tier-4",
      seriesLabel: "Kebiasaan · IV",
      title: "Penjaga Api Abadi",
      subtitle: "Dua ratus lima puluh langkah",
      rarity: "Legendaris",
      unlocked: safeHabits >= 250,
      progressCurrent: Math.min(250, safeHabits),
      progressTarget: 250,
      progressLabel: `${Math.min(250, safeHabits)}/250 langkah`,
      emblem: "Flame",
      requirementText: "Kumpulkan total 250 langkah habit.",
      flavorQuote: "Ini bukan lagi kebetulan—ini sudah menjadi karakter baikmu.",
    },

    // 2. Jalur Streak (3 jenjang)
    {
      id: "streak-tier-1",
      seriesLabel: "Streak · I",
      title: "Percik 3 Hari",
      subtitle: "Tiga hari tak terputus",
      rarity: "Biasa",
      unlocked: safeStreak >= 3,
      progressCurrent: Math.min(3, safeStreak),
      progressTarget: 3,
      progressLabel: `${Math.min(3, safeStreak)}/3 hari`,
      emblem: "Flame",
      requirementText: "Pertahankan streak habit minimal 3 hari berturut-turut.",
      flavorQuote: "Bukan soal sempurna, tapi kembali menyalakan api kecil esok pagi.",
    },
    {
      id: "streak-tier-2",
      seriesLabel: "Streak · II",
      title: "Nyala Seminggu",
      subtitle: "Tujuh hari penuh ritme",
      rarity: "Langka",
      unlocked: safeStreak >= 7,
      progressCurrent: Math.min(7, safeStreak),
      progressTarget: 7,
      progressLabel: `${Math.min(7, safeStreak)}/7 hari`,
      emblem: "Flame",
      requirementText: "Pertahankan streak habit minimal 7 hari berturut-turut.",
      flavorQuote: "Satu minggu utuh konsisten—tanda dirimu benar-benar bisa diandalkan.",
    },
    {
      id: "streak-tier-3",
      seriesLabel: "Streak · III",
      title: "Purnama Konsisten",
      subtitle: "Tiga puluh hari bersinar",
      rarity: "Legendaris",
      unlocked: safeStreak >= 30,
      progressCurrent: Math.min(30, safeStreak),
      progressTarget: 30,
      progressLabel: `${Math.min(30, safeStreak)}/30 hari`,
      emblem: "MoonStar",
      requirementText: "Pertahankan streak habit minimal 30 hari berturut-turut.",
      flavorQuote: "Dari bulan baru hingga purnama berikutnya, cahayamu tak pernah padam.",
    },

    // 3. Jalur Lima Waktu / Counter Penuh (2 jenjang)
    {
      id: "counter-tier-1",
      seriesLabel: "Lima Waktu · I",
      title: "Penjaga Lima Waktu",
      subtitle: "Penuh dari subuh ke isya",
      rarity: "Langka",
      unlocked: safeCounterDays >= 1,
      progressCurrent: Math.min(1, safeCounterDays),
      progressTarget: 1,
      progressLabel: `${Math.min(1, safeCounterDays)}/1 hari penuh`,
      emblem: "MoonStar",
      requirementText:
        "Tuntaskan habit bertarget penuh (mis. Salat 5/5) minimal 1 hari.",
      flavorQuote: "Ketika hari terasa sibuk, menjaga ritme ibadah jadi jangkar paling teduh.",
    },
    {
      id: "counter-tier-2",
      seriesLabel: "Lima Waktu · II",
      title: "Istiqomah Sepekan",
      subtitle: "Tujuh hari counter penuh",
      rarity: "Epik",
      unlocked: safeCounterDays >= 7,
      progressCurrent: Math.min(7, safeCounterDays),
      progressTarget: 7,
      progressLabel: `${Math.min(7, safeCounterDays)}/7 hari penuh`,
      emblem: "Award",
      requirementText:
        "Tuntaskan habit bertarget penuh minimal 7 hari.",
      flavorQuote: "Ketekunan kecil yang dijaga setiap waktu membawa ketenangan panjang.",
    },

    // 4. Jalur Tugas (3 jenjang)
    {
      id: "task-tier-1",
      seriesLabel: "Tugas · I",
      title: "Tugas Pertama",
      subtitle: "Centang akademik perdana",
      rarity: "Biasa",
      unlocked: safeTasks >= 1,
      progressCurrent: Math.min(1, safeTasks),
      progressTarget: 1,
      progressLabel: `${Math.min(1, safeTasks)}/1 tugas`,
      emblem: "CheckCircle2",
      requirementText: "Selesaikan minimal 1 tugas sekolah di Lumo.",
      flavorQuote: "Langkah paling berat sering kali adalah memulai centang pertama.",
    },
    {
      id: "task-tier-2",
      seriesLabel: "Tugas · II",
      title: "Penakluk Tugas",
      subtitle: "Sepuluh PR resmi tuntas",
      rarity: "Langka",
      unlocked: safeTasks >= 10,
      progressCurrent: Math.min(10, safeTasks),
      progressTarget: 10,
      progressLabel: `${Math.min(10, safeTasks)}/10 tugas`,
      emblem: "CheckCircle2",
      requirementText: "Selesaikan minimal 10 tugas akademik di Lumo.",
      flavorQuote: "Satu centang hari ini menghemat banyak rasa cemas malam nanti.",
    },
    {
      id: "task-tier-3",
      seriesLabel: "Tugas · III",
      title: "Arsitek Target",
      subtitle: "Tiga puluh lima tugas selesai",
      rarity: "Epik",
      unlocked: safeTasks >= 35,
      progressCurrent: Math.min(35, safeTasks),
      progressTarget: 35,
      progressLabel: `${Math.min(35, safeTasks)}/35 tugas`,
      emblem: "Award",
      requirementText: "Selesaikan minimal 35 tugas akademik di Lumo.",
      flavorQuote: "Rencana rapi dan eksekusi tenang selalu mengalahkan kebut semalam.",
    },

    // 5. Jalur Daily Quest (2 jenjang)
    {
      id: "quest-tier-1",
      seriesLabel: "Quest · I",
      title: "Pemburu Quest",
      subtitle: "Berani ambil bonus harian",
      rarity: "Biasa",
      unlocked: safeQuests >= 1,
      progressCurrent: Math.min(1, safeQuests),
      progressTarget: 1,
      progressLabel: `${Math.min(1, safeQuests)}/1 quest`,
      emblem: "Compass",
      requirementText: "Selesaikan minimal 1 Daily Quest dari Lumo.",
      flavorQuote: "Tantangan kecil membuat hari biasa terasa seperti petualangan singkat.",
    },
    {
      id: "quest-tier-2",
      seriesLabel: "Quest · II",
      title: "Juara Harian",
      subtitle: "Dua belas quest tuntas",
      rarity: "Epik",
      unlocked: safeQuests >= 12,
      progressCurrent: Math.min(12, safeQuests),
      progressTarget: 12,
      progressLabel: `${Math.min(12, safeQuests)}/12 quest`,
      emblem: "Compass",
      requirementText: "Selesaikan minimal 12 Daily Quest dari Lumo.",
      flavorQuote: "Menaklukkan hal kecil hari demi hari diam-diam membangun mental juara.",
    },

    // 6. Jalur Keuangan 80/20 (2 jenjang)
    {
      id: "finance-tier-1",
      seriesLabel: "Keuangan · I",
      title: "Pencatat Rapi",
      subtitle: "Tiga transaksi tercatat",
      rarity: "Biasa",
      unlocked: safeTxns >= 3,
      progressCurrent: Math.min(3, safeTxns),
      progressTarget: 3,
      progressLabel: `${Math.min(3, safeTxns)}/3 transaksi`,
      emblem: "Wallet",
      requirementText: "Catat minimal 3 transaksi keuangan di Lumo.",
      flavorQuote: "Melihat ke mana uang pergi adalah langkah pertama merasa tenang.",
    },
    {
      id: "finance-tier-2",
      seriesLabel: "Keuangan · II",
      title: "Pengatur 80/20",
      subtitle: "Jajan terkendali, hati tenang",
      rarity: "Epik",
      unlocked: financeRuleUnlocked,
      progressCurrent: financeRuleUnlocked ? 5 : Math.min(4, safeTxns),
      progressTarget: 5,
      progressLabel: financeRuleUnlocked
        ? `${Math.round(safeUsedPct)}% / ${safeLimitPct}%`
        : safeTxns < 5
        ? `${safeTxns}/5 transaksi`
        : `Melebihi ${safeLimitPct}%`,
      emblem: "Wallet",
      requirementText: `Catat min. 5 transaksi dan jaga pengeluaran ≤ ${safeLimitPct}% batas dana.`,
      flavorQuote: "Bukan pelit pada diri sendiri—hanya memberi ruang bagi mimpi besarmu.",
    },

    // 7. Jalur Level & Kamar (2 jenjang)
    {
      id: "level-tier-1",
      seriesLabel: "Level · I",
      title: "Cahaya Naik Level",
      subtitle: "Sinar Lumo kian terang",
      rarity: "Langka",
      unlocked: safeLevel >= 3,
      progressCurrent: Math.min(3, safeLevel),
      progressTarget: 3,
      progressLabel: `Lv. ${safeLevel}/3`,
      emblem: "Sparkles",
      requirementText: "Capai Level 3 melalui XP tugas, habit, fokus & quest.",
      flavorQuote: "Kamu dan Lumo tumbuh bersama—cahayamu terasa jauh lebih hangat.",
    },
    {
      id: "room-tier-1",
      seriesLabel: "Kamar · I",
      title: "Dekorator Cozy",
      subtitle: "Kamar mulai terasa hidup",
      rarity: "Langka",
      unlocked: safeRoomItems >= 3,
      progressCurrent: Math.min(3, safeRoomItems),
      progressTarget: 3,
      progressLabel: `${Math.min(3, safeRoomItems)}/3 dekorasi`,
      emblem: "Store",
      requirementText: "Miliki minimal 3 item dekorasi di Kamar Lumo.",
      flavorQuote: "Setiap sudut kecil yang kamu tata membuat Lumo makin betah menemani.",
    },

    // 8. 2 Kartu Misterius (Rahasia)
    secretAlphaCard,
    secretBetaCard,
  ];
}
