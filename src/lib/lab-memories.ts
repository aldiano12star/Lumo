export type TreeSpecies = "lentera" | "sakura" | "bonsai" | "pinus";

export interface TreeSpeciesMeta {
  id: TreeSpecies;
  name: string;
  shortLabel: string;
  description: string;
  accentHex: string;
  foliagePrimary: string;
  foliageSecondary: string;
  glowHex: string;
}

export const TREE_SPECIES_IDS: readonly TreeSpecies[] = [
  "lentera",
  "sakura",
  "bonsai",
  "pinus",
] as const;

export const TREE_SPECIES_LIST: readonly TreeSpeciesMeta[] = [
  {
    id: "lentera",
    name: "Pohon Lentera",
    shortLabel: "Lentera",
    description: "Rimbun hangat dengan bola cahaya emas gantung.",
    accentHex: "#D98A2B",
    foliagePrimary: "#5F8A68",
    foliageSecondary: "#83AD84",
    glowHex: "#F5C26B",
  },
  {
    id: "sakura",
    name: "Sakura Fajar",
    shortLabel: "Sakura",
    description: "Kelopak merah muda lembut yang berjatuhan pelan.",
    accentHex: "#D9848F",
    foliagePrimary: "#E7A5AE",
    foliageSecondary: "#F5CED3",
    glowHex: "#FBE0E4",
  },
  {
    id: "bonsai",
    name: "Bonsai Teduh",
    shortLabel: "Bonsai",
    description: "Cabang melengkung tenang di atas pot batu hangat.",
    accentHex: "#4F856B",
    foliagePrimary: "#4E7F66",
    foliageSecondary: "#74A588",
    glowHex: "#B6D8BE",
  },
  {
    id: "pinus",
    name: "Pinus Bintang",
    shortLabel: "Pinus",
    description: "Tajuk bertingkat sejuk dengan cahaya kunang malam.",
    accentHex: "#5C809E",
    foliagePrimary: "#3E6B62",
    foliageSecondary: "#5A8E80",
    glowHex: "#F4D58D",
  },
] as const;

export function isTreeSpecies(val: unknown): val is TreeSpecies {
  return (
    typeof val === "string" &&
    (TREE_SPECIES_IDS as readonly string[]).includes(val)
  );
}

export function getTreeSpeciesMeta(species: TreeSpecies): TreeSpeciesMeta {
  return (
    TREE_SPECIES_LIST.find((s) => s.id === species) ?? TREE_SPECIES_LIST[0]
  );
}

// ==========================================
// PURE WIB CALENDAR DATE HELPERS (TZ-SAFE)
// ==========================================

const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
] as const;

const FULL_MONTHS_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
] as const;

const SHORT_DAYS_ID = [
  "Sen",
  "Sel",
  "Rab",
  "Kam",
  "Jum",
  "Sab",
  "Min",
] as const;

function parseDateKeyUtcNoon(dateKey: string): Date {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
}

export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const dt = parseDateKeyUtcNoon(dateKey);
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns 0 = Monday .. 6 = Sunday for a calendar dateKey "YYYY-MM-DD".
 */
function getWeekdayMonIndex(dateKey: string): number {
  const day = parseDateKeyUtcNoon(dateKey).getUTCDay(); // 0=Sun..6=Sat
  return day === 0 ? 6 : day - 1;
}

