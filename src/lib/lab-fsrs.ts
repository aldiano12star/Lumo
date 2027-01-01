import {
  createEmptyCard,
  fsrs,
  generatorParameters,
  Rating,
  type Card,
  type Grade,
} from "ts-fsrs";
import { getWibDateKey } from "@/lib/date-wib";

export const FSRS_STORAGE_KEY = "lumo:lab:fsrs:v1";
export const MAX_FSRS_CARDS = 400;
export const MAX_FSRS_DECKS = 30;

export interface FsrsDeck {
  id: string;
  name: string;
  accentHex?: string;
}

export interface SerializedFsrsCard {
  due: string;
  stability: number;
  difficulty: number;
  scheduled_days: number;
  reps: number;
  lapses: number;
  learning_steps: number;
  state: number;
  last_review?: string;
}

export interface FsrsCardItem {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string;
  tags?: string[];
  fsrsCard: SerializedFsrsCard;
  createdAt: string;
  updatedAt: string;
}

export interface FsrsStoreState {
  decks: FsrsDeck[];
  cards: FsrsCardItem[];
  totalReviews: number;
  reviewedToday: number;
  lastReviewDateWib: string;
}

const scheduler = fsrs(
  generatorParameters({
    enable_fuzz: false,
    maximum_interval: 365,
  })
);

function parseValidDate(val: unknown, fallback: Date): Date {
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val;
  }
  if (typeof val === "string" || typeof val === "number") {
    const dt = new Date(val);
    if (!Number.isNaN(dt.getTime())) return dt;
  }
  return new Date(fallback.getTime());
}

function nonNegNum(val: unknown, fallback = 0): number {
  if (typeof val !== "number" || !Number.isFinite(val)) return fallback;
  return Math.max(0, val);
}

function nonNegInt(val: unknown, fallback = 0): number {
  return Math.floor(nonNegNum(val, fallback));
}

export function serializeFsrsCard(card: Card): SerializedFsrsCard {
  const due = parseValidDate(card.due, new Date());
  const out: SerializedFsrsCard = {
    due: due.toISOString(),
    stability: nonNegNum(card.stability),
    difficulty: nonNegNum(card.difficulty),
    scheduled_days: nonNegInt(card.scheduled_days),
    reps: nonNegInt(card.reps),
    lapses: nonNegInt(card.lapses),
    learning_steps: nonNegInt(card.learning_steps),
    state: Math.min(3, nonNegInt(card.state)),
  };
  if (card.last_review !== undefined && card.last_review !== null) {
    const last = new Date(card.last_review);
    if (!Number.isNaN(last.getTime())) {
      out.last_review = last.toISOString();
    }
  }
  return out;
}

export function deserializeFsrsCard(
  raw: SerializedFsrsCard,
  fallbackNow: Date = new Date()
): Card {
  const due = parseValidDate(raw?.due, fallbackNow);
  const base = createEmptyCard(due);
  const lastReview =
    raw?.last_review && !Number.isNaN(new Date(raw.last_review).getTime())
      ? new Date(raw.last_review)
      : undefined;

  return {
    ...base,
    due,
    stability: nonNegNum(raw?.stability),
    difficulty: nonNegNum(raw?.difficulty),
    scheduled_days: nonNegInt(raw?.scheduled_days),
    reps: nonNegInt(raw?.reps),
    lapses: nonNegInt(raw?.lapses),
    learning_steps: nonNegInt(raw?.learning_steps),
    state: Math.min(3, nonNegInt(raw?.state)) as Card["state"],
    last_review: lastReview,
  };
}

export function formatIntervalId(dueDate: Date, now: Date): string {
  const diffMs = Math.max(0, dueDate.getTime() - now.getTime());
  const diffMin = Math.round(diffMs / 60_000);
  if (diffMin < 1) return "< 1 mnt";
  if (diffMin < 60) return `${diffMin} mnt`;

  const diffHours = Math.round(diffMs / 3_600_000);
  if (diffHours < 24) return `${diffHours} jam`;

  const diffDays = Math.round(diffMs / 86_400_000);
  if (diffDays < 14) return `${diffDays} hari`;
  if (diffDays < 60) return `${Math.round(diffDays / 7)} minggu`;
  return `${Math.round(diffDays / 30)} bulan`;
}

