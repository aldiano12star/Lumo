import { Scale, Sparkles } from "lucide-react";
import { formatRupiah } from "@/lib/date-wib";
import type { MonthlyFinanceMetrics } from "@/lib/finance-metrics";

interface Budget8020CardProps {
  metrics: MonthlyFinanceMetrics;
}

function getBudgetComment(metrics: MonthlyFinanceMetrics): string {
  const totalBalance =
    metrics.cashBalance + metrics.ewalletBalance + metrics.savingsBalance;
  if (metrics.totalIncomeMonth <= 0) {
    if (totalBalance > 0) {
      return `Saldo dasar sudah tersimpan. Batas jajan ${metrics.expenseLimitPct}/${metrics.savingsTargetPct} mulai dihitung saat pemasukan bulan ini dicatat.`;
    }
    return `Belum ada saldo atau pemasukan bulan ini. Catat uang saku dulu supaya patokan ${metrics.expenseLimitPct}/${metrics.savingsTargetPct} aktif.`;
  }
  if (metrics.expenseUsedPctOfBasis > metrics.expenseLimitPct) {
    return `Pengeluaran bulan ini sedikit melewati batas ${metrics.expenseLimitPct}%. Pelan-pelan rem jajan dulu ya.`;
  }
  if (
    metrics.savingsTargetRupiah > 0 &&
    metrics.netSavingsMonth >= metrics.savingsTargetRupiah
  ) {
    return `Keren! Target tabungan ${metrics.savingsTargetPct}% bulan ini sudah aman tercapai, jajan tetap di jalur.`;
  }
  return `Masih aman! Jatah jajan tersisa ${formatRupiah(
    metrics.remainingSafeRupiah
  )} sebelum menyentuh batas ${metrics.expenseLimitPct}%.`;
}

export function Budget8020Card({ metrics }: Budget8020CardProps) {
  const {
    basisDana,
    totalIncomeMonth,
    expenseLimitPct,
    savingsTargetPct,
    expenseLimitRupiah,
    totalExpenseMonth,
    expenseUsedPctOfBasis,
    remainingSafeRupiah,
    savingsTargetRupiah,
    netSavingsMonth,
  } = metrics;

  const hasMonthlyIncome = totalIncomeMonth > 0;

  const isOverLimit = expenseUsedPctOfBasis > expenseLimitPct;
  const expenseFillPct =
    expenseLimitPct > 0
      ? Math.min(100, Math.round((expenseUsedPctOfBasis / expenseLimitPct) * 100))
      : 0;
  const savingsFillPct =
    savingsTargetRupiah > 0
      ? Math.min(100, Math.max(0, Math.round((netSavingsMonth / savingsTargetRupiah) * 100)))
      : 0;

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Scale className="h-5 w-5 text-primary shrink-0" />
          <h2 className="text-base font-bold text-ink truncate">
            Aturan {expenseLimitPct}/{savingsTargetPct} Bulan Ini
          </h2>
        </div>
        <span className="text-xs font-medium text-ink-muted tabular-nums shrink-0">
          {hasMonthlyIncome ? `Basis: ${formatRupiah(basisDana)}` : "Menunggu pemasukan"}
        </span>
      </div>

      {hasMonthlyIncome && (
        <>
          {/* Expense 80% Progress */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
          <span className="font-medium text-ink-secondary">
            {expenseUsedPctOfBasis}% / {expenseLimitPct}% Terpakai
          </span>
          <span
            className={`font-semibold shrink-0 ${
              isOverLimit ? "text-danger" : "text-ink"
            }`}
          >
            Sisa aman: {formatRupiah(remainingSafeRupiah)}
          </span>
        </div>
        <div className="h-2.5 w-full rounded-full bg-surface-container overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-300 ${
              isOverLimit ? "bg-danger" : "bg-primary"
            }`}
            style={{ width: `${expenseFillPct}%` }}
          />
        </div>
        <div className="flex items-center justify-between gap-2 text-[11px] text-ink-muted tabular-nums">
          <span>Terpakai: {formatRupiah(totalExpenseMonth)}</span>
          <span>Batas {expenseLimitPct}%: {formatRupiah(expenseLimitRupiah)}</span>
        </div>
      </div>

          {/* Savings 20% Progress */}
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
              <span className="font-medium text-ink-secondary">
                Target Tabungan ({savingsTargetPct}%)
              </span>
              <span className="font-semibold text-success shrink-0">
                {formatRupiah(netSavingsMonth)} / {formatRupiah(savingsTargetRupiah)}
              </span>
            </div>
            <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-success transition-all duration-300"
                style={{ width: `${savingsFillPct}%` }}
              />
            </div>
          </div>
        </>
      )}

      {/* Lumo Contextual Note */}
      <div className="rounded-2xl bg-surface-container-low border border-edge/70 px-3.5 py-2.5 flex items-start gap-2">
        <Sparkles className="h-4 w-4 text-accent-amber shrink-0 mt-0.5" />
        <p className="text-xs text-ink-secondary leading-relaxed min-w-0 flex-1">
          {getBudgetComment(metrics)}
        </p>
      </div>
    </section>
  );
}
