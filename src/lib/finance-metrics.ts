import { getWibWeekdayIndex } from "@/lib/date-wib";

export interface FinanceTxnForMetrics {
  type: "EXPENSE" | "INCOME" | "TRANSFER";
  amount: number;
  category: string;
  fromWalletId: string | null;
  toWalletId: string | null;
  occurredAt: Date;
}

export interface WalletForMetrics {
  id: string;
  type: "CASH" | "EWALLET" | "SAVINGS";
  balance: number;
}

export interface DailyExpenseBar {
  label: string;
  amount: number;
}

export interface CategoryBreakdownItem {
  category: string;
  amount: number;
  pct: number;
}

export interface MonthlyFinanceMetrics {
  cashBalance: number;
  ewalletBalance: number;
  savingsBalance: number;
  totalIncomeMonth: number;
  totalExpenseMonth: number;
  basisDana: number;
  isFallbackBasis: boolean;
  expenseLimitPct: number;
  savingsTargetPct: number;
  expenseLimitRupiah: number;
  expenseUsedPctOfBasis: number;
  remainingSafeRupiah: number;
  savingsTargetRupiah: number;
  netSavingsMonth: number;
  dailyWeekExpenses: DailyExpenseBar[];
  categoryBreakdown: CategoryBreakdownItem[];
}

const WEEKDAY_LABELS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;

export function calculateMonthlyFinanceMetrics(params: {
  wallets: WalletForMetrics[];
  monthlyTxns: FinanceTxnForMetrics[];
  weeklyExpenseTxns: Array<{ amount: number; occurredAt: Date }>;
  expenseLimitPct?: number;
  savingsTargetPct?: number;
}): MonthlyFinanceMetrics {
  const {
    wallets,
    monthlyTxns,
    weeklyExpenseTxns,
    expenseLimitPct = 80,
    savingsTargetPct = 20,
  } = params;

  const cashWallet = wallets.find((w) => w.type === "CASH");
  const ewalletWallet = wallets.find((w) => w.type === "EWALLET");
  const savingsWallet = wallets.find((w) => w.type === "SAVINGS");

  const cashBalance = cashWallet?.balance ?? 0;
  const ewalletBalance = ewalletWallet?.balance ?? 0;
  const savingsBalance = savingsWallet?.balance ?? 0;

  let totalIncomeMonth = 0;
  let totalExpenseMonth = 0;
  let netSavingsMonth = 0;
  const categoryTotals = new Map<string, number>();

  for (const txn of monthlyTxns) {
    if (txn.type === "INCOME") {
      totalIncomeMonth += txn.amount;
    } else if (txn.type === "EXPENSE") {
      totalExpenseMonth += txn.amount;
      categoryTotals.set(
        txn.category,
        (categoryTotals.get(txn.category) ?? 0) + txn.amount
      );
    } else if (txn.type === "TRANSFER" && savingsWallet) {
      if (txn.toWalletId === savingsWallet.id) {
        netSavingsMonth += txn.amount;
      }
      if (txn.fromWalletId === savingsWallet.id) {
        netSavingsMonth -= txn.amount;
      }
    }
  }

  const isFallbackBasis = totalIncomeMonth <= 0;
  const basisDana = isFallbackBasis
    ? Math.max(0, cashBalance + ewalletBalance)
    : totalIncomeMonth;

  const expenseLimitRupiah = Math.round((expenseLimitPct / 100) * basisDana);
  const expenseUsedPctOfBasis =
    basisDana > 0
      ? Math.round((totalExpenseMonth / basisDana) * 1000) / 10
      : 0;
  const remainingSafeRupiah = Math.max(0, expenseLimitRupiah - totalExpenseMonth);
  const savingsTargetRupiah = Math.round((savingsTargetPct / 100) * basisDana);

  const dailyAmounts = [0, 0, 0, 0, 0, 0, 0];
  for (const txn of weeklyExpenseTxns) {
    const idx = getWibWeekdayIndex(txn.occurredAt);
    dailyAmounts[idx] += txn.amount;
  }

  const dailyWeekExpenses: DailyExpenseBar[] = WEEKDAY_LABELS.map(
    (label, idx) => ({
      label,
      amount: dailyAmounts[idx],
    })
  );

  const categoryBreakdown: CategoryBreakdownItem[] = Array.from(
    categoryTotals.entries()
  )
    .map(([category, amount]) => ({
      category,
      amount,
      pct:
        totalExpenseMonth > 0
          ? Math.round((amount / totalExpenseMonth) * 1000) / 10
          : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    cashBalance,
    ewalletBalance,
    savingsBalance,
    totalIncomeMonth,
    totalExpenseMonth,
    basisDana,
    isFallbackBasis,
    expenseLimitPct,
    savingsTargetPct,
    expenseLimitRupiah,
    expenseUsedPctOfBasis,
    remainingSafeRupiah,
    savingsTargetRupiah,
    netSavingsMonth,
    dailyWeekExpenses,
    categoryBreakdown,
  };
}
