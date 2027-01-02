import { describe, expect, it } from "vitest";
import {
  addZenStone,
  clampZenStonePosition,
  computeRakeTinePoints,
  createBubbleGrid,
  findBubblesReadyToRegrow,
  MAX_ZEN_STONES,
  popBubbleAt,
  refillAllBubbles,
  regrowBubbles,
  type ZenStone,
} from "@/lib/zen-break";

describe("Bubble Pop pure helpers", () => {
  it("creates a balanced 30-bubble grid and pops cleanly without double-popping", () => {
    const grid = createBubbleGrid(30);
    expect(grid).toHaveLength(30);
    expect(grid.every((b) => !b.popped && b.poppedAt === null)).toBe(true);

    const firstPop = popBubbleAt(grid, 4, 1000);
    expect(firstPop.popped).toBe(true);
    expect(firstPop.next[4]).toMatchObject({ popped: true, poppedAt: 1000 });

    const secondPop = popBubbleAt(firstPop.next, 4, 2000);
    expect(secondPop.popped).toBe(false);
    expect(secondPop.next[4].poppedAt).toBe(1000);
  });

  it("finds bubbles ready to regrow and refills all cleanly", () => {
    let grid = createBubbleGrid(10);
    grid = popBubbleAt(grid, 1, 1000).next;
    grid = popBubbleAt(grid, 5, 4000).next;

    expect(findBubblesReadyToRegrow(grid, 5000, 4500)).toEqual([]);
    expect(findBubblesReadyToRegrow(grid, 5600, 4500)).toEqual([1]);

    const regrown = regrowBubbles(grid, [1]);
    expect(regrown[1].popped).toBe(false);
    expect(regrown[5].popped).toBe(true);

    const refilled = refillAllBubbles(regrown);
    expect(refilled.every((b) => !b.popped && b.poppedAt === null)).toBe(true);
  });
});

describe("Zen Sand pure helpers", () => {
  it("clamps stones safely inside canvas margins and caps count at 6", () => {
    expect(clampZenStonePosition(-50, 999, 320, 280, 28)).toEqual({
      x: 28,
      y: 252,
    });

    let stones: ZenStone[] = [];
    for (let i = 0; i < MAX_ZEN_STONES + 2; i++) {
      const res = addZenStone(stones, i * 40, i * 20, 320, 280);
      stones = res.next;
      if (i < MAX_ZEN_STONES) {
        expect(res.added).toBe(true);
      } else {
        expect(res.added).toBe(false);
      }
    }
    expect(stones).toHaveLength(MAX_ZEN_STONES);
  });

  it("computes 3 parallel perpendicular rake tine segments without NaN", () => {
    const segs = computeRakeTinePoints(
      { x: 100, y: 100 },
      { x: 150, y: 100 },
      10,
      3
    );
    expect(segs).toHaveLength(3);
    // Horizontal drag -> perpendicular offsets along Y: -10, 0, +10
    expect(segs.map((s) => Math.round(s.from.y))).toEqual([90, 100, 110]);
    expect(segs.map((s) => Math.round(s.to.x))).toEqual([150, 150, 150]);

    // Zero-length drag produces finite fallback points without NaN
    const zeroSegs = computeRakeTinePoints(
      { x: 40, y: 60 },
      { x: 40, y: 60 },
      10,
      3
    );
    expect(zeroSegs).toHaveLength(3);
    for (const seg of zeroSegs) {
      expect(Number.isFinite(seg.from.x)).toBe(true);
      expect(Number.isFinite(seg.from.y)).toBe(true);
      expect(Number.isFinite(seg.to.x)).toBe(true);
      expect(Number.isFinite(seg.to.y)).toBe(true);
    }
  });
});
