import crypto from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { formatRupiah, getWibDateKey, getWibMonthRange } from "@/lib/date-wib";
import { generateDailyQuest } from "@/lib/daily-quest";
import { calculateMonthlyFinanceMetrics } from "@/lib/finance-metrics";
import { prisma } from "@/lib/prisma";
import {
  answerTelegramCallbackQuery,
  sendTelegramMessage,
  type TelegramInlineKeyboardMarkup,
} from "@/lib/telegram";
import {
  parseTelegramCommand,
  TELEGRAM_BOT_HELP_TEXT,
} from "@/lib/telegram-commands";
import {
  applyWalletDeltaInTx,
  resolveWalletIdsInTx,
} from "@/server/helpers/wallet-tx";
import { adjustUserXpInTx } from "@/server/helpers/xp-tx";

export const dynamic = "force-dynamic";

const HABIT_COMPLETION_XP = 10;

const telegramUpdateSchema = z.object({
  update_id: z.number().optional(),
  message: z
    .object({
      message_id: z.number().optional(),
      chat: z.object({
        id: z.union([z.number(), z.string()]),
      }),
      text: z.string().optional(),
    })
    .optional(),
  callback_query: z
    .object({
      id: z.string(),
      data: z.string().optional(),
      message: z
        .object({
          chat: z.object({
            id: z.union([z.number(), z.string()]),
          }),
        })
        .optional(),
    })
    .optional(),
});

