import { describe, expect, it } from "vitest";
import {
  applyBossAttack,
  claimBossVictory,
  computeBossSnapshot,
  computeCoinWallet,
  computeServerEarnedCoins,
  createActiveBoss,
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
      bossRewardCoins: 45,
      ownedItemIds: ["desk_lamp", "desk_lamp", "monstera_pot"], // 30 + 40 (dup ignored)
      ownedThemeIds: ["warm_cream", "matcha_calm", "matcha_calm"], // 0 + 50
    });

    expect(wallet.totalEarned).toBe(275);
    expect(wallet.spentCoins).toBe(120);
    expect(wallet.balance).toBe(155);
  });

  it("never returns negative wallet balance even if spent exceeds earned", () => {
    const wallet = computeCoinWallet({
      serverEarnedCoins: 10,
      bossRewardCoins: 0,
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

  it("normalizes corrupt RPG state safely", () => {
    const norm = normalizeLabRpgState({
      ownedItems: ["desk_lamp", "fake_item", "desk_lamp"],
      equippedItems: ["monstera_pot", "desk_lamp"], // unowned monstera stripped
      ownedThemes: ["invalid_theme"],
      roomTheme: "midnight_cozy", // unowned -> reset to warm_cream
      bossRewardCoins: -50,
    });
    expect(norm.ownedItems).toEqual(["desk_lamp"]);
    expect(norm.equippedItems).toEqual(["desk_lamp"]);
    expect(norm.ownedThemes).toEqual(["warm_cream"]);
    expect(norm.roomTheme).toBe("warm_cream");
    expect(norm.bossRewardCoins).toBe(0);
  });
});

describe("Boss Fight RPG", () => {
  it("computes auto-damage strictly from delta above baseline and clamps HP to 0", () => {
    const boss = createActiveBoss({
      id: "boss-1",
      name: "PTS Matematika",
      difficulty: "quiz", // 150 HP, +45 coins
      archetype: "formula_golem",
      createdDateKey: "2027-01-02",
      baseline: { tasksDone: 10, habitTicks: 20, questsDone: 3 },
    });

    // At baseline: 0 auto-damage
    const initialSnap = computeBossSnapshot(boss, {
      tasksDone: 10,
      habitTicks: 20,
      questsDone: 3,
    });
    expect(initialSnap.currentHp).toBe(150);
    expect(initialSnap.autoDamage).toBe(0);
    expect(initialSnap.isDefeated).toBe(false);

    // Undo below baseline must clamp delta to 0
    const undoSnap = computeBossSnapshot(boss, {
      tasksDone: 5,
      habitTicks: 10,
      questsDone: 1,
    });
    expect(undoSnap.autoDamage).toBe(0);

    // +2 tasks (50) + +3 habitTicks (36) + +1 quest (40) = 126 DMG
    const progSnap = computeBossSnapshot(boss, {
      tasksDone: 12,
      habitTicks: 23,
      questsDone: 4,
    });
    expect(progSnap.autoDamage).toBe(126);
    expect(progSnap.currentHp).toBe(24);
  });

  it("triggers critical +10 DMG every 3rd manual attack and prevents double-claim", () => {
    const baseline = { tasksDone: 0, habitTicks: 0, questsDone: 0 };
    let boss = createActiveBoss({
      id: "boss-2",
      name: "Ulangan Bab 3",
      difficulty: "quiz", // 150 HP, +45 coins
      archetype: "memory_dragon",
      createdDateKey: "2027-01-02",
      baseline,
    });

    const a1 = applyBossAttack(boss, "focus_session"); // 45
    expect(a1.isCritical).toBe(false);
    expect(a1.damageDealt).toBe(45);
    boss = a1.boss;

    const a2 = applyBossAttack(boss, "focus_session"); // 45 (total 90)
    expect(a2.isCritical).toBe(false);
    boss = a2.boss;

    // Cannot claim before HP reaches 0
    const earlyClaim = claimBossVictory(
      { ...DEFAULT_LAB_RPG_STATE, activeBoss: boss },
      baseline,
      "2027-01-02"
    );
    expect(earlyClaim.ok).toBe(false);

    const a3 = applyBossAttack(boss, "focus_session"); // 45 + 10 crit = 55 (total 145)
    expect(a3.isCritical).toBe(true);
    expect(a3.damageDealt).toBe(55);
    boss = a3.boss;

    const a4 = applyBossAttack(boss, "summary_notes"); // +20 -> 165 >= 150
    boss = a4.boss;

    const snap = computeBossSnapshot(boss, baseline);
    expect(snap.currentHp).toBe(0);
    expect(snap.isDefeated).toBe(true);

    const claimed = claimBossVictory(
      { ...DEFAULT_LAB_RPG_STATE, activeBoss: boss },
      baseline,
      "2027-01-02"
    );
    expect(claimed.ok).toBe(true);
    expect(claimed.rewardGranted).toBe(45);
    expect(claimed.state.bossRewardCoins).toBe(45);
    expect(claimed.state.activeBoss).toBeNull();
    expect(claimed.state.defeatedBosses.length).toBe(1);

    // Double claim blocked
    const claimedAgain = claimBossVictory(claimed.state, baseline, "2027-01-02");
    expect(claimedAgain.ok).toBe(false);
    expect(claimedAgain.rewardGranted).toBe(0);
    expect(claimedAgain.state.bossRewardCoins).toBe(45);
  });
});
