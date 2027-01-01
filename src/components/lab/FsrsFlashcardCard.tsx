"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookMarked,
  Download,
  HelpCircle,
  Pencil,
  Plus,
  RotateCcw,
  RotateCw,
  Settings2,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import type { Grade } from "ts-fsrs";
import { useLab } from "@/components/lab/LabProvider";
import { CenterModal } from "@/components/ui/CenterModal";
import { toast } from "@/components/ui/Toast";
import { getWibDateKey } from "@/lib/date-wib";
import {
  applyCardRating,
  createNewFsrsCard,
  exportFsrsJson,
  formatIntervalId,
  getDeckStats,
  getDueCards,
  loadFsrsStore,
  parseImportFsrsJson,
  previewCardRatings,
  restoreStarterDecks,
  saveFsrsStore,
  type FsrsCardItem,
  type FsrsStoreState,
} from "@/lib/lab-fsrs";

const RATING_STYLES: Record<1 | 2 | 3 | 4, string> = {
  1: "border-danger/35 bg-danger/10 text-danger hover:bg-danger/15",
  2: "border-warning/35 bg-warning/10 text-warning hover:bg-warning/15",
  3: "border-success/35 bg-success/10 text-success hover:bg-success/15",
  4: "border-primary/35 bg-primary/10 text-primary hover:bg-primary/15",
};

function isTypingTarget(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  const tag = el.tagName.toLowerCase();
  return (
    tag === "input" ||
    tag === "textarea" ||
    tag === "select" ||
    el.isContentEditable
  );
}

