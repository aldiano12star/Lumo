"use client";

import { useState, useTransition } from "react";
import { m } from "motion/react";
import { Delete } from "lucide-react";
import { formatRupiah } from "@/lib/date-wib";
import { TRANSACTION_CATEGORIES } from "@/lib/validations/finance.schema";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/server/actions/finance.actions";
import { CenterModal } from "@/components/ui/CenterModal";
import { toast } from "@/components/ui/Toast";

export type WalletTypeValue = "CASH" | "EWALLET" | "SAVINGS";
export type TransactionTypeValue = "EXPENSE" | "INCOME" | "TRANSFER";

export interface EditableTransaction {
  id: string;
  type: TransactionTypeValue;
  amount: number;
  category: string;
  note: string | null;
  fromWalletType: WalletTypeValue | null;
  toWalletType: WalletTypeValue | null;
}

interface ManualNumpadSheetProps {
  isOpen: boolean;
  defaultMode: TransactionTypeValue;
  editingTransaction: EditableTransaction | null;
  onClose: () => void;
}

const WALLET_LABELS: Record<WalletTypeValue, string> = {
  CASH: "Tunai",
  EWALLET: "E-Wallet",
  SAVINGS: "Tabungan",
};

const EXPENSE_CATEGORIES = TRANSACTION_CATEGORIES.filter(
  (c) => c !== "Uang Saku" && c !== "Tabungan"
);
const INCOME_CATEGORIES = ["Uang Saku", "Tabungan", "Lainnya"] as const;

const NUMPAD_KEYS = [
  "1",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "000",
  "0",
] as const;

function getDefaultCategory(mode: TransactionTypeValue): string {
  if (mode === "INCOME") return "Uang Saku";
  if (mode === "TRANSFER") return "Transfer";
  return "Makanan/Jajan";
}

