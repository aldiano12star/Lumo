"use client";

import { useState, useTransition } from "react";
import { Delete, X } from "lucide-react";
import { formatRupiah } from "@/lib/date-wib";
import { TRANSACTION_CATEGORIES } from "@/lib/validations/finance.schema";
import {
  createTransactionAction,
  updateTransactionAction,
} from "@/server/actions/finance.actions";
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

const NUMPAD_KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "000", "0"] as const;

function getDefaultCategory(mode: TransactionTypeValue): string {
  if (mode === "INCOME") return "Uang Saku";
  if (mode === "TRANSFER") return "Tabungan";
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

  if (!isOpen) return null;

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

    const payload = {
      ...(editingTransaction ? { id: editingTransaction.id } : {}),
      type: mode,
      amount: numericAmount,
      category,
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

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingTransaction ? "Edit Transaksi" : "Catat Transaksi"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-edge bg-card px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            {editingTransaction ? "Edit Transaksi" : "Catat Transaksi"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form transaksi"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-surface-container p-1">
          {(
            [
              { value: "EXPENSE", label: "Pengeluaran" },
              { value: "INCOME", label: "Pemasukan" },
              { value: "TRANSFER", label: "Transfer" },
            ] as const
          ).map((item) => (
            <button
              key={item.value}
              type="button"
              onClick={() => handleModeChange(item.value)}
              className={`min-h-[44px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                mode === item.value
                  ? "bg-card text-primary shadow-xs"
                  : "text-ink-secondary hover:text-ink"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Nominal Display */}
        <div className="rounded-2xl border border-edge bg-surface-container-low px-4 py-3 text-right">
          <p className="text-[11px] font-medium text-ink-muted">Nominal</p>
          <p className="text-2xl font-bold text-ink tabular-nums tracking-tight">
            {formatRupiah(numericAmount)}
          </p>
        </div>

        {/* Wallet Selector(s) */}
        <div className="space-y-2">
          {mode !== "INCOME" && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-ink-secondary">
                {mode === "TRANSFER" ? "Dari Kantong" : "Pakai Kantong"}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(["CASH", "EWALLET", "SAVINGS"] as const)
                  .filter((w) => mode === "TRANSFER" || w !== "SAVINGS")
                  .map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setFromWallet(w)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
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
          )}

          {mode !== "EXPENSE" && (
            <div className="space-y-1">
              <p className="text-xs font-medium text-ink-secondary">
                {mode === "TRANSFER" ? "Ke Kantong" : "Masuk ke Kantong"}
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                {(["CASH", "EWALLET", "SAVINGS"] as const)
                  .filter((w) => mode === "TRANSFER" || w !== "SAVINGS")
                  .map((w) => (
                    <button
                      key={w}
                      type="button"
                      onClick={() => setToWallet(w)}
                      className={`min-h-[44px] rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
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
        </div>

        {/* Category Chips */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink-secondary">Kategori</p>
          <div className="flex flex-wrap gap-1.5">
            {TRANSACTION_CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategory(cat)}
                className={`min-h-[44px] px-3 rounded-full border text-xs font-medium transition-colors cursor-pointer ${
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

        {/* Short Note */}
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={140}
          placeholder="Catatan singkat (opsional)"
          className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary"
        />

        {/* Calculator Numpad */}
        <div className="grid grid-cols-3 gap-2">
          {NUMPAD_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => handleKeyPress(key)}
              className="min-h-[44px] rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-base font-semibold text-ink tabular-nums active:scale-95 transition-transform cursor-pointer"
            >
              {key}
            </button>
          ))}
          <button
            type="button"
            onClick={handleBackspace}
            aria-label="Hapus digit"
            className="min-h-[44px] rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-ink-secondary active:scale-95 transition-transform cursor-pointer"
          >
            <Delete className="h-5 w-5" />
          </button>
        </div>

        {/* Submit Button */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={isPending || numericAmount <= 0}
          className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
        >
          {isPending
            ? "Menyimpan..."
            : editingTransaction
            ? "Simpan Perubahan"
            : "Simpan"}
        </button>
      </div>
    </div>
  );
}