export type FsrsRatingOption = {
  rating: Grade;
  keyNum: 1 | 2 | 3 | 4;
  label: "Ulang" | "Sulit" | "Pas" | "Mudah";
  intervalLabel: string;
  nextDueIso: string;
};

const RATING_META: Array<{
  rating: Grade;
  keyNum: 1 | 2 | 3 | 4;
  label: "Ulang" | "Sulit" | "Pas" | "Mudah";
}> = [
  { rating: Rating.Again, keyNum: 1, label: "Ulang" },
  { rating: Rating.Hard, keyNum: 2, label: "Sulit" },
  { rating: Rating.Good, keyNum: 3, label: "Pas" },
  { rating: Rating.Easy, keyNum: 4, label: "Mudah" },
];

export function previewCardRatings(
  item: FsrsCardItem,
  now: Date = new Date()
): FsrsRatingOption[] {
  const card = deserializeFsrsCard(item.fsrsCard, now);
  const outcomes = scheduler.repeat(card, now);

  return RATING_META.map((meta) => {
    const nextCard = outcomes[meta.rating].card;
    const due = parseValidDate(nextCard.due, now);
    return {
      rating: meta.rating,
      keyNum: meta.keyNum,
      label: meta.label,
      intervalLabel: formatIntervalId(due, now),
      nextDueIso: due.toISOString(),
    };
  });
}

export function applyCardRating(
  item: FsrsCardItem,
  rating: Grade,
  now: Date = new Date()
): { card: FsrsCardItem; intervalLabel: string; nextDueIso: string } {
  const card = deserializeFsrsCard(item.fsrsCard, now);
  const outcomes = scheduler.repeat(card, now);
  const nextCard = outcomes[rating].card;
  const serialized = serializeFsrsCard(nextCard);
  const nextDue = parseValidDate(nextCard.due, now);

  return {
    card: {
      ...item,
      fsrsCard: serialized,
      updatedAt: now.toISOString(),
    },
    intervalLabel: formatIntervalId(nextDue, now),
    nextDueIso: serialized.due,
  };
}

export function getDueCards(
  cards: FsrsCardItem[],
  deckId: string | "ALL",
  now: Date = new Date()
): FsrsCardItem[] {
  const nowMs = now.getTime();
  return cards
    .filter((c) => {
      if (deckId !== "ALL" && c.deckId !== deckId) return false;
      const due = parseValidDate(c.fsrsCard.due, now);
      return due.getTime() <= nowMs;
    })
    .slice()
    .sort(
      (a, b) =>
        parseValidDate(a.fsrsCard.due, now).getTime() -
        parseValidDate(b.fsrsCard.due, now).getTime()
    );
}

export interface DeckStats {
  totalCount: number;
  dueNow: number;
  newCount: number;
  learningCount: number;
  masteredCount: number;
  nextDueDate: string | null;
}

export function getDeckStats(
  cards: FsrsCardItem[],
  deckId: string | "ALL",
  now: Date = new Date()
): DeckStats {
  const scoped =
    deckId === "ALL" ? cards : cards.filter((c) => c.deckId === deckId);
  const nowMs = now.getTime();

  let dueNow = 0;
  let newCount = 0;
  let learningCount = 0;
  let masteredCount = 0;
  let nextDueMs: number | null = null;

  for (const c of scoped) {
    const dueMs = parseValidDate(c.fsrsCard.due, now).getTime();
    if (dueMs <= nowMs) {
      dueNow += 1;
    } else if (nextDueMs === null || dueMs < nextDueMs) {
      nextDueMs = dueMs;
    }

    if (c.fsrsCard.reps === 0 || c.fsrsCard.state === 0) {
      newCount += 1;
    } else if (c.fsrsCard.stability >= 14 || c.fsrsCard.scheduled_days >= 14) {
      masteredCount += 1;
    } else {
      learningCount += 1;
    }
  }

  return {
    totalCount: scoped.length,
    dueNow,
    newCount,
    learningCount,
    masteredCount,
    nextDueDate: nextDueMs !== null ? new Date(nextDueMs).toISOString() : null,
  };
}

// ==========================================
// 3 STARTER DECKS (12 KARTU SIAP PAKAI)
// ==========================================