export function FsrsFlashcardCard() {
  const { state, setFlag, playSfx } = useLab();

  const [store, setStore] = useState<FsrsStoreState | null>(null);
  const [selectedDeckId, setSelectedDeckId] = useState<string | "ALL">("ALL");
  const [isFlipped, setIsFlipped] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [freePracticeMode, setFreePracticeMode] = useState(false);
  const [freeIndex, setFreeIndex] = useState(0);
  const [tickNow, setTickNow] = useState(() => new Date());

  // Add / Edit modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [formDeckId, setFormDeckId] = useState<string>("__new__");
  const [formNewDeckName, setFormNewDeckName] = useState("");
  const [formFront, setFormFront] = useState("");
  const [formBack, setFormBack] = useState("");
  const [formHint, setFormHint] = useState("");

  // Manage list / Import / Export modal
  const [manageOpen, setManageOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importError, setImportError] = useState<string | null>(null);

  useEffect(() => {
    setStore(loadFsrsStore());
    setTickNow(new Date());
  }, []);

  const persistStore = useCallback((next: FsrsStoreState) => {
    setStore(next);
    saveFsrsStore(next);
  }, []);

  const dueCards = useMemo(() => {
    if (!store) return [];
    return getDueCards(store.cards, selectedDeckId, tickNow);
  }, [store, selectedDeckId, tickNow]);

  const deckScopedCards = useMemo(() => {
    if (!store) return [];
    return selectedDeckId === "ALL"
      ? store.cards
      : store.cards.filter((c) => c.deckId === selectedDeckId);
  }, [store, selectedDeckId]);

  const stats = useMemo(() => {
    if (!store) return null;
    return getDeckStats(store.cards, selectedDeckId, tickNow);
  }, [store, selectedDeckId, tickNow]);

  const activeCard: FsrsCardItem | null = freePracticeMode
    ? deckScopedCards[freeIndex % Math.max(1, deckScopedCards.length)] ?? null
    : dueCards[0] ?? null;

  const ratingPreviews = useMemo(() => {
    if (!activeCard || freePracticeMode) return [];
    return previewCardRatings(activeCard, tickNow);
  }, [activeCard, freePracticeMode, tickNow]);

  const handleRate = useCallback(
    (rating: Grade) => {
      if (!store || !activeCard || freePracticeMode) return;
      const now = new Date();
      const todayKey = getWibDateKey(now);
      const { card: updatedCard } = applyCardRating(activeCard, rating, now);

      const nextCards = store.cards.map((c) =>
        c.id === activeCard.id ? updatedCard : c
      );
      const nextStore: FsrsStoreState = {
        ...store,
        cards: nextCards,
        totalReviews: store.totalReviews + 1,
        reviewedToday:
          store.lastReviewDateWib === todayKey ? store.reviewedToday + 1 : 1,
        lastReviewDateWib: todayKey,
      };
      persistStore(nextStore);
      setIsFlipped(false);
      setShowHint(false);
      setTickNow(now);

      const remaining = getDueCards(nextCards, selectedDeckId, now).length;
      if (remaining === 0) {
        playSfx("questWin");
        toast.success("Mantap! Semua kartu siap review hari ini selesai.");
      } else {
        playSfx("habitStep", { step: Math.min(5, rating + 1), total: 5 });
      }
    },
    [store, activeCard, freePracticeMode, persistStore, selectedDeckId, playSfx]
  );

  // Desktop keyboard shortcuts: Space = flip, 1..4 = rate (when not in input/modal)
  useEffect(() => {
    if (!state.flags.fsrsCards || editorOpen || manageOpen) return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || isTypingTarget(e.target)) return;
      if (!activeCard) return;

      if (e.code === "Space" && document.activeElement === document.body) {
        e.preventDefault();
        setIsFlipped((prev) => !prev);
        playSfx("toggle");
        return;
      }

      if (isFlipped && !freePracticeMode) {
        const keyMap: Record<string, 1 | 2 | 3 | 4> = {
          "1": 1,
          "2": 2,
          "3": 3,
          "4": 4,
        };
        const num = keyMap[e.key];
        if (num) {
          const opt = ratingPreviews.find((r) => r.keyNum === num);
          if (opt) {
            e.preventDefault();
            handleRate(opt.rating);
          }
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [
    state.flags.fsrsCards,
    editorOpen,
    manageOpen,
    activeCard,
    isFlipped,
    freePracticeMode,
    ratingPreviews,
    handleRate,
    playSfx,
  ]);

  if (!state.flags.fsrsCards) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Flashcard FSRS
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("fsrsCards", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  function openNewCardEditor() {
    setEditingCardId(null);
    const defaultDeck =
      selectedDeckId !== "ALL"
        ? selectedDeckId
        : store?.decks[0]?.id ?? "__new__";
    setFormDeckId(defaultDeck);
    setFormNewDeckName("");
    setFormFront("");
    setFormBack("");
    setFormHint("");
    setEditorOpen(true);
    playSfx("tap");
  }

  function openEditCard(card: FsrsCardItem) {
    setEditingCardId(card.id);
    setFormDeckId(card.deckId);
    setFormNewDeckName("");
    setFormFront(card.front);
    setFormBack(card.back);
    setFormHint(card.hint ?? "");
    setManageOpen(false);
    setEditorOpen(true);
    playSfx("tap");
  }

  function handleSaveCard(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    const front = formFront.trim();
    const back = formBack.trim();
    if (!front || !back) {
      toast.info("Sisi depan dan belakang kartu wajib diisi.");
      return;
    }

    let targetDeckId = formDeckId;
    let nextDecks = store.decks;

    if (formDeckId === "__new__") {
      const deckName = formNewDeckName.trim();
      if (!deckName) {
        toast.info("Masukkan nama deck baru terlebih dulu.");
        return;
      }
      targetDeckId = `deck-${Date.now()}`;
      nextDecks = [
        ...store.decks,
        { id: targetDeckId, name: deckName.slice(0, 50), accentHex: "#D86A4C" },
      ];
    }

    const now = new Date();
    let nextCards: FsrsCardItem[];
    if (editingCardId) {
      nextCards = store.cards.map((c) =>
        c.id === editingCardId
          ? {
              ...c,
              deckId: targetDeckId,
              front,
              back,
              hint: formHint.trim() || undefined,
              updatedAt: now.toISOString(),
            }
          : c
      );
      toast.success("Kartu berhasil diperbarui.");
    } else {
      const created = createNewFsrsCard({
        id: `card-${Date.now()}`,
        deckId: targetDeckId,
        front,
        back,
        hint: formHint.trim() || undefined,
        now,
      });
      nextCards = [created, ...store.cards];
      toast.success("Kartu baru ditambahkan ke antrean review!");
    }

    persistStore({ ...store, decks: nextDecks, cards: nextCards });
    setEditorOpen(false);
    setIsFlipped(false);
    setShowHint(false);
    setTickNow(now);
    playSfx("complete");
  }

  function handleDeleteCard(cardId: string) {
    if (!store) return;
    persistStore({
      ...store,
      cards: store.cards.filter((c) => c.id !== cardId),
    });
    setIsFlipped(false);
    setShowHint(false);
    playSfx("tap");
    toast.info("Kartu dihapus.");
  }

  function handleExportJson() {
    if (!store) return;
    const json = exportFsrsJson(store);
    const blob = new Blob([json], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lumo-flashcards-${getWibDateKey()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    playSfx("complete");
    toast.success("Deck flashcard berhasil diekspor (JSON).");
  }

  function handleImportJson() {
    if (!store) return;
    const res = parseImportFsrsJson(importText, getWibDateKey(), new Date());
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    setImportError(null);
    persistStore({
      ...res.store,
      totalReviews: Math.max(store.totalReviews, res.store.totalReviews),
      reviewedToday: store.reviewedToday,
    });
    setImportText("");
    setSelectedDeckId("ALL");
    setTickNow(new Date());
    playSfx("questWin");
    toast.success(`${res.store.cards.length} kartu berhasil diimpor!`);
  }

  function handleRestoreStarters() {
    if (!store) return;
    const { store: next, addedCount } = restoreStarterDecks(store, new Date());
    persistStore(next);
    setTickNow(new Date());
    if (addedCount > 0) {
      playSfx("complete");
      toast.success(`${addedCount} kartu starter dipulihkan.`);
    } else {
      toast.info("Semua kartu starter sudah ada.");
    }
  }

  const activeDeckName = activeCard
    ? store?.decks.find((d) => d.id === activeCard.deckId)?.name ?? "Deck"
    : "";

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <BookMarked className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Flashcard Cerdas (FSRS)
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Spaced repetition anti-lupa • 100% offline
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 3A
        </span>
      </div>

      {/* 3 Compact Metrics */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 text-center">
          <p className="text-[10px] font-medium text-ink-muted truncate">
            Siap Review
          </p>
          <p className="text-base font-bold text-primary tabular-nums">
            {stats?.dueNow ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 text-center">
          <p className="text-[10px] font-medium text-ink-muted truncate">
            Dikuasai
          </p>
          <p className="text-base font-bold text-success tabular-nums">
            {stats?.masteredCount ?? 0}
          </p>
        </div>
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 text-center">
          <p className="text-[10px] font-medium text-ink-muted truncate">
            Hari Ini
          </p>
          <p className="text-base font-bold text-ink tabular-nums">
            {store?.reviewedToday ?? 0}
          </p>
        </div>
      </div>

      {/* Deck Filter Pills */}
      {store && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            aria-pressed={selectedDeckId === "ALL"}
            onClick={() => {
              setSelectedDeckId("ALL");
              setIsFlipped(false);
              setShowHint(false);
              setFreePracticeMode(false);
              playSfx("tap");
            }}
            className={`min-h-[44px] px-3 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
              selectedDeckId === "ALL"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
            }`}
          >
            <span>Semua</span>
            <span className="text-[10px] opacity-85 tabular-nums">
              ({getDueCards(store.cards, "ALL", tickNow).length})
            </span>
          </button>

          {store.decks.map((deck) => {
            const dDue = getDueCards(store.cards, deck.id, tickNow).length;
            const selected = selectedDeckId === deck.id;
            return (
              <button
                key={deck.id}
                type="button"
                aria-pressed={selected}
                onClick={() => {
                  setSelectedDeckId(deck.id);
                  setIsFlipped(false);
                  setShowHint(false);
                  setFreePracticeMode(false);
                  playSfx("tap");
                }}
                className={`min-h-[44px] px-3 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                  selected
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                <span>{deck.name}</span>
                <span className="text-[10px] opacity-85 tabular-nums">
                  ({dDue})
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Study Stage */}
      {!store ? (
        <div className="h-[220px] rounded-2xl border border-edge bg-surface-container-low/70 flex items-center justify-center">
          <span className="text-xs text-ink-muted">Memuat kartu belajar...</span>
        </div>
      ) : activeCard ? (
        <div className="space-y-3">
          {freePracticeMode && (
            <div className="flex items-center justify-between text-[11px] font-semibold text-primary bg-primary/10 px-3 py-1.5 rounded-xl">
              <span>Mode Latihan Bebas (jadwal FSRS tidak berubah)</span>
              <button
                type="button"
                onClick={() => {
                  setFreePracticeMode(false);
                  setIsFlipped(false);
                }}
                className="underline cursor-pointer"
              >
                Keluar
              </button>
            </div>
          )}

          {/* 3D Flip Flashcard */}
          <div className="holo-card-perspective">
            <button
              type="button"
              onClick={() => {
                setIsFlipped((prev) => !prev);
                playSfx("toggle");
              }}
              aria-label={
                isFlipped
                  ? "Kartu sisi jawaban. Ketuk untuk balik ke pertanyaan."
                  : "Kartu sisi pertanyaan. Ketuk untuk lihat jawaban."
              }
              style={{
                transform: `rotateY(${isFlipped ? 180 : 0}deg)`,
                transition: "transform 360ms cubic-bezier(0.22, 1, 0.36, 1)",
              }}
              className="holo-card-inner relative w-full min-h-[210px] rounded-2xl text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              {/* Front Face */}
              <div className="holo-card-face absolute inset-0 rounded-2xl border border-edge bg-surface-container-low p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-primary truncate">
                    {activeDeckName}
                  </span>
                  <span className="text-ink-muted shrink-0">Pertanyaan</span>
                </div>

                <p className="text-base sm:text-lg font-bold text-ink leading-snug text-center my-auto py-3 whitespace-pre-line">
                  {activeCard.front}
                </p>

                <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <RotateCw className="h-3.5 w-3.5 shrink-0" />
                  <span>Ketuk kartu atau tekan Spasi</span>
                </div>
              </div>

              {/* Back Face */}
              <div className="holo-card-face holo-card-back absolute inset-0 rounded-2xl border-2 border-primary/35 bg-card p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold text-success truncate">
                    Jawaban
                  </span>
                  <span className="text-ink-muted shrink-0">
                    {activeDeckName}
                  </span>
                </div>

                <p className="text-sm sm:text-base font-semibold text-ink leading-relaxed text-center my-auto py-3 whitespace-pre-line">
                  {activeCard.back}
                </p>

                <div className="flex items-center justify-center gap-1.5 text-[11px] font-medium text-ink-muted">
                  <span>{freePracticeMode ? "Lanjut ke kartu berikutnya" : "Pilih tingkat ingatanmu (1–4)"}</span>
                </div>
              </div>
            </button>
          </div>

          {/* Hint toggle */}
          {!isFlipped && activeCard.hint && (
            <div className="text-center">
              {showHint ? (
                <p className="rounded-xl bg-accent-amber/10 border border-accent-amber/25 px-3 py-2 text-xs text-ink-secondary">
                  <strong className="text-ink">Petunjuk:</strong>{" "}
                  {activeCard.hint}
                </p>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setShowHint(true);
                    playSfx("tap");
                  }}
                  className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer"
                >
                  <HelpCircle className="h-4 w-4 shrink-0" />
                  <span>Lihat Petunjuk</span>
                </button>
              )}
            </div>
          )}

          {/* 4 FSRS Rating Buttons (or Next Free Practice Card) */}
          {isFlipped &&
            (freePracticeMode ? (
              <button
                type="button"
                onClick={() => {
                  setFreeIndex((i) => i + 1);
                  setIsFlipped(false);
                  setShowHint(false);
                  playSfx("tap");
                }}
                className="w-full min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
              >
                Kartu Berikutnya
              </button>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {ratingPreviews.map((opt) => (
                  <button
                    key={opt.keyNum}
                    type="button"
                    onClick={() => handleRate(opt.rating)}
                    className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-center cursor-pointer transition-colors ${RATING_STYLES[opt.keyNum]}`}
                  >
                    <span className="block text-xs font-bold leading-tight">
                      {opt.keyNum} · {opt.label}
                    </span>
                    <span className="block text-[10px] font-medium opacity-85 tabular-nums mt-0.5">
                      {opt.intervalLabel}
                    </span>
                  </button>
                ))}
              </div>
            ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-edge bg-surface-container-low/75 px-4 py-7 text-center space-y-2.5">
          <Sparkles className="h-7 w-7 text-accent-amber mx-auto" />
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink">
              Semua ingatan hari ini sudah disegarkan!
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              {stats?.nextDueDate
                ? `Review berikutnya sekitar ${formatIntervalId(
                    new Date(stats.nextDueDate),
                    tickNow
                  )} lagi.`
                : "Deck masih kosong. Tambahkan kartu pertamamu."}
            </p>
          </div>
          {deckScopedCards.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setFreePracticeMode(true);
                setFreeIndex(0);
                setIsFlipped(false);
                setShowHint(false);
                playSfx("tap");
              }}
              className="min-h-[44px] px-4 rounded-full border border-edge bg-card hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
            >
              Latihan Bebas (Tanpa Ubah Jadwal)
            </button>
          )}
        </div>
      )}

      {/* Action Footer */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <button
          type="button"
          onClick={openNewCardEditor}
          className="min-h-[44px] px-3 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Tambah Kartu</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setImportError(null);
            setManageOpen(true);
            playSfx("tap");
          }}
          className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Settings2 className="h-4 w-4 text-primary shrink-0" />
          <span>Kelola Daftar</span>
        </button>
      </div>

      {/* Add / Edit Card Modal */}
      <CenterModal
        isOpen={editorOpen}
        title={editingCardId ? "Edit Kartu Flashcard" : "Tambah Kartu Baru"}
        onClose={() => setEditorOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveCard} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Pilih Deck
            </span>
            <select
              value={formDeckId}
              onChange={(e) => setFormDeckId(e.target.value)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              {store?.decks.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
              <option value="__new__">+ Buat deck baru...</option>
            </select>
          </label>

          {formDeckId === "__new__" && (
            <label className="block space-y-1">
              <span className="text-xs font-semibold text-ink-secondary">
                Nama Deck Baru
              </span>
              <input
                type="text"
                maxLength={50}
                value={formNewDeckName}
                onChange={(e) => setFormNewDeckName(e.target.value)}
                placeholder="Mis. Fisika Termodinamika"
                className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              />
            </label>
          )}

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Sisi Depan (Pertanyaan / Istilah)
            </span>
            <textarea
              rows={2}
              maxLength={500}
              value={formFront}
              onChange={(e) => setFormFront(e.target.value)}
              placeholder="Ketik pertanyaan atau kosakata..."
              className="w-full px-3 py-2.5 rounded-xl border border-edge bg-surface-container-low text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Sisi Belakang (Jawaban)
            </span>
            <textarea
              rows={3}
              maxLength={1000}
              value={formBack}
              onChange={(e) => setFormBack(e.target.value)}
              placeholder="Ketik jawaban singkat & jelas..."
              className="w-full px-3 py-2.5 rounded-xl border border-edge bg-surface-container-low text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </label>

          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Petunjuk (Opsional)
            </span>
            <input
              type="text"
              maxLength={240}
              value={formHint}
              onChange={(e) => setFormHint(e.target.value)}
              placeholder="Kata kunci pemancing ingatan..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            />
          </label>

          <button
            type="submit"
            className="w-full min-h-[46px] px-4 rounded-full bg-primary text-primary-foreground text-sm font-semibold cursor-pointer"
          >
            {editingCardId ? "Simpan Perubahan" : "Simpan Kartu"}
          </button>
        </form>
      </CenterModal>

      {/* Manage List + Import/Export Modal */}
      <CenterModal
        isOpen={manageOpen}
        title={`Kelola Kartu (${store?.cards.length ?? 0})`}
        onClose={() => setManageOpen(false)}
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handleExportJson}
              className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>Ekspor JSON</span>
            </button>
            <button
              type="button"
              onClick={handleRestoreStarters}
              className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-accent-amber shrink-0" />
              <span>Pulihkan Starter</span>
            </button>
          </div>

          <div className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2">
            <p className="text-xs font-bold text-ink flex items-center gap-1.5">
              <Upload className="h-3.5 w-3.5 text-primary shrink-0" />
              <span>Impor JSON</span>
            </p>
            <textarea
              rows={2}
              value={importText}
              onChange={(e) => {
                setImportText(e.target.value);
                setImportError(null);
              }}
              placeholder='Tempel isi JSON hasil ekspor {"decks": [...], "cards": [...]}'
              className="w-full px-3 py-2 rounded-xl border border-edge bg-card text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
            {importError && (
              <p className="text-[11px] font-medium text-danger">{importError}</p>
            )}
            <button
              type="button"
              onClick={handleImportJson}
              className="min-h-[44px] px-4 rounded-xl bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
            >
              Impor Sekarang
            </button>
          </div>

          <ul className="space-y-2 max-h-[260px] overflow-y-auto pr-0.5">
            {store?.cards.map((card) => {
              const dName =
                store.decks.find((d) => d.id === card.deckId)?.name ?? "Deck";
              return (
                <li
                  key={card.id}
                  className="rounded-xl border border-edge bg-surface-container-low px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-[10px] font-bold text-primary truncate">
                      {dName} · {card.fsrsCard.reps}× review
                    </p>
                    <p className="text-xs font-semibold text-ink truncate">
                      {card.front}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditCard(card)}
                      aria-label={`Edit kartu ${card.front}`}
                      className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteCard(card.id)}
                      aria-label={`Hapus kartu ${card.front}`}
                      className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </CenterModal>
    </section>
  );
}
