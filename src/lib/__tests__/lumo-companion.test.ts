import { describe, expect, it } from "vitest";
import {
  DIZZY_REACTIONS,
  getDialoguePool,
  getRotatingGreetingHeader,
  getTapReaction,
  pickNextItem,
} from "@/lib/lumo-dialogue";
import { getLevelDetails, getLevelRank } from "@/lib/xp";

describe("xp ranks & details", () => {
  it("maps levels to the expected warm rank ladder", () => {
    expect(getLevelRank(1)).toBe("Benih Cahaya");
    expect(getLevelRank(2)).toBe("Benih Cahaya");
    expect(getLevelRank(3)).toBe("Kunang Kecil");
    expect(getLevelRank(5)).toBe("Lentera Hangat");
    expect(getLevelRank(8)).toBe("Bintang Teman");
    expect(getLevelRank(12)).toBe("Penjaga Ritme");
    expect(getLevelRank(20)).toBe("Penjaga Ritme");
  });

  it("computes exact threshold details for Lv. 1 and Lv. 2", () => {
    const lv1 = getLevelDetails(0);
    expect(lv1.level).toBe(1);
    expect(lv1.rank).toBe("Benih Cahaya");
    expect(lv1.xpInCurrentLevel).toBe(0);
    expect(lv1.xpRequiredForNextLevel).toBe(50);
    expect(lv1.xpRemaining).toBe(50);
    expect(lv1.percent).toBe(0);

    const lv2 = getLevelDetails(50);
    expect(lv2.level).toBe(2);
    expect(lv2.rank).toBe("Benih Cahaya");
    expect(lv2.xpInCurrentLevel).toBe(0);
    expect(lv2.xpRequiredForNextLevel).toBe(150);
  });
});

describe("lumo dialogue pools & non-repeating picker", () => {
  it("never repeats lastId when pool has multiple items", () => {
    const pool = getDialoguePool("morning", 100000);
    expect(pool.length).toBeGreaterThanOrEqual(5);

    const first = pool[0];
    for (let i = 0; i < 10; i++) {
      const next = pickNextItem(pool, first.id, () => i / 10);
      expect(next.id).not.toBe(first.id);
      expect(next.message.trim().length).toBeGreaterThan(0);
    }
  });

  it("returns non-empty reactions including dizzy easter egg", () => {
    const normal = getTapReaction({ wibHour: 14, lastId: "tap-1", rng: () => 0.1 });
    expect(normal.id).not.toBe("tap-1");
    expect(normal.message.trim().length).toBeGreaterThan(0);

    const dizzy = getTapReaction({
      wibHour: 14,
      lastId: null,
      isDizzy: true,
      rng: () => 0.5,
    });
    expect(dizzy.expression).toBe("DIZZY");
    expect(DIZZY_REACTIONS.some((d) => d.id === dizzy.id)).toBe(true);
  });

  it("generates rotating greeting headers with user first name", () => {
    expect(getRotatingGreetingHeader(7, "Fauzan", 0)).toContain("Fauzan");
    expect(getRotatingGreetingHeader(23, "Fauzan", 2)).toContain("Fauzan");
  });
});
