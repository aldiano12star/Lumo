import { describe, expect, it } from "vitest";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import { upsertTransactionSchema } from "@/lib/validations/finance.schema";

const wallets = [
  { id: "w-cash", type: "CASH" as const, balance: 100_000 },
  { id: "w-ewallet", type: "EWALLET" as const, balance: 150_000 },
  { id: "w-savings", type: "SAVINGS" as const, balance: 500_000 },
];

describe("calculateMonthlyFinanceMetrics", () => {
  it("computes 80/20 metrics from monthly income and excludes transfers from expenses", () => {
    const now = new Date("2026-12-16T05:00:00Z"); // Wed in WIB
    const result = calculateMonthlyFinanceMetrics({
      wallets,
      monthlyTxns: [
        {
          type: "INCOME",
          amount: 400_000,
          category: "Uang Saku",
          fromWalletId: null,
          toWalletId: "w-cash",
          occurredAt: now,
        },
        {
          type: "EXPENSE",
          amount: 100_000,
          category: "Makanan/Jajan",
          fromWalletId: "w-cash",
          toWalletId: null,
          occurredAt: now,
        },
        {
          type: "TRANSFER",
          amount: 80_000,
          category: "Tabungan",
          fromWalletId: "w-ewallet",
          toWalletId: "w-savings",
          occurredAt: now,
        },
      ],
      weeklyExpenseTxns: [{ amount: 100_000, occurredAt: now }],
    });

    expect(result.basisDana).toBe(400_000);
    expect(result.isFallbackBasis).toBe(false);
    expect(result.expenseLimitRupiah).toBe(320_000);
    expect(result.totalExpenseMonth).toBe(100_000);
    expect(result.expenseUsedPctOfBasis).toBe(25);
    expect(result.remainingSafeRupiah).toBe(220_000);
    expect(result.savingsTargetRupiah).toBe(80_000);
    expect(result.netSavingsMonth).toBe(80_000);
    expect(result.dailyWeekExpenses[2]).toEqual({ label: "Rab", amount: 100_000 });
    expect(result.categoryBreakdown[0]).toEqual({
      category: "Makanan/Jajan",
      amount: 100_000,
      pct: 100,
    });
  });

  it("falls back to CASH + EWALLET balance when monthly income is 0", () => {
    const result = calculateMonthlyFinanceMetrics({
      wallets,
      monthlyTxns: [],
      weeklyExpenseTxns: [],
    });

    expect(result.isFallbackBasis).toBe(true);
    expect(result.basisDana).toBe(250_000);
    expect(result.expenseLimitRupiah).toBe(200_000);
    expect(result.savingsTargetRupiah).toBe(50_000);
    expect(result.expenseUsedPctOfBasis).toBe(0);
  });

  it("handles zero wallets and zero transactions safely without NaN", () => {
    const result = calculateMonthlyFinanceMetrics({
      wallets: [
        { id: "w-cash", type: "CASH", balance: 0 },
        { id: "w-ewallet", type: "EWALLET", balance: 0 },
        { id: "w-savings", type: "SAVINGS", balance: 0 },
      ],
      monthlyTxns: [],
      weeklyExpenseTxns: [],
    });

    expect(result.basisDana).toBe(0);
    expect(result.expenseUsedPctOfBasis).toBe(0);
    expect(result.remainingSafeRupiah).toBe(0);
  });
});

describe("upsertTransactionSchema", () => {
  it("rejects TRANSFER between identical wallets", () => {
    const parsed = upsertTransactionSchema.safeParse({
      type: "TRANSFER",
      amount: 50_000,
      category: "Tabungan",
      fromWalletType: "CASH",
      toWalletType: "CASH",
    });

    expect(parsed.success).toBe(false);
  });

  it("rejects EXPENSE from SAVINGS wallet", () => {
    const parsed = upsertTransactionSchema.safeParse({
      type: "EXPENSE",
      amount: 10_000,
      category: "Makanan/Jajan",
      fromWalletType: "SAVINGS",
    });

    expect(parsed.success).toBe(false);
  });

  it("accepts valid INCOME to EWALLET", () => {
    const parsed = upsertTransactionSchema.safeParse({
      type: "INCOME",
      amount: 100_000,
      category: "Uang Saku",
      toWalletType: "EWALLET",
    });

    expect(parsed.success).toBe(true);
  });
});