export const STARTER_FSRS_DECKS: readonly FsrsDeck[] = [
  { id: "deck-mtk-wajib", name: "Matematika Wajib", accentHex: "#D86A4C" },
  { id: "deck-b-jawa", name: "Bahasa Jawa", accentHex: "#D98A2B" },
  { id: "deck-eng-vocab", name: "English Vocab", accentHex: "#5C809E" },
] as const;

interface StarterCardSeed {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string;
}

const STARTER_CARD_SEEDS: readonly StarterCardSeed[] = [
  // Matematika Wajib (4)
  {
    id: "starter-mtk-1",
    deckId: "deck-mtk-wajib",
    front: "Tuliskan Identitas Pythagoras utama dalam trigonometri!",
    back: "sin²(x) + cos²(x) = 1",
    hint: "Berawal dari persamaan lingkaran satuan x² + y² = 1.",
  },
  {
    id: "starter-mtk-2",
    deckId: "deck-mtk-wajib",
    front: "Apa sifat utama hubungan fungsi f(x) dan inversnya f⁻¹(x)?",
    back: "(f ∘ f⁻¹)(x) = x dan (f⁻¹ ∘ f)(x) = x. Grafiknya simetris terhadap garis y = x.",
    hint: "Bayangkan menukar posisi x dan y.",
  },
  {
    id: "starter-mtk-3",
    deckId: "deck-mtk-wajib",
    front: "Bagaimana cara membaca dan menghitung komposisi (f ∘ g)(x)?",
    back: "f(g(x)) — substitusikan hasil fungsi g(x) terlebih dulu ke dalam fungsi f.",
    hint: "Kerjakan selalu dari fungsi paling dalam (kanan).",
  },
  {
    id: "starter-mtk-4",
    deckId: "deck-mtk-wajib",
    front: "Apa hubungan Sudut Pusat dan Sudut Keliling lingkaran yang menghadap busur sama?",
    back: "Sudut Pusat = 2 × Sudut Keliling.",
    hint: "Sudut di titik pusat selalu lebih lebar.",
  },
  // Bahasa Jawa (4)
  {
    id: "starter-jw-1",
    deckId: "deck-b-jawa",
    front: "Apa tujuan utama Paugeran Sriwedari dalam penulisan Aksara Jawa?",
    back: "Pedoman ejaan baku penulisan Aksara Jawa Latin/Hanacaraka agar seragam & tidak membingungkan.",
    hint: "Disusun dari kesepakatan Kongres Bahasa Jawa di Sriwedari, Solo.",
  },
  {
    id: "starter-jw-2",
    deckId: "deck-b-jawa",
    front: "Berapa Guru Gatra tembang Durma?",
    back: "7 gatra: 12a, 7i, 6a, 7a, 8i, 5a, 7i.",
    hint: "Wataknya tegas, bersemangat, dan sering menggambarkan perjuangan.",
  },
  {
    id: "starter-jw-3",
    deckId: "deck-b-jawa",
    front: "Sebutkan Krama Inggil dari kata: mangan, turu, lunga!",
    back: "Mangan → Dhahar · Turu → Sare · Lunga → Tindak.",
    hint: "Digunakan untuk menghormati orang yang lebih tua.",
  },
  {
    id: "starter-jw-4",
    deckId: "deck-b-jawa",
    front: "Apa fungsi Sandhangan Swara dalam Aksara Jawa?",
    back: "Mengubah bunyi vokal dasar /a/ menjadi i (wulu), u (suku), é (taling), ê (pepet), atau o (taling tarung).",
    hint: "Di Jawa sering disebut sandhangan pembentuk vokal.",
  },
  // English Vocab (4)
  {
    id: "starter-en-1",
    deckId: "deck-eng-vocab",
    front: "resilient (adj.)",
    back: "Tangguh / cepat pulih dari kesulitan.\nContoh: She stayed resilient during exam week.",
    hint: "Sering dipakai untuk sifat mental atau sistem yang tahan banting.",
  },
  {
    id: "starter-en-2",
    deckId: "deck-eng-vocab",
    front: "mitigate (v.)",
    back: "Mengurangi dampak buruk / meringankan risiko.\nContoh: Good planning helps mitigate stress.",
    hint: "Sinonim dekat: reduce, lessen, ease.",
  },
  {
    id: "starter-en-3",
    deckId: "deck-eng-vocab",
    front: "pragmatic (adj.)",
    back: "Praktis & realistis dalam menyelesaikan masalah.\nContoh: Let's take a pragmatic approach.",
    hint: "Lawan dari terlalu teoritis atau idealistis.",
  },
  {
    id: "starter-en-4",
    deckId: "deck-eng-vocab",
    front: "cohesive (adj.)",
    back: "Padu, saling menyatu & runtut (sering untuk esai/tim).\nContoh: Her essay has a cohesive flow.",
    hint: "Berasal dari kata cohesion (keterpaduan).",
  },
] as const;

