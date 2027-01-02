import Link from "next/link";
import {
  CalendarClock,
  CheckCircle2,
  ChevronRight,
  Circle,
  CheckSquare,
  Wallet,
  Sparkles,
  ScrollText,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { pickCountdownTask } from "@/lib/companion-helpers";
import { generateDailyQuest } from "@/lib/daily-quest";
import {
  formatIndonesianShortDate,
  formatRupiah,
  getWibDateKey,
  getWibGreetingPeriod,
  getWibHour,
  getWibMonthRange,
} from "@/lib/date-wib";
import { buildLumoDialogue } from "@/lib/lumo-dialogue";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import { getHomeKamarTeaser } from "@/server/queries/kamar-summary";
import { TopUtilityBar } from "@/components/navigation/TopUtilityBar";
import { LumoCompanionCard } from "@/components/lumo/LumoCompanionCard";
import {
  TodayHabitsWidget,
  type TodayHabitItem,
} from "@/components/home/TodayHabitsWidget";
import { TodayTasksList } from "@/components/home/TodayTasksList";

export const dynamic = "force-dynamic";

const TASK_TYPE_LABEL: Record<string, string> = {
  PR_BIASA: "PR Biasa",
  TUGAS_SENDIRI: "Tugas Sendiri",
  TUGAS_KELOMPOK: "Tugas Kelompok",
  ULANGAN_UJIAN: "Ulangan / Ujian",
};

function formatDueBadge(dueDate: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
  }).format(dueDate);
}

