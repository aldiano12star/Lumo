import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { prisma } from "@/lib/prisma";
import {
  formatIndonesianDateTimeShort,
  formatIndonesianMonthLabel,
  formatWibWeekRangeLabel,
  getWibMonthKey,
  getWibMonthRangeFromKey,
  getWibWeekRange,
  shiftMonthKey,
} from "@/lib/date-wib";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import { Budget8020Card } from "@/components/finance/Budget8020Card";
import { FinanceClientShell } from "@/components/finance/FinanceClientShell";
import type { TransactionRowItem } from "@/components/finance/TransactionList";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Keuangan",
};

const MONTH_KEY_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

interface KeuanganPageProps {
  searchParams: Promise<{ month?: string }>;
}

export default async function KeuanganPage({
  searchParams,
}: KeuanganPageProps) {
  const params = await searchParams;
  const now = new Date();
  const currentMonthKey = getWibMonthKey(now);
  const rawMonth = params.month?.trim() ?? "";
  const selectedMonthKey =
    MONTH_KEY_RE.test(rawMonth) && rawMonth <= currentMonthKey
      ? rawMonth
      : currentMonthKey;

  const isCurrentMonth = selectedMonthKey === currentMonthKey;
  const prevMonthKey = shiftMonthKey(selectedMonthKey, -1);
  const nextMonthKey = shiftMonthKey(selectedMonthKey, 1);

  const { start: monthStart, end: monthEnd } =
    getWibMonthRangeFromKey(selectedMonthKey);
  const { start: weekStart, end: weekEnd } = getWibWeekRange(now);
  const weekRangeLabel = formatWibWeekRangeLabel(weekStart, weekEnd);

  const [profile, wallets, monthlyTxns, weeklyExpenseTxns] = await Promise.all([
    prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
      select: { expenseLimitPct: true, savingsTargetPct: true },
    }),
    prisma.wallet.findMany({
      select: { id: true, type: true, name: true, balance: true },
    }),
    prisma.financeTransaction.findMany({
      where: {
        occurredAt: {
          gte: monthStart,
          lt: monthEnd,
        },
      },
      include: {
        fromWallet: { select: { type: true } },
        toWallet: { select: { type: true } },
      },
      orderBy: { occurredAt: "desc" },
    }),
    prisma.financeTransaction.findMany({
      where: {
        type: "EXPENSE",
        occurredAt: {
          gte: weekStart,
          lt: weekEnd,
        },
      },
      select: { amount: true, occurredAt: true },
    }),
  ]);

  const metrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns,
    weeklyExpenseTxns,
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
  });

  const serializedTxns: TransactionRowItem[] = monthlyTxns.map((txn) => ({
    id: txn.id,
    type: txn.type,
    amount: txn.amount,
    category: txn.category,
    note: txn.note,
    fromWalletType: txn.fromWallet?.type ?? null,
    toWalletType: txn.toWallet?.type ?? null,
    occurredAtLabel: formatIndonesianDateTimeShort(txn.occurredAt),
  }));

  return (
    <div className="space-y-4">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
            Keuangan
          </h1>
          <p className="text-xs text-ink-muted truncate">
            Pantau Tunai, E-Wallet, Tabungan &amp; Aturan 80/20
          </p>
        </div>

        {/* Compact Month Switcher */}
        <div className="flex items-center rounded-2xl border border-edge bg-card shrink-0">
          <Link
            href={`/keuangan?month=${prevMonthKey}`}
            aria-label="Bulan sebelumnya"
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-ink-secondary hover:text-primary transition-colors"
          >
            <ChevronLeft className="h-4 w-4 shrink-0" />
          </Link>
          <span className="text-[11px] font-semibold text-ink whitespace-nowrap tabular-nums px-0.5">
            {formatIndonesianMonthLabel(selectedMonthKey)}
          </span>
          {isCurrentMonth ? (
            <span
              aria-disabled="true"
              className="min-h-[44px] min-w-[36px] flex items-center justify-center text-ink-muted/40"
            >
              <ChevronRight className="h-4 w-4 shrink-0" />
            </span>
          ) : (
            <Link
              href={
                nextMonthKey === currentMonthKey
                  ? "/keuangan"
                  : `/keuangan?month=${nextMonthKey}`
              }
              aria-label="Bulan berikutnya"
              className="min-h-[44px] min-w-[36px] flex items-center justify-center text-ink-secondary hover:text-primary transition-colors"
            >
              <ChevronRight className="h-4 w-4 shrink-0" />
            </Link>
          )}
        </div>
      </header>

      <FinanceClientShell
        wallets={wallets}
        transactions={serializedTxns}
        dailyWeekExpenses={metrics.dailyWeekExpenses}
        categoryBreakdown={metrics.categoryBreakdown}
        weekRangeLabel={weekRangeLabel}
      >
        <Budget8020Card metrics={metrics} />
      </FinanceClientShell>
    </div>
  );
}
