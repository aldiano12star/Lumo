import { describe, expect, it } from "vitest";
import {
  computeCoinWallet,
  computeServerEarnedCoins,
  DEFAULT_LAB_RPG_STATE,
  normalizeLabRpgState,
  purchaseOrSelectRoomTheme,
  purchaseRoomItem,
  ROOM_CATALOG,
  ROOM_THEMES,
  STARTER_LAB_COINS,
  toggleEquipRoomItem,
} from "@/lib/lab-rpg";

describe("Rebalanced Coin Economy & Expanded 15-item Shop", () => {
  it("uses 0 starter coins and +2 / +4 / +12 formula", () => {
    expect(STARTER_LAB_COINS).toBe(0);
    const serverCoins = computeServerEarnedCoins({
      totalHabitTicks: 20, // 40
      totalTasksDone: 5, // 20
      totalQuestsDone: 3, // 36
      totalXp: 9999, // ignored under rebalanced formula
    });
    expect(serverCoins).toBe(96);
  });

  it("contains 15 unique catalog items (55..450) and 4 unique room themes", () => {
    expect(ROOM_CATALOG.length).toBe(15);
    const ids = new Set(ROOM_CATALOG.map((item) => item.id));
    expect(ids.size).toBe(15);
    for (const item of ROOM_CATALOG) {
      expect(item.price).toBeGreaterThanOrEqual(55);
      expect(item.price).toBeLessThanOrEqual(450);
    }

    expect(ROOM_THEMES.length).toBe(4);
    const themeIds = new Set(ROOM_THEMES.map((theme) => theme.id));
    expect(themeIds.size).toBe(4);
    expect(ROOM_THEMES.find((t) => t.id === "sunset_loft")?.price).toBe(300);
  });

  it("deduplicates owned items and never returns negative balance for legacy owners", () => {
    const wallet = computeCoinWallet({
      serverEarnedCoins: 300,
      ownedItemIds: ["desk_lamp", "desk_lamp", "monstera_pot"], // 65 + 85 = 150
      ownedThemeIds: ["warm_cream", "matcha_calm", "matcha_calm"], // 0 + 140 = 140
    });
    expect(wallet.spentCoins).toBe(290);
    expect(wallet.balance).toBe(10);

    const legacySafe = computeCoinWallet({
      serverEarnedCoins: 10,
      ownedItemIds: ["sleeping_cat", "fairy_lanterns"],
    });
    expect(legacySafe.balance).toBe(0);
  });

  it("validates purchase, prevents double-buy/overspend, and auto-equips", () => {
    const baseState = DEFAULT_LAB_RPG_STATE;
    const lowWallet = { totalEarned: 50, spentCoins: 0, balance: 50 };
    expect(purchaseRoomItem(baseState, lowWallet, "desk_lamp").ok).toBe(false);

    const okWallet = { totalEarned: 300, spentCoins: 0, balance: 300 };
    const bought = purchaseRoomItem(baseState, okWallet, "desk_lamp");
    expect(bought.ok).toBe(true);
    expect(bought.state.ownedItems).toEqual(["desk_lamp"]);
    expect(bought.state.equippedItems).toEqual(["desk_lamp"]);
    expect(baseState.ownedItems).toEqual([]);

    expect(purchaseRoomItem(bought.state, okWallet, "desk_lamp").reason).toBe(
      "OWNED"
    );

    const unequipped = toggleEquipRoomItem(bought.state, "desk_lamp");
    expect(unequipped.equippedItems).toEqual([]);
    const reequipped = toggleEquipRoomItem(unequipped, "desk_lamp");
    expect(reequipped.equippedItems).toEqual(["desk_lamp"]);

    const themeBuy = purchaseOrSelectRoomTheme(
      reequipped,
      { totalEarned: 300, spentCoins: 65, balance: 235 },
      "matcha_calm"
    );
    expect(themeBuy.ok).toBe(true);
    expect(themeBuy.purchased).toBe(true);
    expect(themeBuy.state.roomTheme).toBe("matcha_calm");
  });

  it("normalizes corrupt and legacy RPG state safely", () => {
    const norm = normalizeLabRpgState({
      ownedItems: ["sleeping_cat", "fake_item", "sleeping_cat"],
      equippedItems: ["monstera_pot", "sleeping_cat"],
      ownedThemes: ["invalid_theme"],
      roomTheme: "sunset_loft",
      activeBoss: { id: "old" },
      bossRewardCoins: 50,
    });
    expect(norm).toEqual({
      ownedItems: ["sleeping_cat"],
      equippedItems: ["sleeping_cat"],
      ownedThemes: ["warm_cream"],
      roomTheme: "warm_cream",
      lampDimmed: false,
    });
  });
});
