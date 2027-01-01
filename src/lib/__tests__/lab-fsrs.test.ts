import { describe, expect, it } from "vitest";
import { createEmptyCard, Rating } from "ts-fsrs";
import {
  applyCardRating,
  createNewFsrsCard,
  createStarterFsrsStore,
  deserializeFsrsCard,
  exportFsrsJson,
  getDeckStats,
  getDueCards,
  normalizeFsrsStore,
  parseImportFsrsJson,
  previewCardRatings,
  restoreStarterDecks,
  serializeFsrsCard,
} from "@/lib/lab-fsrs";

describe("ts-fsrs Serialization & Store Safety", () => {
  it("serializes and deserializes Date fields cleanly without Invalid Date", () => {
    const now = new Date("2027-01-02T05:00:00.000Z");
    const empty = createEmptyCard(now);
    const serialized = serializeFsrsCard({ ...empty, last_review: now });

    expect(typeof serialized.due).toBe("string");
    expect(typeof serialized.last_review).toBe("string");

    const restored = deserializeFsrsCard(serialized, now);
    expect(restored.due instanceof Date).toBe(true);
    expect(Number.isNaN(restored.due.getTime())).toBe(false);
    expect(restored.due.toISOString()).toBe(now.toISOString());
    expect(restored.last_review?.toISOString()).toBe(now.toISOString());

    // Corrupt date fallback
    const safe = deserializeFsrsCard(
      { ...serialized, due: "not-a-date", last_review: "broken" },
      now
    );
    expect(safe.due.toISOString()).toBe(now.toISOString());
    expect(safe.last_review).toBeUndefined();
  });

  it("initializes 3 starter decks with 12 valid cards and restores safely", () => {
    const now = new Date("2027-01-02T05:00:00.000Z");
    const store = createStarterFsrsStore(now);
    expect(store.decks.length).toBe(3);
    expect(store.cards.length).toBe(12);

    const trimmed = { ...store, cards: store.cards.slice(0, 5) };
    const restored = restoreStarterDecks(trimmed, now);
    expect(restored.addedCount).toBe(7);
    expect(restored.store.cards.length).toBe(12);
  });

  it("resets reviewedToday across WIB day boundary and rejects corrupt imports", () => {
    const norm = normalizeFsrsStore(
      {
        decks: [{ id: "d1", name: "Test" }],
        cards: [
          {
            id: "c1",
            deckId: "d1",
            front: "Q",
            back: "A",
            fsrsCard: { due: "invalid", stability: -1, difficulty: 2 },
          },
        ],
        totalReviews: 9,
        reviewedToday: 4,
        lastReviewDateWib: "2027-01-01",
      },
      "2027-01-02"
    );
    expect(norm.reviewedToday).toBe(0);
    expect(norm.totalReviews).toBe(9);
    expect(norm.cards[0].fsrsCard.stability).toBe(0);

    expect(parseImportFsrsJson("{").ok).toBe(false);
    expect(parseImportFsrsJson('{"decks":[],"cards":[]}').ok).toBe(false);
    expect(parseImportFsrsJson("").ok).toBe(false);

    const exported = exportFsrsJson(createStarterFsrsStore());
    const reimported = parseImportFsrsJson(exported);
    expect(reimported.ok).toBe(true);
    if (reimported.ok) {
      expect(reimported.store.cards.length).toBe(12);
    }
  });
});

describe("FSRS Scheduling & Deck Stats", () => {
  it("previews 4 ratings with non-decreasing due schedule and updates reps on review", () => {
    const now = new Date("2027-01-02T05:00:00.000Z");
    const card = createNewFsrsCard({
      id: "t1",
      deckId: "deck-mtk-wajib",
      front: "2 + 2?",
      back: "4",
      now,
    });

    const previews = previewCardRatings(card, now);
    expect(previews.length).toBe(4);
    expect(previews.map((p) => p.label)).toEqual([
      "Ulang",
      "Sulit",
      "Pas",
      "Mudah",
    ]);

    const t0 = new Date(previews[0].nextDueIso).getTime();
    const t1 = new Date(previews[1].nextDueIso).getTime();
    const t2 = new Date(previews[2].nextDueIso).getTime();
    const t3 = new Date(previews[3].nextDueIso).getTime();
    expect(t0).toBeLessThanOrEqual(t1);
    expect(t1).toBeLessThanOrEqual(t2);
    expect(t2).toBeLessThanOrEqual(t3);

    const updated = applyCardRating(card, Rating.Easy, now);
    expect(updated.card.fsrsCard.reps).toBe(1);
    expect(card.fsrsCard.reps).toBe(0); // non-mutating
    expect(new Date(updated.nextDueIso).getTime()).toBeGreaterThan(now.getTime());

    const dueAfter = getDueCards([updated.card], "ALL", now);
    expect(dueAfter.length).toBe(0);

    const stats = getDeckStats([updated.card], "ALL", now);
    expect(stats.totalCount).toBe(1);
    expect(stats.dueNow).toBe(0);
    expect(stats.nextDueDate).toBe(updated.nextDueIso);
  });
});
