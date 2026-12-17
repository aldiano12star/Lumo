"use client";

import { Suspense, useState } from "react";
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

interface FinanceClientShellProps {
  wallets: WalletCardItem[];
  transactions: TransactionRowItem[];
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

      <TransactionList transactions={transactions} onEdit={openEditSheet} />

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
