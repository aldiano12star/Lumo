export type BubblePaletteKey = "terakota" | "amber" | "sage" | "fajar";

export interface BubbleCell {
  id: number;
  color: BubblePaletteKey;
  popped: boolean;
  poppedAt: number | null;
}

export const BUBBLE_PALETTE_ORDER: readonly BubblePaletteKey[] = [
  "terakota",
  "amber",
  "sage",
  "fajar",
] as const;

export const DEFAULT_BUBBLE_COUNT = 30;
export const DEFAULT_BUBBLE_REGROW_MS = 4500;

export function createBubbleGrid(
  count: number = DEFAULT_BUBBLE_COUNT
): BubbleCell[] {
  const safeCount =
    typeof count === "number" && Number.isFinite(count) && count > 0
      ? Math.min(60, Math.round(count))
      : DEFAULT_BUBBLE_COUNT;

  return Array.from({ length: safeCount }, (_, id) => ({
    id,
    color: BUBBLE_PALETTE_ORDER[(id + Math.floor(id / 5)) % BUBBLE_PALETTE_ORDER.length],
    popped: false,
    poppedAt: null,
  }));
}

export function popBubbleAt(
  grid: readonly BubbleCell[],
  id: number,
  nowMs: number = Date.now()
): { next: BubbleCell[]; popped: boolean } {
  const target = grid.find((cell) => cell.id === id);
  if (!target || target.popped) {
    return { next: grid as BubbleCell[], popped: false };
  }
  const safeNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  return {
    popped: true,
    next: grid.map((cell) =>
      cell.id === id ? { ...cell, popped: true, poppedAt: safeNow } : cell
    ),
  };
}

export function findBubblesReadyToRegrow(
  grid: readonly BubbleCell[],
  nowMs: number,
  regrowDelayMs: number = DEFAULT_BUBBLE_REGROW_MS
): number[] {
  const delay = Math.max(0, regrowDelayMs);
  const ready: number[] = [];
  for (const cell of grid) {
    if (
      cell.popped &&
      cell.poppedAt !== null &&
      nowMs - cell.poppedAt >= delay
    ) {
      ready.push(cell.id);
    }
  }
  return ready;
}

export function regrowBubbles(
  grid: readonly BubbleCell[],
  ids: readonly number[]
): BubbleCell[] {
  if (ids.length === 0) return grid as BubbleCell[];
  const idSet = new Set(ids);
  return grid.map((cell) =>
    idSet.has(cell.id) ? { ...cell, popped: false, poppedAt: null } : cell
  );
}

export function refillAllBubbles(grid: readonly BubbleCell[]): BubbleCell[] {
  return grid.map((cell) =>
    cell.popped || cell.poppedAt !== null
      ? { ...cell, popped: false, poppedAt: null }
      : cell
  );
}

// ==========================================
// ZEN SAND GARDEN PURE GEOMETRY & STATE
// ==========================================

export interface Point2D {
  x: number;
  y: number;
}

export interface RakeSegment {
  from: Point2D;
  to: Point2D;
}

export interface ZenStone {
  id: number;
  x: number;
  y: number;
  rx: number;
  ry: number;
  rotation: number;
  toneIdx: number;
}

export const MAX_ZEN_STONES = 6;

export function clampZenStonePosition(
  x: number,
  y: number,
  width: number,
  height: number,
  margin = 28
): Point2D {
  const safeW = Number.isFinite(width) && width > 0 ? width : 320;
  const safeH = Number.isFinite(height) && height > 0 ? height : 280;
  const safeMarginX = Math.min(margin, safeW / 2);
  const safeMarginY = Math.min(margin, safeH / 2);
  const safeX = Number.isFinite(x) ? x : safeW / 2;
  const safeY = Number.isFinite(y) ? y : safeH / 2;
  return {
    x: Math.max(safeMarginX, Math.min(safeW - safeMarginX, safeX)),
    y: Math.max(safeMarginY, Math.min(safeH - safeMarginY, safeY)),
  };
}

export function addZenStone(
  stones: readonly ZenStone[],
  x: number,
  y: number,
  width: number,
  height: number
): { next: ZenStone[]; added: boolean } {
  if (stones.length >= MAX_ZEN_STONES) {
    return { next: stones as ZenStone[], added: false };
  }
  const pos = clampZenStonePosition(x, y, width, height);
  const idx = stones.length;
  const rx = 18 + (idx % 3) * 4;
  const ry = 13 + ((idx + 1) % 3) * 3;
  const rotation = ((idx * 37) % 180 - 90) * (Math.PI / 180) * 0.45;
  const nextId =
    stones.reduce((max, s) => (s.id > max ? s.id : max), 0) + 1;

  return {
    added: true,
    next: [
      ...stones,
      {
        id: nextId,
        x: pos.x,
        y: pos.y,
        rx,
        ry,
        rotation,
        toneIdx: idx % 3,
      },
    ],
  };
}

/**
 * Computes parallel rake tine line segments perpendicular to the drag direction.
 */
export function computeRakeTinePoints(
  prev: Point2D,
  curr: Point2D,
  spacing = 10,
  tineCount = 3
): RakeSegment[] {
  const safeCount = Math.max(1, Math.min(5, Math.round(tineCount)));
  if (
    !Number.isFinite(prev.x) ||
    !Number.isFinite(prev.y) ||
    !Number.isFinite(curr.x) ||
    !Number.isFinite(curr.y)
  ) {
    return [];
  }

  const dx = curr.x - prev.x;
  const dy = curr.y - prev.y;
  const len = Math.hypot(dx, dy);

  // Use horizontal fallback perpendicular axis when drag delta is zero
  const nx = len > 0.0001 ? -dy / len : 0;
  const ny = len > 0.0001 ? dx / len : 1;
  const safeSpacing = Number.isFinite(spacing) ? Math.max(0, spacing) : 10;
  const halfSpan = (safeCount - 1) / 2;

  const segments: RakeSegment[] = [];
  for (let i = 0; i < safeCount; i++) {
    const offset = (i - halfSpan) * safeSpacing;
    segments.push({
      from: { x: prev.x + nx * offset, y: prev.y + ny * offset },
      to: { x: curr.x + nx * offset, y: curr.y + ny * offset },
    });
  }
  return segments;
}