export function ManualNumpadSheet({
  isOpen,
  defaultMode,
  editingTransaction,
  onClose,
}: ManualNumpadSheetProps) {
  const [isPending, startTransition] = useTransition();

  const initialMode = editingTransaction?.type ?? defaultMode;
  const [mode, setMode] = useState<TransactionTypeValue>(initialMode);
  const [amountDigits, setAmountDigits] = useState<string>(
    editingTransaction ? String(editingTransaction.amount) : "0"
  );
  const [category, setCategory] = useState<string>(
    editingTransaction?.category ?? getDefaultCategory(initialMode)
  );
  const [note, setNote] = useState<string>(editingTransaction?.note ?? "");
  const [fromWallet, setFromWallet] = useState<WalletTypeValue>(
    editingTransaction?.fromWalletType ?? "CASH"
  );
  const [toWallet, setToWallet] = useState<WalletTypeValue>(
    editingTransaction?.toWalletType ??
      (initialMode === "TRANSFER" ? "SAVINGS" : "CASH")
  );

  const numericAmount = Number.parseInt(amountDigits, 10) || 0;

  function handleModeChange(nextMode: TransactionTypeValue) {
    setMode(nextMode);
    if (!editingTransaction) {
      setCategory(getDefaultCategory(nextMode));
    }
    if (nextMode === "EXPENSE" && fromWallet === "SAVINGS") {
      setFromWallet("CASH");
    }
    if (nextMode === "INCOME" && toWallet === "SAVINGS") {
      setToWallet("CASH");
    }
    if (nextMode === "TRANSFER" && fromWallet === toWallet) {
      setToWallet(fromWallet === "SAVINGS" ? "CASH" : "SAVINGS");
    }
  }

  function handleKeyPress(key: string) {
    setAmountDigits((prev) => {
      const cleaned = prev === "0" ? "" : prev;
      const next = cleaned + key;
      if (next.length > 9) return prev;
      return next || "0";
    });
  }

  function handleBackspace() {
    setAmountDigits((prev) => {
      if (prev.length <= 1) return "0";
      return prev.slice(0, -1);
    });
  }

  function handleSubmit() {
    if (numericAmount <= 0) {
      toast.error("Masukkan nominal lebih dari Rp0.");
      return;
    }

    if (mode === "TRANSFER" && fromWallet === toWallet) {
      toast.error("Pilih dua kantong yang berbeda untuk transfer.");
      return;
    }

    const finalCategory = mode === "TRANSFER" ? "Transfer" : category;
    const payload = {
      ...(editingTransaction ? { id: editingTransaction.id } : {}),
      type: mode,
      amount: numericAmount,
      category: finalCategory,
      note: note.trim() || null,
      fromWalletType: mode === "INCOME" ? null : fromWallet,
      toWalletType: mode === "EXPENSE" ? null : toWallet,
    };

    startTransition(async () => {
      const res = editingTransaction
        ? await updateTransactionAction(payload)
        : await createTransactionAction(payload);

      if (res.success) {
        toast.success(res.message);
        onClose();
      } else {
        toast.error(res.message);
      }
    });
  }

  const visibleCategories =
    mode === "INCOME" ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <CenterModal
      isOpen={isOpen}
      title={editingTransaction ? "Edit Transaksi" : "Catat Transaksi"}
      onClose={onClose}
      closeLabel="Tutup form transaksi"
      bodyClassName="px-4 py-3 space-y-2.5"
      footer={
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isPending || numericAmount <= 0}
          className="w-full min-h-[46px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isPending
            ? "Menyimpan..."
            : editingTransaction
            ? "Simpan Perubahan"
            : "Simpan"}
        </button>
      }
    >
      {/* Mode Switcher (single source of truth: mode, sliding pill) */}
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-surface-container p-1">
        {(
          [
            { value: "EXPENSE", label: "Keluar" },
            { value: "INCOME", label: "Masuk" },
            { value: "TRANSFER", label: "Transfer" },
          ] as const
        ).map((item) => {
          const active = mode === item.value;
          return (
            <button
              key={item.value}
              type="button"
              onClick={() => handleModeChange(item.value)}
              className={`relative min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                active ? "text-primary" : "text-ink-secondary hover:text-ink"
              }`}
            >
              {active && (
                <m.span
                  layoutId="numpad-mode-pill"
                  transition={{ type: "spring", stiffness: 450, damping: 34 }}
                  className="absolute inset-0 rounded-xl bg-card shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{item.label}</span>
            </button>
          );
        })}
      </div>

      {/* Nominal Display */}
      <div className="rounded-2xl border border-edge bg-surface-container-low px-4 py-2 text-right">
        <p className="text-[11px] font-medium text-ink-muted">Nominal</p>
        <p className="text-2xl font-bold text-ink tabular-nums tracking-tight leading-tight">
          {formatRupiah(numericAmount)}
        </p>
      </div>

      {/* Wallet Selector(s) */}
      {mode === "TRANSFER" ? (
        <div className="space-y-2">
          <div className="space-y-1">
            <p className="text-[11px] font-medium text-ink-secondary">
              Dari Kantong
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(["CASH", "EWALLET", "SAVINGS"] as const).map((w) => (
                <button
                  key={`from-${w}`}
                  type="button"
                  onClick={() => setFromWallet(w)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                    fromWallet === w
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                  }`}
                >
                  {WALLET_LABELS[w]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <p className="text-[11px] font-medium text-ink-secondary">
              Ke Kantong
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {(["CASH", "EWALLET", "SAVINGS"] as const).map((w) => (
                <button
                  key={`to-${w}`}
                  type="button"
                  onClick={() => setToWallet(w)}
                  className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                    toWallet === w
                      ? "border-success bg-success/10 text-success"
                      : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                  }`}
                >
                  {WALLET_LABELS[w]}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : mode === "EXPENSE" ? (
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-ink-secondary">
            Pakai Kantong
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {(["CASH", "EWALLET"] as const).map((w) => (
              <button
                key={`exp-${w}`}
                type="button"
                onClick={() => setFromWallet(w)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  fromWallet === w
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {WALLET_LABELS[w]}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-ink-secondary">
            Masuk ke Kantong
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {(["CASH", "EWALLET"] as const).map((w) => (
              <button
                key={`inc-${w}`}
                type="button"
                onClick={() => setToWallet(w)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  toWallet === w
                    ? "border-success bg-success/10 text-success"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {WALLET_LABELS[w]}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Category Chips (hidden on TRANSFER) */}
      {mode !== "TRANSFER" && (
        <div className="space-y-1">
          <p className="text-[11px] font-medium text-ink-secondary">Kategori</p>
          <div className="flex flex-wrap gap-1.5">
            {visibleCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] px-3 rounded-full border text-xs font-medium cursor-pointer ${
                  category === cat
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Short Note */}
      <input
        type="text"
        value={note}
        onChange={(e) => setNote(e.target.value)}
        maxLength={140}
        placeholder="Catatan singkat (opsional)"
        className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary"
      />

      {/* Compact Calculator Numpad */}
      <div className="grid grid-cols-3 gap-1.5">
        {NUMPAD_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => handleKeyPress(key)}
            className="min-h-[44px] rounded-xl border border-edge bg-surface-container-low hover:bg-surface-container text-base font-semibold text-ink tabular-nums active:scale-95 transition-transform cursor-pointer"
          >
            {key}
          </button>
        ))}
        <button
          type="button"
          onClick={handleBackspace}
          aria-label="Hapus digit"
          className="min-h-[44px] rounded-xl border border-edge bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-ink-secondary active:scale-95 transition-transform cursor-pointer"
        >
          <Delete className="h-5 w-5" />
        </button>
      </div>
    </CenterModal>
  );
}
