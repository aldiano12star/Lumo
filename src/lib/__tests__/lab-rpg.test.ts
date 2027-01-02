import { describe, expect, it } from "vitest";
import {
  computeCoinWallet,
  computeServerEarnedCoins,
  DEFAULT_LAB_RPG_STATE,
  normalizeLabRpgState,
  purchaseOrSelectRoomTheme,
  purchaseRoomItem,
  STARTER_LAB_COINS,
  toggleEquipRoomItem,
} from "@/lib/lab-rpg";

describe("Coin Economy & Wallet", () => {
  it("computes starter coins + XP + quests and deduplicates owned items", () => {
    const serverCoins = computeServerEarnedCoins({
      totalXp: 120,
      totalQuestsDone: 2,
    });
    expect(serverCoins).toBe(STARTER_LAB_COINS + 120 + 50);

    const wallet = computeCoinWallet({
      serverEarnedCoins: serverCoins,
      ownedItemIds: ["desk_lamp", "desk_lamp", "monstera_pot"], // 30 + 40 (dup ignored)
      ownedThemeIds: ["warm_cream", "matcha_calm", "matcha_calm"], // 0 + 50
    });

    expect(wallet.totalEarned).toBe(230);
    expect(wallet.spentCoins).toBe(120);
    expect(wallet.balance).toBe(110);
  });

  it("never returns negative wallet balance even if spent exceeds earned", () => {
    const wallet = computeCoinWallet({
      serverEarnedCoins: 10,
      ownedItemIds: ["fairy_lanterns", "coding_desk"],
    });
    expect(wallet.balance).toBe(0);
  });

  it("validates purchase, prevents double-buy/overspend, and auto-equips", () => {
    const baseState = DEFAULT_LAB_RPG_STATE;
    const lowWallet = { totalEarned: 20, spentCoins: 0, balance: 20 };
    const failLow = purchaseRoomItem(baseState, lowWallet, "desk_lamp");
    expect(failLow.ok).toBe(false);
    expect(failLow.reason).toBe("INSUFFICIENT");

    const okWallet = { totalEarned: 100, spentCoins: 0, balance: 100 };
    const bought = purchaseRoomItem(baseState, okWallet, "desk_lamp");
    expect(bought.ok).toBe(true);
    expect(bought.state.ownedItems).toEqual(["desk_lamp"]);
    expect(bought.state.equippedItems).toEqual(["desk_lamp"]);

    // Original state must not mutate
    expect(baseState.ownedItems).toEqual([]);

    const dup = purchaseRoomItem(bought.state, okWallet, "desk_lamp");
    expect(dup.ok).toBe(false);
    expect(dup.reason).toBe("OWNED");

    const unequipped = toggleEquipRoomItem(bought.state, "desk_lamp");
    expect(unequipped.equippedItems).toEqual([]);
    const reequipped = toggleEquipRoomItem(unequipped, "desk_lamp");
    expect(reequipped.equippedItems).toEqual(["desk_lamp"]);

    // Theme buy & select
    const themeBuy = purchaseOrSelectRoomTheme(
      reequipped,
      { totalEarned: 100, spentCoins: 30, balance: 70 },
      "matcha_calm"
    );
    expect(themeBuy.ok).toBe(true);
    expect(themeBuy.purchased).toBe(true);
    expect(themeBuy.state.roomTheme).toBe("matcha_calm");
  });

  it("normalizes corrupt and legacy RPG state safely without errors", () => {
    const norm = normalizeLabRpgState({
      ownedItems: ["desk_lamp", "fake_item", "desk_lamp"],
      equippedItems: ["monstera_pot", "desk_lamp"], // unowned monstera stripped
      ownedThemes: ["invalid_theme"],
      roomTheme: "midnight_cozy", // unowned -> reset to warm_cream
      // Legacy removed Boss Fight fields from older localStorage
      activeBoss: { id: "old", name: "Old Boss" },
      defeatedBosses: [{ id: "d1" }],
      bossRewardCoins: -50,
    });
    expect(norm).toEqual({
      ownedItems: ["desk_lamp"],
      equippedItems: ["desk_lamp"],
      ownedThemes: ["warm_cream"],
      roomTheme: "warm_cream",
      lampDimmed: false,
    });
  });
});