export default async function TodayHomePage() {
  const now = new Date();
  const dateKey = getWibDateKey(now);
  const wibHour = getWibHour(now);
  const greeting = getWibGreetingPeriod(wibHour);
  const formattedDate = formatIndonesianShortDate(now);
  const { start: monthStart, end: monthEnd } = getWibMonthRange(now);

  const [
    profile,
    nearestTasks,
    activeHabits,
    wallets,
    monthlyTxns,
    notifications,
    scheduleCount,
    totalTaskCount,
    gradeCount,
    countdownCandidates,
    dailyQuestLog,
    kamarTeaser,
  ] = await Promise.all([
    prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
    }),
    prisma.task.findMany({
      where: { isCompleted: false },
      include: { subject: { select: { name: true } } },
      orderBy: [{ isPinned: "desc" }, { dueDate: "asc" }],
      take: 3,
    }),
    prisma.habit.findMany({
      where: { isActive: true },
      include: {
        logs: {
          where: { dateKey },
          take: 1,
        },
      },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    }),
    prisma.wallet.findMany(),
    prisma.financeTransaction.findMany({
      where: {
        occurredAt: {
          gte: monthStart,
          lt: monthEnd,
        },
      },
      select: {
        type: true,
        amount: true,
        category: true,
        fromWalletId: true,
        toWalletId: true,
        occurredAt: true,
      },
    }),
    prisma.notificationHistory.findMany({
      orderBy: { createdAt: "desc" },
      take: 10,
    }),
    prisma.weeklySchedule.count({ where: { isActive: true } }),
    prisma.task.count(),
    prisma.gradeRecord.count(),
    prisma.task.findMany({
      where: {
        isCompleted: false,
        OR: [{ taskType: "ULANGAN_UJIAN" }, { isPinned: true }],
      },
      select: {
        id: true,
        title: true,
        taskType: true,
        isPinned: true,
        isCompleted: true,
        dueDate: true,
      },
      orderBy: { dueDate: "asc" },
      take: 10,
    }),
    prisma.dailyQuestLog.findUnique({
      where: {
        userId_dateKey: {
          userId: "fauzan-primary",
          dateKey,
        },
      },
      select: { status: true },
    }),
    getHomeKamarTeaser(),
  ]);

  const financeMetrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns,
    weeklyExpenseTxns: [],
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
  });

  const {
    cashBalance,
    ewalletBalance,
    savingsBalance,
    expenseLimitPct,
    savingsTargetPct,
    expenseUsedPctOfBasis,
    remainingSafeRupiah: safeRemainingExpense,
    savingsTargetRupiah,
    netSavingsMonth: monthlySavingsNet,
  } = financeMetrics;
  const expensePctUsed = Math.min(100, Math.round(expenseUsedPctOfBasis));

  const habitItems: TodayHabitItem[] = activeHabits.map((h) => {
    const todayLog = h.logs[0];
    return {
      id: h.id,
      title: h.title,
      habitType: h.habitType,
      targetCount: h.targetCount,
      unitLabel: h.unitLabel,
      currentCount: todayLog?.currentCount ?? 0,
      isCompleted: todayLog?.isCompleted ?? false,
    };
  });

  const completedHabitsToday = habitItems.filter((h) => h.isCompleted).length;

  const hasMonthlyIncome = financeMetrics.totalIncomeMonth > 0;
  const totalWalletBalance = cashBalance + ewalletBalance + savingsBalance;
  const hasFinanceBasis = hasMonthlyIncome;
  const firstName =
    (profile?.name ?? "Fauzan").trim().split(/\s+/)[0] || "Fauzan";

  const setupChecklist = [
    {
      label: "Catat uang saku atau saldo awal",
      href: "/keuangan",
      done:
        monthlyTxns.length > 0 ||
        cashBalance > 0 ||
        ewalletBalance > 0 ||
        savingsBalance > 0,
    },
    {
      label: "Isi jadwal sekolah atau les rutin",
      href: "/tugas?tab=jadwal",
      done: scheduleCount > 0,
    },
    {
      label: "Buat habit harian pertamamu",
      href: "/habit",
      done: habitItems.length > 0,
    },
    {
      label: "Catat tugas atau nilai pertama",
      href: "/tugas",
      done: totalTaskCount > 0 || gradeCount > 0,
    },
  ];
  const setupCompletedCount = setupChecklist.filter((item) => item.done).length;
  const showSetupCard = setupCompletedCount < setupChecklist.length;

  const countdownTask = pickCountdownTask(countdownCandidates, now);

  const dailyQuest = generateDailyQuest({
    dateKey,
    habits: activeHabits.map((h) => ({
      id: h.id,
      title: h.title,
      allowQuestModifier: h.allowQuestModifier,
      isActive: h.isActive,
    })),
    activeTasks: nearestTasks.map((t) => ({
      id: t.id,
      title: t.title,
      dueDate: t.dueDate,
      isPinned: t.isPinned,
      isCompleted: t.isCompleted,
    })),
  });
  const showDailyQuestBanner =
    (!dailyQuestLog || dailyQuestLog.status === "ACTIVE") &&
    dailyQuest.questType !== "NORMAL";

  const isBudgetTight =
    hasFinanceBasis &&
    expenseLimitPct > 0 &&
    expenseUsedPctOfBasis >= expenseLimitPct * 0.8;

  const { expression, message, category, entryId } = buildLumoDialogue({
    wibHour,
    pendingTaskCount: nearestTasks.length,
    completedHabitsToday,
    totalHabitsToday: habitItems.length,
    safeRemainingExpense,
    hasFinanceBasis,
    isOnboarding: showSetupCard && totalTaskCount === 0 && monthlyTxns.length === 0,
    isBudgetTight,
  });

  const serializedNotifications = notifications.map((n) => ({
    id: n.id,
    title: n.title,
    body: n.body,
    linkUrl: n.linkUrl,
    isRead: n.isRead,
    createdAt: n.createdAt.toISOString(),
  }));

  const expenseBarPct =
    expenseLimitPct > 0
      ? Math.min(100, Math.round((expensePctUsed / expenseLimitPct) * 100))
      : 0;

  return (
    <div className="space-y-4">
      {/* 1. Top Utility Bar */}
      <TopUtilityBar
        greeting={greeting}
        userName={firstName}
        formattedDate={formattedDate}
        notifications={serializedNotifications}
      />

      {/* 2. Kartu Lumo Companion Interaktif */}
      <LumoCompanionCard
        expression={expression}
        message={message}
        category={category}
        entryId={entryId}
        wibHour={wibHour}
        safeRemainingExpense={safeRemainingExpense}
        totalXp={profile?.totalXp ?? 0}
        serverEarnedCoins={kamarTeaser.serverEarnedCoins}
        focusHabits={activeHabits.map((h) => ({ id: h.id, title: h.title }))}
        focusTasks={nearestTasks.map((t) => ({ id: t.id, title: t.title }))}
      />

      {/* 2a. Widget Countdown Tipis (hanya muncul bila ada Ulangan/Tugas Disematkan mendatang) */}
      {showDailyQuestBanner && (
        <Link
          href="/habit"
          className="min-h-[44px] rounded-2xl border border-primary/20 bg-card hover:bg-surface-container-low px-4 py-2.5 flex items-center justify-between gap-2.5 transition-colors shadow-xs"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <span className="text-xs font-semibold text-ink truncate">
              {dailyQuest.title}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {dailyQuest.bonusXp > 0 && (
              <span className="text-[11px] font-bold text-primary tabular-nums whitespace-nowrap">
                +{dailyQuest.bonusXp} XP
              </span>
            )}
            <ChevronRight className="h-4 w-4 text-ink-muted shrink-0" />
          </div>
        </Link>
      )}

      {countdownTask && (
        <Link
          href="/tugas"
          className="min-h-[44px] rounded-2xl bg-primary/10 hover:bg-primary/15 px-4 py-2.5 flex items-center justify-between gap-2.5 transition-colors"
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <CalendarClock className="h-4 w-4 text-primary shrink-0" />
            <span className="text-xs font-semibold text-ink truncate">
              {countdownTask.title}
            </span>
            <span className="text-ink-muted shrink-0" aria-hidden="true">
              ·
            </span>
            <span className="text-xs font-bold text-primary whitespace-nowrap shrink-0 tabular-nums">
              {countdownTask.countdownLabel}
            </span>
          </div>
          <ChevronRight className="h-4 w-4 text-primary/70 shrink-0" />
        </Link>
      )}

      {/* 2b. Kartu Setup Awal Ringan (otomatis hilang jika semua sudah diisi) */}
      {showSetupCard && (
        <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold text-ink">Setup Awal</h2>
              <span className="text-xs font-medium text-ink-muted tabular-nums">
                {setupCompletedCount}/{setupChecklist.length} selesai
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
              <div
                className="h-full rounded-full bg-primary transition-all duration-300"
                style={{
                  width: `${
                    setupCompletedCount === 0
                      ? 0
                      : Math.round(
                          (setupCompletedCount / setupChecklist.length) * 100
                        )
                  }%`,
                }}
              />
            </div>
          </div>
          <ul className="divide-y divide-edge/60">
            {setupChecklist.map((item) => (
              <li key={item.label}>
                <Link
                  href={item.href}
                  className="min-h-[44px] py-1.5 flex items-center justify-between gap-3 text-sm transition-colors hover:opacity-80"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    {item.done ? (
                      <CheckCircle2 className="h-4 w-4 text-success shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-ink-muted shrink-0" />
                    )}
                    <span
                      className={`truncate text-xs font-medium ${
                        item.done
                          ? "line-through text-ink-muted"
                          : "text-ink"
                      }`}
                    >
                      {item.label}
                    </span>
                  </div>
                  {!item.done && (
                    <ChevronRight className="h-4 w-4 text-ink-muted shrink-0" />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 3. Tautan Rapor Mingguan (ringan agar fokus utama tetap di Lumo & Fokus Hari Ini) */}
      <Link
        href="/rapor"
        className="block rounded-2xl bg-surface-container-low hover:bg-surface-container px-4 py-3 transition-colors"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <ScrollText className="h-4 w-4 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-xs font-semibold text-ink truncate">
                Rapor Mingguan
              </h2>
              <p className="text-[11px] text-ink-muted truncate">
                Evaluasi jujur &amp; saran praktis Lumo tiap minggu.
              </p>
            </div>
          </div>
          <ChevronRight className="h-4 w-4 text-ink-muted shrink-0" />
        </div>
      </Link>

      {/* 4. Kartu Bento "Fokus Hari Ini" */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">Fokus Hari Ini</h2>
          <span className="text-xs text-ink-muted tabular-nums">
            {completedHabitsToday}/{habitItems.length} habit •{" "}
            {nearestTasks.length} tugas
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Kolom Tugas Terdekat */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <CheckSquare className="h-4 w-4 text-primary shrink-0" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary truncate">
                  Tugas Terdekat
                </h3>
              </div>
              <Link
                href="/tugas"
                className="min-h-[44px] inline-flex items-center text-xs font-semibold text-primary hover:underline shrink-0"
              >
                Lihat Semua
              </Link>
            </div>

            <TodayTasksList
              tasks={nearestTasks.map((task) => ({
                id: task.id,
                title: task.title,
                taskTypeLabel: TASK_TYPE_LABEL[task.taskType] ?? task.taskType,
                subjectName: task.subject?.name ?? "Umum",
                dueLabel: formatDueBadge(task.dueDate),
              }))}
            />
          </div>

          {/* Kolom Habit Hari Ini */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0 flex-1">
                <Sparkles className="h-4 w-4 text-accent-amber shrink-0" />
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-secondary truncate">
                  Habit Hari Ini
                </h3>
              </div>
              <Link
                href="/habit"
                className="min-h-[44px] inline-flex items-center text-xs font-semibold text-primary hover:underline shrink-0"
              >
                Kelola
              </Link>
            </div>

            <TodayHabitsWidget habits={habitItems} dateKey={dateKey} />
          </div>
        </div>
      </section>

      {/* 5. Kartu Ringkasan Keuangan 80/20 */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Wallet className="h-5 w-5 text-primary shrink-0" />
            <h2 className="text-base font-bold text-ink truncate">
              Keuangan 80/20
            </h2>
          </div>
          <Link
            href="/keuangan"
            className="min-h-[44px] inline-flex items-center text-xs font-semibold text-primary hover:underline shrink-0"
          >
            Detail →
          </Link>
        </div>

        <div className="space-y-1.5">
          {hasFinanceBasis ? (
            <>
              <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                <span className="text-ink-secondary font-medium truncate">
                  Batas Jajan ({expensePctUsed}% / {expenseLimitPct}%)
                </span>
                <span className="font-semibold text-ink shrink-0">
                  Sisa: {formatRupiah(safeRemainingExpense)}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-surface-container overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    expensePctUsed > expenseLimitPct ? "bg-danger" : "bg-primary"
                  }`}
                  style={{ width: `${expenseBarPct}%` }}
                />
              </div>
              <p className="text-xs text-ink-muted tabular-nums">
                Target tabungan {savingsTargetPct}%:{" "}
                <span className="font-medium text-ink-secondary">
                  {formatRupiah(monthlySavingsNet)} /{" "}
                  {formatRupiah(savingsTargetRupiah)}
                </span>
              </p>
            </>
          ) : (
            <p className="text-xs text-ink-secondary leading-relaxed">
              {totalWalletBalance > 0
                ? `Saldo dasar sudah tersimpan. Batas jajan ${expenseLimitPct}/${savingsTargetPct} mulai dihitung saat pemasukan bulan ini dicatat.`
                : `Belum ada uang saku bulan ini. Catat pemasukan pertamamu di halaman Keuangan agar batas jajan ${expenseLimitPct}/${savingsTargetPct} otomatis terhitung.`}
            </p>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 min-w-0">
            <p className="text-[11px] text-ink-muted truncate">Tunai</p>
            <p className="text-xs font-semibold text-ink tabular-nums truncate">
              {formatRupiah(cashBalance)}
            </p>
          </div>
          <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 min-w-0">
            <p className="text-[11px] text-ink-muted truncate">E-Wallet</p>
            <p className="text-xs font-semibold text-ink tabular-nums truncate">
              {formatRupiah(ewalletBalance)}
            </p>
          </div>
          <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2 min-w-0">
            <p className="text-[11px] text-ink-muted truncate">Tabungan</p>
            <p className="text-xs font-semibold text-ink tabular-nums truncate">
              {formatRupiah(savingsBalance)}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
