import { describe, expect, it } from "vitest";
import {
  canRetryOutboxItem,
  computeNextOutboxStateAfterAttempt,
  summarizeOutbox,
  validateOfflineDraft,
  type OfflineOutboxItem,
} from "@/lib/lab-offline-logic";
import {
  computeMiniGameAnswerScore,
  generateMiniGameQuestion,
  normalizeMiniGameScores,
  VOCAB_QUESTION_BANK,
} from "@/lib/lab-minigame";
import {
  buildThemeCssVariables,
  computeReadableForeground,
  DEFAULT_THEME_STUDIO_CONFIG,
  isValidHexColor,
} from "@/lib/lab-theme-studio";

describe("Offline-First Sync Outbox logic", () => {
  it("validates task and expense drafts safely", () => {
    expect(validateOfflineDraft({ kind: "task", title: " " }).ok).toBe(false);
    expect(
      validateOfflineDraft({ kind: "task", title: "PR Kimia Bab 3" }).ok
    ).toBe(true);

    expect(
      validateOfflineDraft({
        kind: "expense",
        amount: -5000,
        walletType: "CASH",
      }).ok
    ).toBe(false);
    expect(
      validateOfflineDraft({
        kind: "expense",
        amount: 12000,
        note: "Es teh",
        walletType: "CASH",
      }).ok
    ).toBe(true);
  });

  it("handles retry caps, summaries, and deterministic state transitions", () => {
    const base: OfflineOutboxItem = {
      id: 1,
      clientMutationId: "m1",
      kind: "task",
      payload: { title: "Uji" },
      status: "pending",
      retryCount: 0,
      createdAtIso: "2027-01-02T00:00:00.000Z",
    };

    expect(canRetryOutboxItem(base, 3)).toBe(true);

    const fail1 = computeNextOutboxStateAfterAttempt(base, {
      ok: false,
      error: "Offline",
    });
    expect(fail1.status).toBe("pending");
    expect(fail1.retryCount).toBe(1);

    const fail3 = computeNextOutboxStateAfterAttempt(
      { ...fail1, retryCount: 2 },
      { ok: false, error: "Timeout" },
      "2027-01-02T00:01:00.000Z",
      3
    );
    expect(fail3.status).toBe("failed");
    expect(canRetryOutboxItem(fail3, 3)).toBe(false);

    const synced = computeNextOutboxStateAfterAttempt(
      base,
      { ok: true },
      "2027-01-02T00:02:00.000Z"
    );
    expect(synced.status).toBe("synced");

    expect(summarizeOutbox([base, fail3, synced])).toEqual({
      pendingCount: 1,
      failedCount: 1,
      syncedCount: 1,
      activeCount: 2,
    });
  });
});

describe("Mini-Game engine", () => {
  it("keeps 24+ valid vocab items and generates questions containing correctAnswer", () => {
    expect(VOCAB_QUESTION_BANK.length).toBeGreaterThanOrEqual(24);
    const q1 = generateMiniGameQuestion("vocab_sprint");
    expect(q1.options.length).toBe(4);
    expect(q1.options).toContain(q1.correctAnswer);

    const q2 = generateMiniGameQuestion("formula_blitz");
    expect(q2.options.length).toBe(4);
    expect(q2.options).toContain(q2.correctAnswer);
  });

  it("computes combo scoring (+5 per 3 streak capped at +20) and normalizes corrupt scores", () => {
    expect(computeMiniGameAnswerScore(true, 0)).toEqual({
      pointsAdded: 10,
      nextStreak: 1,
      comboBonus: 0,
    });
    expect(computeMiniGameAnswerScore(true, 2)).toEqual({
      pointsAdded: 15,
      nextStreak: 3,
      comboBonus: 5,
    });
    expect(computeMiniGameAnswerScore(true, 15).comboBonus).toBe(20);
    expect(computeMiniGameAnswerScore(false, 8)).toEqual({
      pointsAdded: 0,
      nextStreak: 0,
      comboBonus: 0,
    });

    expect(
      normalizeMiniGameScores({ bestVocabScore: -10, bestFormulaScore: "oops" })
    ).toEqual({
      bestVocabScore: 0,
      bestFormulaScore: 0,
      totalGamesPlayed: 0,
      lastPlayedAtIso: null,
    });
  });
});

describe("Live Theme Studio math", () => {
  it("validates hex colors and picks WCAG-readable foreground colors", () => {
    expect(isValidHexColor("#D86A4C")).toBe(true);
    expect(isValidHexColor("red")).toBe(false);
    expect(isValidHexColor("#12345")).toBe(false);

    // Bright yellow background requires dark ink
    expect(computeReadableForeground("#F7E36A")).toBe("#1C201B");
    // Dark navy background requires light ink
    expect(computeReadableForeground("#1E2A3B")).toBe("#FFFBF4");
  });

  it("builds valid CSS variables matching globals.css token names", () => {
    const vars = buildThemeCssVariables(
      { ...DEFAULT_THEME_STUDIO_CONFIG, presetId: "ocean" },
      false
    );
    expect(vars["--primary"]).toBe("#3E6B8E");
    expect(vars["--primary-hover"]).toBeDefined();
    expect(vars["--primary-foreground"]).toBe("#FFFBF4");
    expect(vars["--accent-amber"]).toBeDefined();
  });
});
