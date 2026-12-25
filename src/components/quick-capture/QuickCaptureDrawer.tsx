"use client";

import { useState, useTransition } from "react";
import {
  Calculator,
  Check,
  CheckSquare,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import type { ScheduleForSuggestion } from "@/lib/academic-helpers";
import type { QuickCaptureCommitPayload } from "@/lib/validations/quickCapture.schema";
import {
  commitQuickCaptureAction,
  parseQuickCaptureAction,
} from "@/server/actions/quick-capture.actions";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import { ManualNumpadSheet } from "@/components/finance/ManualNumpadSheet";
import { TaskFormDrawer } from "@/components/tasks/TaskFormDrawer";
import { toast } from "@/components/ui/Toast";

export interface QuickCaptureSubject {
  id: string;
  name: string;
  colorTag: string;
}

interface QuickCaptureDrawerProps {
  isOpen: boolean;
  initialTab: "ai" | "manual";
  subjects: QuickCaptureSubject[];
  schedules: ScheduleForSuggestion[];
  onClose: () => void;
}

const EXAMPLE_PROMPTS = [
  "jajan es teh 5rb tunai",
  "besok ada PR kimia hal 52",
  "udah minum air 2 gelas",
] as const;

export function QuickCaptureDrawer({
  isOpen,
  initialTab,
  subjects,
  schedules,
  onClose,
}: QuickCaptureDrawerProps) {
  const [activeTab, setActiveTab] = useState<"ai" | "manual">(initialTab);
  const [rawText, setRawText] = useState("");
  const [draft, setDraft] = useState<QuickCaptureCommitPayload | null>(null);
  const [habitLookup, setHabitLookup] = useState<
    Record<string, { title: string; unitLabel: string | null }>
  >({});

  const [isParsing, startParseTransition] = useTransition();
  const [isCommitting, startCommitTransition] = useTransition();

  const [numpadOpen, setNumpadOpen] = useState(false);
  const [taskDrawerOpen, setTaskDrawerOpen] = useState(false);

  if (!isOpen) return null;

  const totalDraftItems = draft
    ? draft.transactions.length +
      draft.tasks.length +
      draft.habitUpdates.length
    : 0;

  function handleParse() {
    if (rawText.trim().length < 2) {
      toast.error("Ketik minimal 2 karakter dulu ya.");
      return;
    }

    startParseTransition(async () => {
      const res = await parseQuickCaptureAction({ text: rawText });
      if (res.success && res.data) {
        const lookup: Record<string, { title: string; unitLabel: string | null }> =
          {};
        for (const h of res.data.habits) {
          lookup[h.id] = { title: h.title, unitLabel: h.unitLabel };
        }
        setHabitLookup(lookup);
        setDraft(res.data.draft);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleCommitAll() {
    if (!draft || totalDraftItems === 0) return;

    startCommitTransition(async () => {
      const res = await commitQuickCaptureAction(draft);
      if (res.success) {
        toast.success(res.message);
        setDraft(null);
        setRawText("");
        onClose();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-label="Quick Capture Lumo"
      >
        <div className="w-full sm:max-w-lg max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-edge bg-card px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="h-5 w-5 text-primary shrink-0" />
              <h2 className="text-base font-bold text-ink">Quick Capture</h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup Quick Capture"
              className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* 2 Tabs */}
          <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface-container p-1">
            <button
              type="button"
              onClick={() => setActiveTab("ai")}
              className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === "ai"
                  ? "bg-card text-primary shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>Tanya AI</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("manual")}
              className={`min-h-[44px] rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                activeTab === "manual"
                  ? "bg-card text-primary shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              <Calculator className="h-4 w-4 shrink-0" />
              <span>Manual Kilat</span>
            </button>
          </div>

          {activeTab === "ai" ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-2xl bg-surface-container-low border border-edge/70 p-3">
                <LumoAvatar
                  expression={
                    isParsing
                      ? "THINKING"
                      : draft && totalDraftItems > 0
                      ? "HAPPY"
                      : "IDLE"
                  }
                  size={54}
                />
                <p className="text-xs text-ink-secondary leading-relaxed min-w-0 flex-1">
                  {isParsing
                    ? "Sebentar, aku pilahin catatanmu dulu ya..."
                    : draft
                    ? `Ketemu ${totalDraftItems} item! Cek cepat di bawah, lalu tap Simpan Semua.`
                    : "Tulis satu kalimat bebas: pengeluaran, PR baru, dan habit sekaligus—nanti aku pilahin."}
                </p>
              </div>

              <textarea
                rows={3}
                maxLength={1000}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                placeholder='Contoh: "tadi beli es teh 5rb tunai, besok ada PR kimia hal 52, sama udah minum air 2 gelas"'
                className="w-full rounded-2xl border border-edge bg-surface-container-low px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary resize-none"
              />

              {/* Quick Example Chips */}
              <div className="flex flex-wrap gap-1.5">
                {EXAMPLE_PROMPTS.map((chip) => (
                  <button
                    key={chip}
                    type="button"
                    onClick={() =>
                      setRawText((prev) =>
                        prev.trim() ? `${prev.trim()}, ${chip}` : chip
                      )
                    }
                    className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-[11px] font-medium text-ink-secondary cursor-pointer"
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={handleParse}
                disabled={isParsing || rawText.trim().length < 2}
                className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
              >
                <Sparkles className="h-4 w-4 shrink-0" />
                <span>{isParsing ? "Memilah..." : "Pilah dengan Lumo"}</span>
              </button>

              {/* 1-Tap Confirmation Cards */}
              {draft && (
                <div className="space-y-3 pt-2 border-t border-edge">
                  {totalDraftItems === 0 ? (
                    <p className="text-xs text-ink-muted text-center py-3">
                      Belum ada transaksi, tugas, atau habit yang terdeteksi dari kalimat tersebut.
                    </p>
                  ) : (
                    <>
                      {/* Draft Transactions */}
                      {draft.transactions.map((txn, idx) => (
                        <div
                          key={`txn-${idx}`}
                          className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0 flex-1 whitespace-nowrap truncate">
                              <Wallet className="h-4 w-4 text-primary shrink-0" />
                              <span className="text-xs font-bold text-ink truncate">
                                Keuangan ({txn.type})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) =>
                                  d
                                    ? {
                                        ...d,
                                        transactions: d.transactions.filter(
                                          (_, i) => i !== idx
                                        ),
                                      }
                                    : null
                                )
                              }
                              aria-label="Hapus draf transaksi"
                              className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <input
                              type="number"
                              min={1}
                              value={txn.amount}
                              onChange={(e) => {
                                const val = Math.max(
                                  1,
                                  Number.parseInt(e.target.value, 10) || 0
                                );
                                setDraft((d) =>
                                  d
                                    ? {
                                        ...d,
                                        transactions: d.transactions.map(
                                          (item, i) =>
                                            i === idx
                                              ? { ...item, amount: val }
                                              : item
                                        ),
                                      }
                                    : null
                                );
                              }}
                              className="min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs font-semibold text-ink tabular-nums"
                            />
                            <input
                              type="text"
                              value={txn.note ?? txn.category}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraft((d) =>
                                  d
                                    ? {
                                        ...d,
                                        transactions: d.transactions.map(
                                          (item, i) =>
                                            i === idx
                                              ? { ...item, note: val }
                                              : item
                                        ),
                                      }
                                    : null
                                );
                              }}
                              className="min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs text-ink"
                            />
                          </div>
                        </div>
                      ))}

                      {/* Draft Tasks */}
                      {draft.tasks.map((task, idx) => (
                        <div
                          key={`task-${idx}`}
                          className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0 flex-1 whitespace-nowrap truncate">
                              <CheckSquare className="h-4 w-4 text-primary shrink-0" />
                              <span className="text-xs font-bold text-ink truncate">
                                Tugas ({task.taskType})
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) =>
                                  d
                                    ? {
                                        ...d,
                                        tasks: d.tasks.filter(
                                          (_, i) => i !== idx
                                        ),
                                      }
                                    : null
                                )
                              }
                              aria-label="Hapus draf tugas"
                              className="min-h-[44px] min-w-[44px] -my-2 -mr-2 rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>

                          <input
                            type="text"
                            value={task.title}
                            onChange={(e) => {
                              const val = e.target.value;
                              setDraft((d) =>
                                d
                                  ? {
                                      ...d,
                                      tasks: d.tasks.map((item, i) =>
                                        i === idx
                                          ? { ...item, title: val }
                                          : item
                                      ),
                                    }
                                  : null
                              );
                            }}
                            className="w-full min-h-[44px] rounded-xl border border-edge bg-card px-3 text-xs font-medium text-ink"
                          />
                        </div>
                      ))}

                      {/* Draft Habit Updates */}
                      {draft.habitUpdates.map((item, idx) => {
                        const info = habitLookup[item.habitId];
                        return (
                          <div
                            key={`habit-${idx}`}
                            className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 flex items-center justify-between gap-2"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1 whitespace-nowrap truncate">
                              <Check className="h-4 w-4 text-success shrink-0" />
                              <span className="text-xs font-semibold text-ink truncate">
                                {info?.title ?? "Habit"}{" "}
                                {item.incrementBy
                                  ? `(+${item.incrementBy}${
                                      info?.unitLabel ? ` ${info.unitLabel}` : ""
                                    })`
                                  : "(Selesai)"}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((d) =>
                                  d
                                    ? {
                                        ...d,
                                        habitUpdates: d.habitUpdates.filter(
                                          (_, i) => i !== idx
                                        ),
                                      }
                                    : null
                                )
                              }
                              aria-label="Hapus draf habit"
                              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        );
                      })}

                      <button
                        type="button"
                        onClick={handleCommitAll}
                        disabled={isCommitting}
                        className="w-full min-h-[48px] rounded-full bg-success text-primary-foreground font-semibold text-sm flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="h-4 w-4 shrink-0" />
                        <span>
                          {isCommitting
                            ? "Menyimpan..."
                            : "Konfirmasi & Simpan Semua"}
                        </span>
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2.5 py-2">
              <p className="text-xs text-ink-secondary">
                Catat langsung tanpa menunggu AI—cocok saat sinyal lambat:
              </p>
              <button
                type="button"
                onClick={() => setNumpadOpen(true)}
                className="min-h-[48px] px-4 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container flex items-center justify-between text-sm font-semibold text-ink cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Wallet className="h-5 w-5 text-primary shrink-0" />
                  <span>Catat Keuangan (Numpad)</span>
                </span>
                <span className="text-xs text-primary">Buka</span>
              </button>

              <button
                type="button"
                onClick={() => setTaskDrawerOpen(true)}
                className="min-h-[48px] px-4 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container flex items-center justify-between text-sm font-semibold text-ink cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <CheckSquare className="h-5 w-5 text-primary shrink-0" />
                  <span>Tambah Tugas Manual</span>
                </span>
                <span className="text-xs text-primary">Buka</span>
              </button>
            </div>
          )}
        </div>
      </div>

      <ManualNumpadSheet
        isOpen={numpadOpen}
        defaultMode="EXPENSE"
        editingTransaction={null}
        onClose={() => {
          setNumpadOpen(false);
          onClose();
        }}
      />

      <TaskFormDrawer
        isOpen={taskDrawerOpen}
        editingTask={null}
        subjects={subjects}
        schedules={schedules}
        onClose={() => {
          setTaskDrawerOpen(false);
          onClose();
        }}
      />
    </>
  );
}