export function shiftMonthKeySafe(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1 + deltaMonths, 15, 12, 0, 0));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getDaysInMonthKey(monthKey: string): number {
  const [y, m] = monthKey.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function formatMonthShortLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${SHORT_MONTHS_ID[(m - 1) % 12]} ${y}`;
}

export function formatMonthFullLabel(monthKey: string): string {
  const [y, m] = monthKey.split("-").map(Number);
  return `${FULL_MONTHS_ID[(m - 1) % 12]} ${y}`;
}

function formatDayDetailLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dayName = SHORT_DAYS_ID[getWeekdayMonIndex(dateKey)];
  const monthName = SHORT_MONTHS_ID[(m - 1) % 12];
  return `${dayName}, ${d} ${monthName} ${y}`;
}

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// ==========================================
// 1. HEATMAP 365 HARI
// ==========================================

export interface HeatmapDayInput {
  dateKey: string;
  habitSteps: number;
  habitsCompleted: number;
  tasksCompleted: number;
  isPerfectDay?: boolean;
}

export interface HeatmapCell {
  dateKey: string;
  weekdayIdx: number; // 0=Mon..6=Sun
  level: 0 | 1 | 2 | 3 | 4;
  habitSteps: number;
  habitsCompleted: number;
  tasksCompleted: number;
  totalActivities: number;
  formattedLabel: string;
  isToday: boolean;
  isFuture: boolean;
  isOutOfRange: boolean;
}

export interface HeatmapMonthLabel {
  monthKey: string;
  label: string;
  weekIndex: number;
}

export interface YearHeatmapSummary {
  weeks: HeatmapCell[][];
  monthLabels: HeatmapMonthLabel[];
  totalActivities: number;
  activeDays: number;
  longestStreak365: number;
  currentStreak: number;
  busiestMonthLabel: string;
  todayKey: string;
  startKey: string;
}

export function computeActivityLevel(params: {
  totalActivities: number;
  isPerfectDay?: boolean;
}): 0 | 1 | 2 | 3 | 4 {
  const total = Math.max(0, Math.floor(params.totalActivities || 0));
  if (total === 0) return 0;
  if (params.isPerfectDay || total >= 8) return 4;
  if (total >= 5) return 3;
  if (total >= 2) return 2;
  return 1;
}

/**
 * Builds a Monday-Sunday calendar heatmap covering the exact last 365 WIB days ending todayKey.
 */
export function buildYearHeatmap(
  todayKey: string,
  dailyMap: Record<string, Partial<HeatmapDayInput>>
): YearHeatmapSummary {
  const startKey = addDaysToDateKey(todayKey, -364); // 365 days inclusive
  const leadingPad = getWeekdayMonIndex(startKey);
  const gridStartKey = addDaysToDateKey(startKey, -leadingPad);

  const trailingPad = 6 - getWeekdayMonIndex(todayKey);
  const gridEndKey = addDaysToDateKey(todayKey, trailingPad);

  const weeks: HeatmapCell[][] = [];
  const monthLabels: HeatmapMonthLabel[] = [];
  const monthTotals = new Map<string, number>();

  let totalActivities = 0;
  let activeDays = 0;
  let longestStreak365 = 0;
  let rollingStreak = 0;
  const activeInWindowFlags: boolean[] = [];

  let cursor = gridStartKey;
  let weekIdx = 0;
  let lastLabelWeekIdx = -4;
  let lastMonthSeen = "";

  while (cursor <= gridEndKey) {
    const col: HeatmapCell[] = [];
    let monthHeaderInCol: string | null = null;

    for (let w = 0; w < 7; w++) {
      const isOutOfRange = cursor < startKey;
      const isFuture = cursor > todayKey;
      const raw = !isOutOfRange && !isFuture ? dailyMap[cursor] : undefined;

      const habitSteps = Math.max(0, Math.floor(raw?.habitSteps ?? 0));
      const habitsCompleted = Math.max(0, Math.floor(raw?.habitsCompleted ?? 0));
      const tasksCompleted = Math.max(0, Math.floor(raw?.tasksCompleted ?? 0));
      const total = habitSteps + tasksCompleted;
      const level = computeActivityLevel({
        totalActivities: total,
        isPerfectDay: raw?.isPerfectDay,
      });

      if (!isOutOfRange && !isFuture) {
        totalActivities += total;
        const isActive = total > 0;
        activeInWindowFlags.push(isActive);
        if (isActive) {
          activeDays += 1;
          rollingStreak += 1;
          if (rollingStreak > longestStreak365) {
            longestStreak365 = rollingStreak;
          }
          const mk = cursor.slice(0, 7);
          monthTotals.set(mk, (monthTotals.get(mk) ?? 0) + total);
        } else {
          rollingStreak = 0;
        }

        const mk = cursor.slice(0, 7);
        if (mk !== lastMonthSeen && (!lastMonthSeen || w === 0 || cursor.endsWith("-01"))) {
          monthHeaderInCol = mk;
          lastMonthSeen = mk;
        }
      }

      col.push({
        dateKey: cursor,
        weekdayIdx: w,
        level,
        habitSteps,
        habitsCompleted,
        tasksCompleted,
        totalActivities: total,
        formattedLabel: formatDayDetailLabel(cursor),
        isToday: cursor === todayKey,
        isFuture,
        isOutOfRange,
      });

      cursor = addDaysToDateKey(cursor, 1);
    }

    if (monthHeaderInCol && weekIdx - lastLabelWeekIdx >= 3) {
      const monthNum = Number(monthHeaderInCol.slice(5, 7));
      monthLabels.push({
        monthKey: monthHeaderInCol,
        label: SHORT_MONTHS_ID[(monthNum - 1) % 12],
        weekIndex: weekIdx,
      });
      lastLabelWeekIdx = weekIdx;
    }

    weeks.push(col);
    weekIdx += 1;
  }

  // Current streak: count backwards from today (allow today=0 if yesterday was active)
  let currentStreak = 0;
  let idx = activeInWindowFlags.length - 1;
  if (idx >= 0 && !activeInWindowFlags[idx]) {
    idx -= 1;
  }
  while (idx >= 0 && activeInWindowFlags[idx]) {
    currentStreak += 1;
    idx -= 1;
  }

  let busiestMonthKey: string | null = null;
  let busiestTotal = 0;
  monthTotals.forEach((val, key) => {
    if (val > busiestTotal || (val === busiestTotal && key > (busiestMonthKey ?? ""))) {
      busiestTotal = val;
      busiestMonthKey = key;
    }
  });

  return {
    weeks,
    monthLabels,
    totalActivities,
    activeDays,
    longestStreak365,
    currentStreak,
    busiestMonthLabel: busiestMonthKey
      ? formatMonthShortLabel(busiestMonthKey)
      : "-",
    todayKey,
    startKey,
  };
}

// ==========================================
// 2. HUTAN KENANGAN DINAMIS (MULAI JANUARI 2027)
// ==========================================

export const MEMORY_FOREST_START_MONTH = "2027-01";

export type ForestStage = 0 | 1 | 2 | 3 | 4 | 5;

export const FOREST_STAGE_LABELS: Record<ForestStage, string> = {
  0: "Lahan Kosong",
  1: "Benih",
  2: "Tunas",
  3: "Tumbuh",
  4: "Rimbun",
  5: "Mekar Penuh",
};

export interface MemoryMonthInput {
  monthKey: string;
  activeDays: number;
  totalCompletions: number;
  totalHabitSteps: number;
  perfectDays: number;
  tasksDone: number;
  questsDone: number;
  topHabitName: string | null;
  bestStreakInMonth: number;
  incomeMonth: number;
  expenseMonth: number;
  savingsNetMonth: number;
}

export interface MemoryForestMonth {
  monthKey: string;
  monthLabel: string;
  monthFullLabel: string;
  activeDays: number;
  totalCompletions: number;
  totalHabitSteps: number;
  perfectDays: number;
  tasksDone: number;
  questsDone: number;
  growthScore: number; // 0..100
  stage: ForestStage;
  stageLabel: string;
  defaultSpecies: TreeSpecies;
}

export function mapGrowthScoreToStage(
  growthScore: number,
  hasAnyActivity: boolean
): ForestStage {
  if (!hasAnyActivity || growthScore <= 0) return 0;
  if (growthScore >= 80) return 5;
  if (growthScore >= 60) return 4;
  if (growthScore >= 40) return 3;
  if (growthScore >= 20) return 2;
  return 1;
}

/**
 * Generates dynamic WIB months from MEMORY_FOREST_START_MONTH ("2027-01") up to
 * todayKey's month with no 12-month cap, ordered newest → oldest.
 */
export function buildMemoryForest(
  todayKey: string,
  monthlyInputs: Record<string, Partial<MemoryMonthInput>>
): MemoryForestMonth[] {
  const currentMonthKey = todayKey.slice(0, 7);
  if (currentMonthKey < MEMORY_FOREST_START_MONTH) {
    return [];
  }

  const months: MemoryForestMonth[] = [];
  let cursor = currentMonthKey;
  let guard = 0;

  while (cursor >= MEMORY_FOREST_START_MONTH && guard < 600) {
    const monthKey = cursor;
    cursor = shiftMonthKeySafe(cursor, -1);
    guard += 1;
    const raw = monthlyInputs[monthKey] ?? {};

    const activeDays = Math.max(0, Math.floor(raw.activeDays ?? 0));
    const totalCompletions = Math.max(0, Math.floor(raw.totalCompletions ?? 0));
    const totalHabitSteps = Math.max(0, Math.floor(raw.totalHabitSteps ?? 0));
    const perfectDays = Math.max(0, Math.floor(raw.perfectDays ?? 0));
    const tasksDone = Math.max(0, Math.floor(raw.tasksDone ?? 0));
    const questsDone = Math.max(0, Math.floor(raw.questsDone ?? 0));

    const hasAnyActivity =
      activeDays > 0 || totalCompletions > 0 || tasksDone > 0 || questsDone > 0;

    const activeScore = Math.min(65, (activeDays / 18) * 65);
    const activityScore = Math.min(
      25,
      (totalCompletions + tasksDone * 2 + questsDone * 2) * 1.2
    );
    const perfectBonus = Math.min(10, perfectDays * 2);

    const growthScore = hasAnyActivity
      ? Math.max(
          5,
          Math.min(100, Math.round(activeScore + activityScore + perfectBonus))
        )
      : 0;

    const stage = mapGrowthScoreToStage(growthScore, hasAnyActivity);
    const defaultSpecies =
      TREE_SPECIES_IDS[hashString(`lumo-tree:${monthKey}`) % TREE_SPECIES_IDS.length];

    months.push({
      monthKey,
      monthLabel: formatMonthShortLabel(monthKey),
      monthFullLabel: formatMonthFullLabel(monthKey),
      activeDays,
      totalCompletions,
      totalHabitSteps,
      perfectDays,
      tasksDone,
      questsDone,
      growthScore,
      stage,
      stageLabel: FOREST_STAGE_LABELS[stage],
      defaultSpecies,
    });
  }

  return months;
}

// ==========================================
// 3. LUMO WRAPPED BULANAN
// ==========================================

export interface MonthlyWrappedData {
  monthKey: string;
  monthFullLabel: string;
  personaTitle: string;
  personaQuote: string;
  activeDays: number;
  totalHabitTicks: number;
  topHabitName: string;
  tasksCompleted: number;
  questsCompleted: number;
  bestStreakInMonth: number;
  forestStage: ForestStage;
  forestStageLabel: string;
  defaultSpecies: TreeSpecies;
  expenseRatioPct: number | null;
  savingsStatusLabel: string;
  expenseLimitPct: number;
  level: number;
  totalXp: number;
}

function resolvePersona(params: {
  activeDays: number;
  tasksDone: number;
  questsDone: number;
  expenseRatioPct: number | null;
  expenseLimitPct: number;
}): { title: string; quote: string } {
  const { activeDays, tasksDone, questsDone, expenseRatioPct, expenseLimitPct } =
    params;

  if (activeDays >= 18) {
    return {
      title: "Penjaga Cahaya Konsisten",
      quote:
        "Ritme kecil yang kamu rawat hampir setiap hari membuat bulan ini terasa tenang dan bercahaya.",
    };
  }
  if (tasksDone >= 8) {
    return {
      title: "Pejuang Tugas Kilat",
      quote:
        "Satu per satu PR dan tenggat kamu taklukkan tanpa menumpuk beban di ujung minggu.",
    };
  }
  if (questsDone >= 3) {
    return {
      title: "Pemburu Quest Tangguh",
      quote:
        "Kamu berani mengambil tantangan kecil ekstra. Semangat bermain ini menjaga energi tetap hidup.",
    };
  }
  if (expenseRatioPct !== null && expenseRatioPct <= expenseLimitPct * 0.75) {
    return {
      title: "Pengatur Hemat 80/20",
      quote:
        "Pengeluaranmu rapi terjaga di bawah batas aman—ruang napas yang lega buat masa depanmu.",
    };
  }
  if (activeDays >= 5) {
    return {
      title: "Penjelajah Ritme Hangat",
      quote:
        "Tidak harus selalu sempurna; yang penting kamu terus kembali menyapa dirimu setiap pekan.",
    };
  }
  return {
    title: "Perintis Awal Bulan",
    quote:
      "Lahan masih lapang dan segar. Satu langkah ringan hari ini sudah cukup untuk menanam tunas pertama.",
  };
}

export function buildMonthlyWrapped(params: {
  month: MemoryForestMonth;
  input: Partial<MemoryMonthInput>;
  expenseLimitPct: number;
  savingsTargetPct: number;
  basisDana: number;
  level: number;
  totalXp: number;
}): MonthlyWrappedData {
  const { month, input, basisDana, level, totalXp } = params;
  const safeLimit =
    Number.isFinite(params.expenseLimitPct) && params.expenseLimitPct > 0
      ? Math.round(params.expenseLimitPct)
      : 80;
  const safeExpense = Math.max(0, Math.round(input.expenseMonth ?? 0));
  const safeIncome = Math.max(0, Math.round(input.incomeMonth ?? 0));
  const safeBasis = Math.max(0, Math.round(basisDana || 0));

  let expenseRatioPct: number | null = null;
  let savingsStatusLabel = "Belum tercatat";

  const denominator = safeIncome > 0 ? safeIncome : safeBasis;
  if (denominator > 0 && (safeExpense > 0 || safeIncome > 0)) {
    const rawPct = (safeExpense / denominator) * 100;
    expenseRatioPct = Number.isFinite(rawPct)
      ? Math.round(rawPct * 10) / 10
      : null;

    if (expenseRatioPct !== null) {
      if (expenseRatioPct <= safeLimit * 0.8) {
        savingsStatusLabel = "Sangat Hemat";
      } else if (expenseRatioPct <= safeLimit) {
        savingsStatusLabel = "Aman 80/20";
      } else {
        savingsStatusLabel = "Perlu Rem";
      }
    }
  } else if (safeExpense > 0) {
    savingsStatusLabel = "Menunggu Basis";
  }

  const persona = resolvePersona({
    activeDays: month.activeDays,
    tasksDone: month.tasksDone,
    questsDone: month.questsDone,
    expenseRatioPct,
    expenseLimitPct: safeLimit,
  });

  const topHabitName =
    typeof input.topHabitName === "string" && input.topHabitName.trim()
      ? input.topHabitName.trim()
      : "Belum ada habit dominan";

  return {
    monthKey: month.monthKey,
    monthFullLabel: month.monthFullLabel,
    personaTitle: persona.title,
    personaQuote: persona.quote,
    activeDays: month.activeDays,
    totalHabitTicks: month.totalHabitSteps,
    topHabitName,
    tasksCompleted: month.tasksDone,
    questsCompleted: month.questsDone,
    bestStreakInMonth: Math.max(0, Math.floor(input.bestStreakInMonth ?? 0)),
    forestStage: month.stage,
    forestStageLabel: month.stageLabel,
    defaultSpecies: month.defaultSpecies,
    expenseRatioPct,
    savingsStatusLabel,
    expenseLimitPct: safeLimit,
    level: Math.max(1, Math.floor(level || 1)),
    totalXp: Math.max(0, Math.floor(totalXp || 0)),
  };
}