export function createStarterFsrsStore(now: Date = new Date()): FsrsStoreState {
  const iso = now.toISOString();
  const emptyCard = serializeFsrsCard(createEmptyCard(now));
  return {
    decks: STARTER_FSRS_DECKS.map((d) => ({ ...d })),
    cards: STARTER_CARD_SEEDS.map((seed) => ({
      id: seed.id,
      deckId: seed.deckId,
      front: seed.front,
      back: seed.back,
      hint: seed.hint,
      fsrsCard: { ...emptyCard },
      createdAt: iso,
      updatedAt: iso,
    })),
    totalReviews: 0,
    reviewedToday: 0,
    lastReviewDateWib: getWibDateKey(now),
  };
}

export function restoreStarterDecks(
  store: FsrsStoreState,
  now: Date = new Date()
): { store: FsrsStoreState; addedCount: number } {
  const deckMap = new Map(store.decks.map((d) => [d.id, d]));
  const cardIdSet = new Set(store.cards.map((c) => c.id));
  const nextDecks = [...store.decks];
  const nextCards = [...store.cards];
  const iso = now.toISOString();
  const emptyCard = serializeFsrsCard(createEmptyCard(now));

  for (const d of STARTER_FSRS_DECKS) {
    if (!deckMap.has(d.id)) {
      nextDecks.push({ ...d });
      deckMap.set(d.id, d);
    }
  }

  let addedCount = 0;
  for (const seed of STARTER_CARD_SEEDS) {
    if (!cardIdSet.has(seed.id) && nextCards.length < MAX_FSRS_CARDS) {
      nextCards.push({
        id: seed.id,
        deckId: seed.deckId,
        front: seed.front,
        back: seed.back,
        hint: seed.hint,
        fsrsCard: { ...emptyCard },
        createdAt: iso,
        updatedAt: iso,
      });
      cardIdSet.add(seed.id);
      addedCount += 1;
    }
  }

  return {
    store: {
      ...store,
      decks: nextDecks,
      cards: nextCards,
    },
    addedCount,
  };
}

export function normalizeFsrsStore(
  raw: unknown,
  todayWibKey: string = getWibDateKey(),
  fallbackNow: Date = new Date()
): FsrsStoreState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return createStarterFsrsStore(fallbackNow);
  }
  const obj = raw as Record<string, unknown>;

  const decks: FsrsDeck[] = [];
  const deckIds = new Set<string>();
  if (Array.isArray(obj.decks)) {
    for (const d of obj.decks) {
      if (decks.length >= MAX_FSRS_DECKS) break;
      if (!d || typeof d !== "object" || Array.isArray(d)) continue;
      const rec = d as Record<string, unknown>;
      const id =
        typeof rec.id === "string" && rec.id.trim() ? rec.id.trim().slice(0, 64) : "";
      const name =
        typeof rec.name === "string" && rec.name.trim()
          ? rec.name.trim().slice(0, 50)
          : "";
      if (!id || !name || deckIds.has(id)) continue;
      deckIds.add(id);
      decks.push({
        id,
        name,
        accentHex:
          typeof rec.accentHex === "string" && /^#[0-9a-fA-F]{6}$/.test(rec.accentHex)
            ? rec.accentHex
            : undefined,
      });
    }
  }

  const cards: FsrsCardItem[] = [];
  const cardIds = new Set<string>();
  if (Array.isArray(obj.cards)) {
    for (const c of obj.cards) {
      if (cards.length >= MAX_FSRS_CARDS) break;
      if (!c || typeof c !== "object" || Array.isArray(c)) continue;
      const rec = c as Record<string, unknown>;
      const id =
        typeof rec.id === "string" && rec.id.trim() ? rec.id.trim().slice(0, 64) : "";
      const deckId =
        typeof rec.deckId === "string" && deckIds.has(rec.deckId)
          ? rec.deckId
          : "";
      const front =
        typeof rec.front === "string" && rec.front.trim()
          ? rec.front.trim().slice(0, 500)
          : "";
      const back =
        typeof rec.back === "string" && rec.back.trim()
          ? rec.back.trim().slice(0, 1000)
          : "";
      if (!id || !deckId || !front || !back || cardIds.has(id)) continue;
      cardIds.add(id);

      const rawCard =
        rec.fsrsCard && typeof rec.fsrsCard === "object"
          ? deserializeFsrsCard(rec.fsrsCard as SerializedFsrsCard, fallbackNow)
          : createEmptyCard(fallbackNow);

      cards.push({
        id,
        deckId,
        front,
        back,
        hint:
          typeof rec.hint === "string" && rec.hint.trim()
            ? rec.hint.trim().slice(0, 240)
            : undefined,
        tags: Array.isArray(rec.tags)
          ? rec.tags
              .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
              .map((t) => t.trim().slice(0, 24))
              .slice(0, 5)
          : undefined,
        fsrsCard: serializeFsrsCard(rawCard),
        createdAt: parseValidDate(rec.createdAt, fallbackNow).toISOString(),
        updatedAt: parseValidDate(rec.updatedAt, fallbackNow).toISOString(),
      });
    }
  }

  const lastDate =
    typeof obj.lastReviewDateWib === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(obj.lastReviewDateWib)
      ? obj.lastReviewDateWib
      : todayWibKey;

  return {
    decks,
    cards,
    totalReviews: nonNegInt(obj.totalReviews),
    reviewedToday: lastDate === todayWibKey ? nonNegInt(obj.reviewedToday) : 0,
    lastReviewDateWib: todayWibKey,
  };
}

