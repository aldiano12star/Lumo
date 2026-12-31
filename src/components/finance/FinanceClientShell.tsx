"use client";

import { Suspense, useState } from "react";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import {
  WalletCarousel,
  type WalletCardItem,
} from "@/components/finance/WalletCarousel";
import {
  ManualNumpadSheet,
  type EditableTransaction,
  type TransactionTypeValue,
} from "@/components/finance/ManualNumpadSheet";
import {
  TransactionList,
  type TransactionRowItem,
} from "@/components/finance/TransactionList";
import type {
  CategoryBreakdownItem,
  DailyExpenseBar,
} from "@/lib/finance-metrics";

const FinanceCharts = dynamic(
  () =>
    import("@/components/finance/FinanceCharts").then(
      (mod) => mod.FinanceCharts
    ),
  {
    ssr: false,
    loading: () => (
      <section className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-hidden="true">
        <div className="h-56 rounded-3xl border border-edge bg-card motion-safe:animate-pulse" />
        <div className="h-56 rounded-3xl border border-edge bg-card motion-safe:animate-pulse" />
      </section>
    ),
  }
);

interface FinanceClientShellProps {
  wallets: WalletCardItem[];
  transactions: TransactionRowItem[];
  dailyWeekExpenses?: DailyExpenseBar[];
  categoryBreakdown?: CategoryBreakdownItem[];
  weekRangeLabel?: string;
  children?: React.ReactNode;
}

function parseInitialMode(param: string | null): TransactionTypeValue | null {
  if (param === "expense") return "EXPENSE";
  if (param === "income") return "INCOME";
  if (param === "transfer") return "TRANSFER";
  return null;
}

function FinanceClientInner({
  wallets,
  transactions,
  dailyWeekExpenses = [],
  categoryBreakdown = [],
  weekRangeLabel,
  children,
}: FinanceClientShellProps) {
  const searchParams = useSearchParams();
  const initialNewParam = parseInitialMode(searchParams.get("new"));

  const [sheetOpen, setSheetOpen] = useState(Boolean(initialNewParam));
  const [sheetMode, setSheetMode] = useState<TransactionTypeValue>(
    initialNewParam ?? "EXPENSE"
  );
  const [editingTxn, setEditingTxn] = useState<EditableTransaction | null>(null);
  const [sheetVersion, setSheetVersion] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  function openNewSheet(mode: TransactionTypeValue) {
    setEditingTxn(null);
    setSheetMode(mode);
    setSheetVersion((v) => v + 1);
    setSheetOpen(true);
  }

  function openEditSheet(txn: EditableTransaction) {
    setEditingTxn(txn);
    setSheetMode(txn.type);
    setSheetVersion((v) => v + 1);
    setSheetOpen(true);
  }

  return (
    <>
      <WalletCarousel wallets={wallets} onQuickAction={openNewSheet} />

      {children}

      <FinanceCharts
        dailyWeekExpenses={dailyWeekExpenses}
        categoryBreakdown={categoryBreakdown}
        weekRangeLabel={weekRangeLabel}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
      />

      <TransactionList
        transactions={transactions}
        onEdit={openEditSheet}
        selectedCategory={selectedCategory}
        onClearCategory={() => setSelectedCategory(null)}
      />

      <ManualNumpadSheet
        key={sheetVersion}
        isOpen={sheetOpen}
        defaultMode={sheetMode}
        editingTransaction={editingTxn}
        onClose={() => setSheetOpen(false)}
      />
    </>
  );
}

export function FinanceClientShell(props: FinanceClientShellProps) {
  return (
    <Suspense fallback={null}>
      <FinanceClientInner {...props} />
    </Suspense>
  );
}
