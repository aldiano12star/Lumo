"use client";

import {
  Banknote,
  Smartphone,
  PiggyBank,
  ArrowLeftRight,
  MinusCircle,
  PlusCircle,
} from "lucide-react";
import { formatRupiah } from "@/lib/date-wib";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

export interface WalletCardItem {
  id: string;
  type: "CASH" | "EWALLET" | "SAVINGS";
  name: string;
  balance: number;
}

interface WalletCarouselProps {
  wallets: WalletCardItem[];
  onQuickAction: (mode: "EXPENSE" | "INCOME" | "TRANSFER") => void;
}

const WALLET_ORDER: Array<WalletCardItem["type"]> = [
  "CASH",
  "EWALLET",
  "SAVINGS",
];

function WalletIcon({ type }: { type: WalletCardItem["type"] }) {
  if (type === "CASH") {
    return <Banknote className="h-5 w-5 text-ink-secondary shrink-0" />;
  }
  if (type === "EWALLET") {
    return <Smartphone className="h-5 w-5 text-primary shrink-0" />;
  }
  return <PiggyBank className="h-5 w-5 text-success shrink-0" />;
}

export function WalletCarousel({
  wallets,
  onQuickAction,
}: WalletCarouselProps) {
  const orderedWallets = WALLET_ORDER.map((type) =>
    wallets.find((w) => w.type === type)
  ).filter((w): w is WalletCardItem => Boolean(w));

  return (
    <section className="space-y-3">
      {/* Snap-scroll on narrow screens with peek, 3-col grid on sm+ */}
      <div className="flex snap-x snap-mandatory overflow-x-auto no-scrollbar gap-3 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-3 sm:overflow-visible">
        {orderedWallets.map((wallet) => {
          const isSavings = wallet.type === "SAVINGS";
          return (
            <div
              key={wallet.id}
              className={`min-w-[78%] snap-start sm:min-w-0 rounded-3xl border p-4 shadow-xs space-y-2.5 ${
                isSavings
                  ? "border-success/35 bg-card"
                  : "border-edge bg-card"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <WalletIcon type={wallet.type} />
                  <span className="text-xs font-semibold text-ink-secondary truncate">
                    {wallet.name}
                  </span>
                </div>
                {isSavings && (
                  <span className="rounded-full bg-success/15 text-success px-2 py-0.5 text-[10px] font-semibold shrink-0">
                    Tabungan
                  </span>
                )}
              </div>

              <p className="text-lg font-bold text-ink tabular-nums truncate">
                <AnimatedNumber value={wallet.balance} format={formatRupiah} />
              </p>
            </div>
          );
        })}
      </div>

      {/* 3 Quick Action Buttons */}
      <div className="grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => onQuickAction("EXPENSE")}
          className="min-h-[44px] px-2.5 rounded-2xl border border-edge bg-card hover:bg-surface-container-low text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] whitespace-nowrap"
        >
          <MinusCircle className="h-4 w-4 text-primary shrink-0" />
          <span>Keluar</span>
        </button>
        <button
          type="button"
          onClick={() => onQuickAction("INCOME")}
          className="min-h-[44px] px-2.5 rounded-2xl border border-edge bg-card hover:bg-surface-container-low text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] whitespace-nowrap"
        >
          <PlusCircle className="h-4 w-4 text-success shrink-0" />
          <span>Masuk</span>
        </button>
        <button
          type="button"
          onClick={() => onQuickAction("TRANSFER")}
          className="min-h-[44px] px-2.5 rounded-2xl border border-edge bg-card hover:bg-surface-container-low text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer active:scale-[0.98] whitespace-nowrap"
        >
          <ArrowLeftRight className="h-4 w-4 text-accent-amber shrink-0" />
          <span>Transfer</span>
        </button>
      </div>
    </section>
  );
}
