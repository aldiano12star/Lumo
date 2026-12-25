"use client";

import { useTransition } from "react";
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  Pencil,
  Trash2,
  X,
} from "lucide-react";
import { formatRupiah } from "@/lib/date-wib";
import { deleteTransactionAction } from "@/server/actions/finance.actions";
import { toast } from "@/components/ui/Toast";
import type {
  EditableTransaction,
  TransactionTypeValue,
  WalletTypeValue,
} from "@/components/finance/ManualNumpadSheet";

export interface TransactionRowItem {
  id: string;
  type: TransactionTypeValue;
  amount: number;
  category: string;
  note: string | null;
  fromWalletType: WalletTypeValue | null;
  toWalletType: WalletTypeValue | null;
  occurredAtLabel: string;
}

interface TransactionListProps {
  transactions: TransactionRowItem[];
  onEdit: (txn: EditableTransaction) => void;
  selectedCategory?: string | null;
  onClearCategory?: () => void;
}

const WALLET_SHORT: Record<WalletTypeValue, string> = {
  CASH: "Tunai",
  EWALLET: "E-Wallet",
  SAVINGS: "Tabungan",
};

function formatWalletFlow(txn: TransactionRowItem): string {
  if (txn.type === "EXPENSE" && txn.fromWalletType) {
    return WALLET_SHORT[txn.fromWalletType];
  }
  if (txn.type === "INCOME" && txn.toWalletType) {
    return WALLET_SHORT[txn.toWalletType];
  }
  if (txn.type === "TRANSFER" && txn.fromWalletType && txn.toWalletType) {
    return `${WALLET_SHORT[txn.fromWalletType]} → ${WALLET_SHORT[txn.toWalletType]}`;
  }
  return "-";
}

function TypeIcon({ type }: { type: TransactionTypeValue }) {
  if (type === "INCOME") {
    return <ArrowDownLeft className="h-5 w-5 text-success shrink-0" />;
  }
  if (type === "TRANSFER") {
    return <ArrowLeftRight className="h-5 w-5 text-accent-amber shrink-0" />;
  }
  return <ArrowUpRight className="h-5 w-5 text-primary shrink-0" />;
}

export function TransactionList({
  transactions,
  onEdit,
  selectedCategory = null,
  onClearCategory,
}: TransactionListProps) {
  const [isPending, startTransition] = useTransition();

  const visibleTransactions = selectedCategory
    ? transactions.filter((t) => t.category === selectedCategory)
    : transactions;

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteTransactionAction(id);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <h2 className="text-base font-bold text-ink truncate">
            Riwayat Transaksi
          </h2>
          {selectedCategory && onClearCategory && (
            <button
              type="button"
              onClick={onClearCategory}
              className="min-h-[44px] px-2.5 rounded-full bg-primary/10 text-primary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <span className="truncate max-w-[110px]">{selectedCategory}</span>
              <X className="h-3.5 w-3.5 shrink-0" />
            </button>
          )}
        </div>
        <span className="text-xs text-ink-muted tabular-nums shrink-0">
          {visibleTransactions.length} catatan
        </span>
      </div>

      {visibleTransactions.length === 0 ? (
        <p className="text-xs text-ink-muted py-6 text-center">
          {selectedCategory
            ? `Belum ada transaksi pada kategori "${selectedCategory}".`
            : "Belum ada transaksi pada bulan ini. Ketuk tombol di atas untuk mulai mencatat."}
        </p>
      ) : (
        <ul className="divide-y divide-edge/70">
          {visibleTransactions.map((txn) => {
            const amountPrefix =
              txn.type === "INCOME" ? "+" : txn.type === "EXPENSE" ? "-" : "";
            const amountColor =
              txn.type === "INCOME"
                ? "text-success"
                : txn.type === "EXPENSE"
                ? "text-ink"
                : "text-accent-amber";

            return (
              <li
                key={txn.id}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <TypeIcon type={txn.type} />
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <p className="text-sm font-semibold text-ink truncate">
                      {txn.note || txn.category}
                    </p>
                    <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs text-ink-secondary">
                      <span className="truncate">{txn.category}</span>
                      <span aria-hidden="true">•</span>
                      <span className="truncate">{formatWalletFlow(txn)}</span>
                      <span aria-hidden="true">•</span>
                      <span className="shrink-0 tabular-nums">
                        {txn.occurredAtLabel}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <span
                    className={`text-xs sm:text-sm font-bold tabular-nums mr-1 ${amountColor}`}
                  >
                    {amountPrefix}
                    {formatRupiah(txn.amount)}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onEdit({
                        id: txn.id,
                        type: txn.type,
                        amount: txn.amount,
                        category: txn.category,
                        note: txn.note,
                        fromWalletType: txn.fromWalletType,
                        toWalletType: txn.toWalletType,
                      })
                    }
                    aria-label="Edit transaksi"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container-low cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(txn.id)}
                    disabled={isPending}
                    aria-label="Hapus transaksi"
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger hover:bg-danger/10 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
