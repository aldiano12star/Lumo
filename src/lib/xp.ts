export interface LevelRankTier {
  minLevel: number;
  maxLevel: number | null;
  label: string;
}

export const LEVEL_RANK_TIERS: readonly LevelRankTier[] = [
  { minLevel: 1, maxLevel: 2, label: "Benih Cahaya" },
  { minLevel: 3, maxLevel: 4, label: "Kunang Kecil" },
  { minLevel: 5, maxLevel: 7, label: "Lentera Hangat" },
  { minLevel: 8, maxLevel: 11, label: "Bintang Teman" },
  { minLevel: 12, maxLevel: null, label: "Penjaga Ritme" },
] as const;

export const XP_REWARDS = [
  { label: "Tugas / PR biasa selesai", xp: 15 },
  { label: "Ulangan / Ujian selesai", xp: 25 },
  { label: "Habit harian tuntas", xp: 10 },
  { label: "Sesi Mode Fokus selesai", xp: 20 },
] as const;

export function calculateLevelFromXp(totalXp: number): number {
  const safeXp = Math.max(0, totalXp);
  return Math.floor(Math.sqrt(safeXp / 50)) + 1;
}

export function getLevelRank(level: number): string {
  const safeLevel = Math.max(1, Math.floor(level));
  const tier = LEVEL_RANK_TIERS.find(
    (t) =>
      safeLevel >= t.minLevel &&
      (t.maxLevel === null || safeLevel <= t.maxLevel)
  );
  return tier?.label ?? "Benih Cahaya";
}

export function getLevelProgress(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  const safeXp = Math.max(0, totalXp);
  const level = calculateLevelFromXp(safeXp);
  const currentLevelFloor = 50 * Math.pow(level - 1, 2);
  const nextLevelCeiling = 50 * Math.pow(level, 2);
  const span = Math.max(1, nextLevelCeiling - currentLevelFloor);
  const currentLevelXp = safeXp - currentLevelFloor;
  const nextLevelXp = nextLevelCeiling - currentLevelFloor;
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round((currentLevelXp / span) * 100))
  );

  return {
    level,
    currentLevelXp,
    nextLevelXp,
    progressPct,
  };
}

export interface LevelDetails {
  level: number;
  rank: string;
  xpInCurrentLevel: number;
  xpRequiredForNextLevel: number;
  xpRemaining: number;
  percent: number;
  totalXp: number;
}

export function getLevelDetails(totalXp: number): LevelDetails {
  const safeXp = Math.max(0, totalXp);
  const { level, currentLevelXp, nextLevelXp, progressPct } =
    getLevelProgress(safeXp);

  return {
    level,
    rank: getLevelRank(level),
    xpInCurrentLevel: currentLevelXp,
    xpRequiredForNextLevel: nextLevelXp,
    xpRemaining: Math.max(0, nextLevelXp - currentLevelXp),
    percent: progressPct,
    totalXp: safeXp,
  };
}
