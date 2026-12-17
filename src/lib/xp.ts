export function calculateLevelFromXp(totalXp: number): number {
  const safeXp = Math.max(0, totalXp);
  return Math.floor(Math.sqrt(safeXp / 50)) + 1;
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
