"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  CloudOff,
  RefreshCw,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { toast } from "@/components/ui/Toast";
import { formatRupiah } from "@/lib/date-wib";
import {
  summarizeOutbox,
  type OfflineExpensePayload,
  type OfflineOutboxItem,
  type OfflineTaskPayload,
} from "@/lib/lab-offline-logic";
import {
  clearSyncedOutboxItems,
  enqueueOfflineMutation,
  flushOfflineQueue,
  listOutboxItems,
  removeOutboxItem,
  retryFailedOutboxItems,
} from "@/lib/lab-offline-db";
import { dispatchOfflineMutationToServer } from "@/lib/lab-offline-dispatch";

const STATUS_META = {
  pending: { label: "Menunggu", className: "bg-warning/15 text-warning" },
  syncing: { label: "Mengirim...", className: "bg-primary/10 text-primary" },
  synced: { label: "Terkirim", className: "bg-success/15 text-success" },
  failed: { label: "Gagal", className: "bg-danger/15 text-danger" },
} as const;

export default function OfflineSyncCard() {
  const { state, setFlag, playSfx } = useLab();
  const [isOnline, setIsOnline] = useState(true);
  const [items, setItems] = useState<OfflineOutboxItem[]>([]);
  const [draftTab, setDraftTab] = useState<"task" | "expense">("task");
  const [taskTitle, setTaskTitle] = useState("");
  const [expAmount, setExpAmount] = useState("");
  const [expNote, setExpNote] = useState("");
  const [expWallet, setExpWallet] = useState<"CASH" | "EWALLET">("CASH");
  const [syncing, setSyncing] = useState(false);

  const loadItems = useCallback(async () => {
    const all = await listOutboxItems();
    setItems(all);
  }, []);

  useEffect(() => {
    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void loadItems();

    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    const onChanged = () => void loadItems();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("lumo:offline-outbox-changed", onChanged);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("lumo:offline-outbox-changed", onChanged);
    };
  }, [loadItems]);

  if (!state.flags.offlineSync) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Antrean Offline (Dexie.js)
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("offlineSync", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  const summary = summarizeOutbox(items);

  async function handleEnqueue(e: React.FormEvent) {
    e.preventDefault();
    const res =
      draftTab === "task"
        ? await enqueueOfflineMutation({
            kind: "task",
            title: taskTitle,
          })
        : await enqueueOfflineMutation({
            kind: "expense",
            amount: Number(expAmount),
            note: expNote,
            walletType: expWallet,
          });

    if (!res.ok) {
      toast.info(res.error);
      return;
    }

    setTaskTitle("");
    setExpAmount("");
    setExpNote("");
    playSfx("habitStep", { step: 2, total: 5 });
    toast.success("Masuk antrean IndexedDB lokal!");
  }

  async function handleSyncNow() {
    if (syncing) return;
    if (!isOnline) {
      toast.info("Masih offline — otomatis terkirim saat sinyal kembali.");
      return;
    }
    setSyncing(true);
    try {
      const res = await flushOfflineQueue(dispatchOfflineMutationToServer);
      if (res.skippedBusy) return;
      if (res.synced > 0) {
        playSfx("questWin");
        toast.success(`${res.synced} data berhasil disinkronkan ke server!`);
      } else if (res.failed > 0) {
        toast.error(`${res.failed} data gagal dikirim. Cek detail antrean.`);
      } else {
        toast.info("Tidak ada item menunggu sinkronisasi.");
      }
      await loadItems();
    } finally {
      setSyncing(false);
    }
  }

  async function handleRetryFailed() {
    const count = await retryFailedOutboxItems();
    if (count > 0) {
      playSfx("toggle");
      toast.info(`${count} item gagal dikembalikan ke antrean.`);
      await loadItems();
    }
  }

  async function handleClearSynced() {
    const count = await clearSyncedOutboxItems();
    if (count > 0) {
      playSfx("tap");
      toast.info(`${count} riwayat terkirim dibersihkan.`);
      await loadItems();
    }
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          {isOnline ? (
            <Cloud className="h-5 w-5 text-success shrink-0" />
          ) : (
            <CloudOff className="h-5 w-5 text-warning shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Antrean Offline (Dexie.js)
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Status: {isOnline ? "Online" : "Offline"} • {summary.pendingCount}{" "}
              menunggu · {summary.failedCount} gagal
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 3C
        </span>
      </div>

      {/* Quick Enqueue Form */}
      <form
        onSubmit={(e) => void handleEnqueue(e)}
        className="rounded-2xl border border-edge bg-surface-container-low/75 p-3.5 space-y-3"
      >
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            aria-pressed={draftTab === "task"}
            onClick={() => setDraftTab("task")}
            className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
              draftTab === "task"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-edge bg-card text-ink-secondary"
            }`}
          >
            Tugas
          </button>
          <button
            type="button"
            aria-pressed={draftTab === "expense"}
            onClick={() => setDraftTab("expense")}
            className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
              draftTab === "expense"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-edge bg-card text-ink-secondary"
            }`}
          >
            Jajan
          </button>
        </div>

        {draftTab === "task" ? (
          <input
            type="text"
            maxLength={140}
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            placeholder="Judul tugas cepat..."
            className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink placeholder:text-ink-muted"
          />
        ) : (
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={expAmount}
                onChange={(e) => setExpAmount(e.target.value)}
                placeholder="Nominal Rp"
                className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink tabular-nums"
              />
              <select
                value={expWallet}
                onChange={(e) =>
                  setExpWallet(e.target.value === "EWALLET" ? "EWALLET" : "CASH")
                }
                aria-label="Pilih dompet"
                className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink"
              >
                <option value="CASH">Tunai</option>
                <option value="EWALLET">E-Wallet</option>
              </select>
            </div>
            <input
              type="text"
              maxLength={140}
              value={expNote}
              onChange={(e) => setExpNote(e.target.value)}
              placeholder="Catatan jajan (opsional)"
              className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-card text-sm text-ink placeholder:text-ink-muted"
            />
          </div>
        )}

        <button
          type="submit"
          className="w-full min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer"
        >
          {isOnline ? "Simpan ke Antrean Uji" : "Simpan Offline"}
        </button>
      </form>

      {/* Queue Actions */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={syncing || summary.pendingCount === 0}
          onClick={() => void handleSyncNow()}
          className="flex-1 min-h-[44px] px-3 rounded-full bg-surface-container hover:bg-surface-container-low border border-edge text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-primary ${syncing ? "animate-spin" : ""}`} />
          <span>Sinkronkan Sekarang</span>
        </button>
        {summary.failedCount > 0 && (
          <button
            type="button"
            onClick={() => void handleRetryFailed()}
            className="min-h-[44px] px-3 rounded-full border border-warning/35 bg-warning/10 text-xs font-semibold text-warning flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Ulangi Gagal</span>
          </button>
        )}
        {summary.syncedCount > 0 && (
          <button
            type="button"
            onClick={() => void handleClearSynced()}
            className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low text-xs font-semibold text-ink-secondary cursor-pointer whitespace-nowrap"
          >
            Bersihkan Terkirim
          </button>
        )}
      </div>

      {/* Outbox List */}
      {items.length === 0 ? (
        <p className="text-xs text-ink-muted text-center py-3">
          Antrean kosong. Semua catatan sudah aman!
        </p>
      ) : (
        <ul className="space-y-2 max-h-[240px] overflow-y-auto pr-0.5">
          {items.map((item) => {
            const st = STATUS_META[item.status];
            const label =
              item.kind === "task"
                ? (item.payload as OfflineTaskPayload).title
                : `${formatRupiah((item.payload as OfflineExpensePayload).amount)} · ${(item.payload as OfflineExpensePayload).note}`;
            return (
              <li
                key={item.id ?? item.clientMutationId}
                className="rounded-xl border border-edge bg-surface-container-low px-3 py-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold whitespace-nowrap ${st.className}`}
                    >
                      {st.label}
                    </span>
                    <span className="text-[10px] font-semibold text-ink-muted">
                      {item.kind === "task" ? "Tugas" : "Jajan"}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-ink truncate">
                    {label}
                  </p>
                  {item.lastError && (
                    <p className="text-[10px] text-danger truncate">
                      {item.lastError}
                    </p>
                  )}
                </div>

                {item.status === "synced" ? (
                  <CheckCircle2 className="h-4.5 w-4.5 text-success shrink-0 mr-2" />
                ) : (
                  <button
                    type="button"
                    aria-label={`Hapus antrean ${label}`}
                    onClick={() => {
                      if (item.id !== undefined) {
                        void removeOutboxItem(item.id);
                      }
                    }}
                    className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