function verifySecretToken(received: string | null, expected: string): boolean {
  if (!received || !expected) return false;
  const a = Buffer.from(received, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

const WALLET_LABEL: Record<"CASH" | "EWALLET" | "SAVINGS", string> = {
  CASH: "Tunai",
  EWALLET: "E-Wallet",
  SAVINGS: "Tabungan",
};

async function buildStatusReply(dateKey: string): Promise<{
  text: string;
  replyMarkup: TelegramInlineKeyboardMarkup;
}> {
  const now = new Date();
  const { start: monthStart, end: monthEnd } = getWibMonthRange(now);

  const [profile, habits, activeTasks, wallets, monthlyTxns, questLog] =
    await Promise.all([
      prisma.userProfile.findUnique({
        where: { id: "fauzan-primary" },
        select: { expenseLimitPct: true, savingsTargetPct: true },
      }),
      prisma.habit.findMany({
        where: { isActive: true },
        orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
        include: {
          logs: { where: { dateKey }, take: 1 },
        },
      }),
      prisma.task.findMany({
        where: { isCompleted: false },
        orderBy: [{ isPinned: "desc" }, { dueDate: "asc" }],
        take: 10,
        select: { id: true, title: true, dueDate: true, isPinned: true },
      }),
      prisma.wallet.findMany(),
      prisma.financeTransaction.findMany({
        where: { occurredAt: { gte: monthStart, lt: monthEnd } },
        select: {
          type: true,
          amount: true,
          category: true,
          fromWalletId: true,
          toWalletId: true,
          occurredAt: true,
        },
      }),
      prisma.dailyQuestLog.findUnique({
        where: { userId_dateKey: { userId: "fauzan-primary", dateKey } },
        select: { status: true, bonusXp: true },
      }),
    ]);

  // Habits summary
  const habitLines =
    habits.length === 0
      ? ["- Belum ada habit aktif."]
      : habits.map((h) => {
          const log = h.logs[0];
          const count = log?.currentCount ?? 0;
          const done = Boolean(log?.isCompleted) || count >= h.targetCount;
          if (h.habitType === "COUNTER" || h.targetCount > 1) {
            return `${done ? "✅" : "⬜"} ${h.title} (${count}/${h.targetCount})`;
          }
          return `${done ? "✅" : "⬜"} ${h.title}`;
        });

  const salatHabit = habits.find((h) =>
    /salat|sholat/i.test(h.title)
  );
  const salatDone = salatHabit
    ? (salatHabit.logs[0]?.currentCount ?? 0) >= salatHabit.targetCount ||
      Boolean(salatHabit.logs[0]?.isCompleted)
    : true;

  // Tasks summary
  const taskLines =
    activeTasks.length === 0
      ? ["- Tidak ada tugas aktif. Aman!"]
      : activeTasks.slice(0, 3).map((t) => {
          const isOverdue = t.dueDate.getTime() < now.getTime();
          return `• ${t.title}${isOverdue ? " (terlambat)" : ""}`;
        });

  // Daily quest summary
  const quest = generateDailyQuest({
    dateKey,
    habits: habits.map((h) => ({
      id: h.id,
      title: h.title,
      allowQuestModifier: h.allowQuestModifier,
      isActive: h.isActive,
    })),
    activeTasks,
  });
  const questStatusLabel =
    questLog?.status === "COMPLETED"
      ? `Selesai (+${questLog.bonusXp} XP)`
      : questLog?.status === "DISMISSED"
      ? "Dilewati"
      : quest.questType === "NORMAL"
      ? "Hari Normal"
      : `${quest.title} (+${quest.bonusXp} XP)`;

  // Today's expense + monthly limit %
  const todayExpense = monthlyTxns
    .filter((t) => t.type === "EXPENSE" && getWibDateKey(t.occurredAt) === dateKey)
    .reduce((sum, t) => sum + t.amount, 0);

  const financeMetrics = calculateMonthlyFinanceMetrics({
    wallets,
    monthlyTxns,
    weeklyExpenseTxns: [],
    expenseLimitPct: profile?.expenseLimitPct ?? 80,
    savingsTargetPct: profile?.savingsTargetPct ?? 20,
  });

  const financeLine =
    financeMetrics.totalIncomeMonth > 0
      ? `Jajan hari ini: ${formatRupiah(todayExpense)} • Bulan ini ${financeMetrics.expenseUsedPctOfBasis}% / ${financeMetrics.expenseLimitPct}%`
      : `Jajan hari ini: ${formatRupiah(todayExpense)}`;

  const text = [
    "Habit Hari Ini:",
    ...habitLines,
    "",
    `Tugas Aktif (${activeTasks.length}):`,
    ...taskLines,
    "",
    `Event: ${questStatusLabel}`,
    financeLine,
  ].join("\n");

  const buttonsRow: TelegramInlineKeyboardMarkup["inline_keyboard"][number] = [];
  if (salatHabit && !salatDone) {
    buttonsRow.push({ text: "+1 Salat", callback_data: "salat:inc" });
  }
  buttonsRow.push({ text: "🔄 Segarkan Status", callback_data: "status:refresh" });

  return {
    text,
    replyMarkup: { inline_keyboard: [buttonsRow] },
  };
}

async function stepHabitInDb(params: {
  habitId: string;
  dateKey: string;
  mode: "DELTA" | "COMPLETE_OR_INCREMENT";
  delta?: number;
}) {
  return prisma.$transaction(async (tx) => {
    const habit = await tx.habit.findUnique({
      where: { id: params.habitId },
      select: {
        id: true,
        title: true,
        habitType: true,
        targetCount: true,
        unitLabel: true,
        isActive: true,
      },
    });
    if (!habit || !habit.isActive) {
      throw new Error("Habit tidak ditemukan.");
    }

    const existing = await tx.habitLog.findUnique({
      where: { habitId_dateKey: { habitId: habit.id, dateKey: params.dateKey } },
    });

    const prevCount = existing?.currentCount ?? 0;
    const prevCompleted = existing?.isCompleted ?? false;
    const prevXpAwarded = existing?.xpAwarded ?? 0;

    let nextCount = prevCount;
    if (params.mode === "DELTA") {
      nextCount = Math.max(
        0,
        Math.min(habit.targetCount, prevCount + (params.delta ?? 1))
      );
    } else if (habit.habitType === "COUNTER" || habit.targetCount > 1) {
      nextCount = Math.min(habit.targetCount, prevCount + 1);
    } else {
      nextCount = habit.targetCount;
    }

    const nextCompleted = nextCount >= habit.targetCount;
    let xpDelta = 0;
    let nextXpAwarded = prevXpAwarded;

    if (!prevCompleted && nextCompleted) {
      xpDelta = HABIT_COMPLETION_XP;
      nextXpAwarded = HABIT_COMPLETION_XP;
    } else if (prevCompleted && !nextCompleted) {
      xpDelta = -prevXpAwarded;
      nextXpAwarded = 0;
    }

    await tx.habitLog.upsert({
      where: { habitId_dateKey: { habitId: habit.id, dateKey: params.dateKey } },
      update: {
        currentCount: nextCount,
        isCompleted: nextCompleted,
        xpAwarded: nextXpAwarded,
      },
      create: {
        habitId: habit.id,
        dateKey: params.dateKey,
        currentCount: nextCount,
        isCompleted: nextCompleted,
        xpAwarded: nextXpAwarded,
      },
    });

    await adjustUserXpInTx(tx, xpDelta);

    return {
      title: habit.title,
      unitLabel: habit.unitLabel,
      targetCount: habit.targetCount,
      habitType: habit.habitType,
      nextCount,
      nextCompleted,
      xpDelta,
    };
  });
}

async function handleSalatUpdate(dateKey: string, delta: number): Promise<string> {
  const salatHabit = await prisma.habit.findFirst({
    where: {
      isActive: true,
      OR: [
        { title: { contains: "salat", mode: "insensitive" } },
        { title: { contains: "sholat", mode: "insensitive" } },
      ],
    },
    select: { id: true, title: true },
  });

  if (!salatHabit) {
    return "Habit Salat belum ditemukan di daftar aktifmu.";
  }

  const res = await stepHabitInDb({
    habitId: salatHabit.id,
    dateKey,
    mode: "DELTA",
    delta,
  });

  revalidatePath("/");
  revalidatePath("/habit");
  revalidatePath("/rapor");

  const unit = res.unitLabel ? ` ${res.unitLabel}` : "";
  if (res.nextCompleted) {
    return `MasyaAllah! ${res.title}: ${res.nextCount}/${res.targetCount}${unit} selesai penuh hari ini${
      res.xpDelta > 0 ? ` (+${res.xpDelta} XP)` : ""
    }.`;
  }
  return `${res.title}: ${res.nextCount}/${res.targetCount}${unit}${
    res.xpDelta < 0 ? ` (${res.xpDelta} XP)` : ""
  }.`;
}

export async function POST(req: Request) {
  const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET?.trim() ?? "";
  if (!expectedSecret) {
    return NextResponse.json(
      { ok: false, message: "TELEGRAM_WEBHOOK_SECRET belum dikonfigurasi." },
      { status: 503 }
    );
  }

  const receivedSecret = req.headers.get("x-telegram-bot-api-secret-token");
  if (!verifySecretToken(receivedSecret, expectedSecret)) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  const rawBody = await req.json().catch(() => null);
  const parsedUpdate = telegramUpdateSchema.safeParse(rawBody);
  if (!parsedUpdate.success) {
    return NextResponse.json({ ok: true });
  }

  const profile = await prisma.userProfile.findUnique({
    where: { id: "fauzan-primary" },
    select: { telegramChatId: true },
  });
  const ownerChatId = profile?.telegramChatId?.trim() ?? "";
  if (!ownerChatId) {
    return NextResponse.json({ ok: true });
  }

  const dateKey = getWibDateKey(new Date());
  const update = parsedUpdate.data;

  // 1. Handle Inline Keyboard Callbacks
  if (update.callback_query) {
    const cq = update.callback_query;
    const incomingChatId = cq.message?.chat.id
      ? String(cq.message.chat.id).trim()
      : "";
    if (incomingChatId !== ownerChatId) {
      return NextResponse.json({ ok: true });
    }

    if (cq.data === "salat:inc") {
      try {
        const replyText = await handleSalatUpdate(dateKey, 1);
        await answerTelegramCallbackQuery({
          callbackQueryId: cq.id,
          text: "+1 Salat tercatat!",
        });
        await sendTelegramMessage({ chatId: ownerChatId, text: replyText });
      } catch {
        await answerTelegramCallbackQuery({
          callbackQueryId: cq.id,
          text: "Gagal memperbarui Salat.",
        });
      }
      return NextResponse.json({ ok: true });
    }

    if (cq.data === "status:refresh") {
      try {
        const status = await buildStatusReply(dateKey);
        await answerTelegramCallbackQuery({
          callbackQueryId: cq.id,
          text: "Status diperbarui!",
        });
        await sendTelegramMessage({
          chatId: ownerChatId,
          title: "Ringkasan Lumo Hari Ini",
          text: status.text,
          replyMarkup: status.replyMarkup,
        });
      } catch {
        await answerTelegramCallbackQuery({
          callbackQueryId: cq.id,
          text: "Gagal memuat status.",
        });
      }
      return NextResponse.json({ ok: true });
    }

    await answerTelegramCallbackQuery({ callbackQueryId: cq.id });
    return NextResponse.json({ ok: true });
  }

  // 2. Handle Text Messages
  const incomingChatId = update.message?.chat.id
    ? String(update.message.chat.id).trim()
    : "";
  if (!incomingChatId || incomingChatId !== ownerChatId) {
    return NextResponse.json({ ok: true });
  }

  const text = update.message?.text?.trim();
  if (!text) {
    return NextResponse.json({ ok: true });
  }

  const command = parseTelegramCommand(text, new Date());

  try {
    switch (command.type) {
      case "help": {
        await sendTelegramMessage({
          chatId: ownerChatId,
          title: "Panduan Lumo Bot",
          text: TELEGRAM_BOT_HELP_TEXT,
        });
        break;
      }

      case "status": {
        const status = await buildStatusReply(dateKey);
        await sendTelegramMessage({
          chatId: ownerChatId,
          title: "Ringkasan Lumo Hari Ini",
          text: status.text,
          replyMarkup: status.replyMarkup,
        });
        break;
      }

      case "salat": {
        const reply = await handleSalatUpdate(dateKey, command.delta);
        await sendTelegramMessage({ chatId: ownerChatId, text: reply });
        break;
      }

      case "habit": {
        const activeHabits = await prisma.habit.findMany({
          where: { isActive: true },
          orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
          select: { id: true, title: true },
        });
        const q = command.keyword.toLowerCase();
        const matches = activeHabits.filter((h) =>
          h.title.toLowerCase().includes(q)
        );

        if (matches.length === 0) {
          const suggestions =
            activeHabits.length > 0
              ? activeHabits.map((h) => `• ${h.title}`).join("\n")
              : "Belum ada habit aktif.";
          await sendTelegramMessage({
            chatId: ownerChatId,
            text: `Habit "${command.keyword}" belum ketemu.\n\nHabit aktifmu:\n${suggestions}`,
          });
          break;
        }

        if (matches.length > 1) {
          await sendTelegramMessage({
            chatId: ownerChatId,
            text: `Ada ${matches.length} habit yang mirip, tulis lebih spesifik ya:\n${matches
              .map((h) => `• ${h.title}`)
              .join("\n")}`,
          });
          break;
        }

        const res = await stepHabitInDb({
          habitId: matches[0].id,
          dateKey,
          mode: "COMPLETE_OR_INCREMENT",
        });

        revalidatePath("/");
        revalidatePath("/habit");
        revalidatePath("/rapor");

        const unit = res.unitLabel ? ` ${res.unitLabel}` : "";
        const line =
          res.habitType === "COUNTER" || res.targetCount > 1
            ? `${res.title}: ${res.nextCount}/${res.targetCount}${unit}${
                res.nextCompleted ? " (selesai!)" : ""
              }${res.xpDelta > 0 ? ` +${res.xpDelta} XP` : ""}`
            : `${res.title} ditandai selesai!${
                res.xpDelta > 0 ? ` +${res.xpDelta} XP` : ""
              }`;

        await sendTelegramMessage({ chatId: ownerChatId, text: line });
        break;
      }

      case "expense":
      case "income": {
        const isExpense = command.type === "expense";
        const txnType = isExpense ? "EXPENSE" : "INCOME";

        await prisma.$transaction(async (tx) => {
          const { fromWalletId, toWalletId } = await resolveWalletIdsInTx(
            tx,
            txnType,
            isExpense ? command.walletType : null,
            isExpense ? null : command.walletType
          );

          await tx.financeTransaction.create({
            data: {
              type: txnType,
              amount: command.amount,
              category: command.category,
              note: command.note,
              fromWalletId,
              toWalletId,
            },
          });

          await applyWalletDeltaInTx(
            tx,
            txnType,
            command.amount,
            fromWalletId,
            toWalletId,
            1
          );
        });

        revalidatePath("/");
        revalidatePath("/keuangan");

        const { start: monthStart, end: monthEnd } = getWibMonthRange(new Date());
        const [prof, wallets, monthlyTxns] = await Promise.all([
          prisma.userProfile.findUnique({
            where: { id: "fauzan-primary" },
            select: { expenseLimitPct: true, savingsTargetPct: true },
          }),
          prisma.wallet.findMany(),
          prisma.financeTransaction.findMany({
            where: { occurredAt: { gte: monthStart, lt: monthEnd } },
            select: {
              type: true,
              amount: true,
              category: true,
              fromWalletId: true,
              toWalletId: true,
              occurredAt: true,
            },
          }),
        ]);
        const fm = calculateMonthlyFinanceMetrics({
          wallets,
          monthlyTxns,
          weeklyExpenseTxns: [],
          expenseLimitPct: prof?.expenseLimitPct ?? 80,
          savingsTargetPct: prof?.savingsTargetPct ?? 20,
        });

        const budgetNote =
          fm.totalIncomeMonth > 0
            ? `\nSisa batas jajan: ${formatRupiah(fm.remainingSafeRupiah)} (${fm.expenseUsedPctOfBasis}%/${fm.expenseLimitPct}%)`
            : "";

        await sendTelegramMessage({
          chatId: ownerChatId,
          text: `${isExpense ? "Pengeluaran" : "Pemasukan"} tercatat: ${formatRupiah(
            command.amount
          )}\n• ${command.note} (${WALLET_LABEL[command.walletType]})${budgetNote}`,
        });
        break;
      }

      case "add_task": {
        await prisma.task.create({
          data: {
            title: command.title,
            taskType: "PR_BIASA",
            dueDate: command.dueDate,
            escalateH3: false,
          },
        });
        revalidatePath("/");
        revalidatePath("/tugas");
        await sendTelegramMessage({
          chatId: ownerChatId,
          text: `Tugas ditambahkan: ${command.title}\nTenggat: ${command.dueLabel}`,
        });
        break;
      }

      case "complete_task": {
        const activeTasks = await prisma.task.findMany({
          where: { isCompleted: false },
          orderBy: [{ isPinned: "desc" }, { dueDate: "asc" }],
          select: { id: true, title: true, taskType: true },
        });
        const q = command.keyword.toLowerCase();
        const matches = activeTasks.filter((t) =>
          t.title.toLowerCase().includes(q)
        );

        if (matches.length === 0) {
          await sendTelegramMessage({
            chatId: ownerChatId,
            text: `Tugas aktif dengan kata "${command.keyword}" tidak ditemukan. Cek daftar di /status ya.`,
          });
          break;
        }

        if (matches.length > 1) {
          await sendTelegramMessage({
            chatId: ownerChatId,
            text: `Ada ${matches.length} tugas mirip, ketik lebih spesifik ya:\n${matches
              .slice(0, 5)
              .map((t) => `• ${t.title}`)
              .join("\n")}`,
          });
          break;
        }

        const picked = matches[0];
        const rewardXp = picked.taskType === "ULANGAN_UJIAN" ? 25 : 15;
        await prisma.$transaction(async (tx) => {
          await tx.task.update({
            where: { id: picked.id },
            data: {
              isCompleted: true,
              completedAt: new Date(),
              xpAwarded: rewardXp,
            },
          });
          await adjustUserXpInTx(tx, rewardXp);
        });

        revalidatePath("/");
        revalidatePath("/tugas");
        await sendTelegramMessage({
          chatId: ownerChatId,
          text: `Mantap! "${picked.title}" selesai (+${rewardXp} XP).`,
        });
        break;
      }

      case "error": {
        await sendTelegramMessage({
          chatId: ownerChatId,
          text: command.message,
        });
        break;
      }

      case "unknown": {
        await sendTelegramMessage({
          chatId: ownerChatId,
          text: "Perintah belum dikenali. Ketik /bantuan untuk melihat daftar perintah cepat.",
        });
        break;
      }
    }
  } catch (err) {
    console.error("[telegram-webhook] handler error", {
      command: command.type,
      name: err instanceof Error ? err.name : "UnknownError",
    });
    await sendTelegramMessage({
      chatId: ownerChatId,
      text: "Maaf, ada kendala sebentar saat memproses perintahmu. Coba ulangi beberapa detik lagi ya.",
    });
  }

  return NextResponse.json({ ok: true });
}