export function loadFsrsStore(): FsrsStoreState {
  const now = new Date();
  const todayKey = getWibDateKey(now);
  if (typeof window === "undefined") {
    return createStarterFsrsStore(now);
  }
  try {
    const raw = window.localStorage.getItem(FSRS_STORAGE_KEY);
    if (!raw) return createStarterFsrsStore(now);
    const parsed = JSON.parse(raw);
    return normalizeFsrsStore(parsed, todayKey, now);
  } catch {
    return createStarterFsrsStore(now);
  }
}

export function saveFsrsStore(store: FsrsStoreState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(FSRS_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota or private mode issues
  }
}

export function exportFsrsJson(store: FsrsStoreState): string {
  return JSON.stringify(
    {
      version: 1,
      exportedAt: new Date().toISOString(),
      decks: store.decks,
      cards: store.cards,
    },
    null,
    2
  );
}

export function parseImportFsrsJson(
  jsonText: string,
  todayWibKey: string = getWibDateKey(),
  fallbackNow: Date = new Date()
): { ok: true; store: FsrsStoreState } | { ok: false; error: string } {
  const trimmed = jsonText.trim();
  if (!trimmed) {
    return { ok: false, error: "Teks JSON masih kosong." };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "Format JSON tidak valid atau terpotong." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Struktur JSON harus berupa objek decks & cards." };
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.decks) || !Array.isArray(obj.cards)) {
    return { ok: false, error: "Data impor wajib memiliki array decks dan cards." };
  }

  if (obj.cards.length > MAX_FSRS_CARDS) {
    return {
      ok: false,
      error: `Maksimal ${MAX_FSRS_CARDS} kartu per impor agar tetap ringan.`,
    };
  }

  const normalized = normalizeFsrsStore(obj, todayWibKey, fallbackNow);
  if (normalized.decks.length === 0 || normalized.cards.length === 0) {
    return {
      ok: false,
      error: "Tidak ada deck/kartu valid yang dapat diimpor.",
    };
  }

  return { ok: true, store: normalized };
}

export function createNewFsrsCard(params: {
  id: string;
  deckId: string;
  front: string;
  back: string;
  hint?: string;
  now?: Date;
}): FsrsCardItem {
  const now = params.now ?? new Date();
  const iso = now.toISOString();
  return {
    id: params.id,
    deckId: params.deckId,
    front: params.front.trim().slice(0, 500),
    back: params.back.trim().slice(0, 1000),
    hint: params.hint?.trim() ? params.hint.trim().slice(0, 240) : undefined,
    fsrsCard: serializeFsrsCard(createEmptyCard(now)),
    createdAt: iso,
    updatedAt: iso,
  };
}
