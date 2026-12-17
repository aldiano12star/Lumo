"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/auth";
import { getWibDateKey } from "@/lib/date-wib";
import { parseNaturalQuickCapture } from "@/lib/gemini";
import { prisma } from "@/lib/prisma";
import {
  quickCaptureCommitSchema,
  rawInputSchema,
  type QuickCaptureCommitPayload,
} from "@/lib/validations/quickCapture.schema";
import { adjustUserXpInTx } from "@/server/helpers/xp-tx";
import {
  applyWalletDeltaInTx,
  resolveWalletIdsInTx,
} from "@/server/helpers/wallet-tx";
import type { ActionResponse } from "@/types/actions";

const HABIT_COMPLETION_XP = 10;

export interface ParsedQuickCaptureResult {
  draft: QuickCaptureCommitPayload;
  subjects: Array<{ id: string; name: string }>;
  habits: Array<{
    id: string;
    title: string;
    habitType: "BOOLEAN" | "COUNTER";
    unitLabel: string | null;
  }>;
}

export async function parseQuickCaptureAction(input: {
  text: string;
}): Promise<ActionResponse<ParsedQuickCaptureResult>> {
  try {
    await requireOwnerSession();

    const parsed = rawInputSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: parsed.error.issues[0]?.message || "Input tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const [subjects, habits] = await Promise.all([
      prisma.subject.findMany({
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      }),
      prisma.habit.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: "asc" },
        select: {
          id: true,
          title: true,
          habitType: true,
          unitLabel: true,
        },
      }),
    ]);

    const now = new Date();
    const wibDateKey = getWibDateKey(now);
    const wibDayName = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
    }).format(now);

    const draft = await parseNaturalQuickCapture({
      rawText: parsed.data.text,
      wibDateIso: `${wibDateKey}T12:00:00+07:00`,
      wibDayName,
      subjects,
      habits,
    });

    return {
      success: true,
      message: "Draf berhasil dipilah Lumo. Silakan periksa sebelum disimpan.",
      data: { draft, subjects, habits },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memilah teks dengan AI.";
    return { success: false, message };
  }
}

export async function commitQuickCaptureAction(
  payload: QuickCaptureCommitPayload
): Promise<ActionResponse<{ savedCount: number; xpEarned: number }>> {
  try {
    await requireOwnerSession();

    const parsed = quickCaptureCommitSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        success: false,
        message: "Ada draf yang tidak valid. Periksa kembali isianmu.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { transactions, tasks, habitUpdates } = parsed.data;
    if (
      transactions.length === 0 &&
      tasks.length === 0 &&
      habitUpdates.length === 0
    ) {
      return {
        success: false,
        message: "Tidak ada item yang dipilih untuk disimpan.",
      };
    }

    const todayWibKey = getWibDateKey();

    const result = await prisma.$transaction(async (tx) => {
      let savedCount = 0;
      let xpEarned = 0;

      // 1. Transactions + Wallet balance updates
      for (const txn of transactions) {
        const { fromWalletId, toWalletId } = await resolveWalletIdsInTx(
          tx,
          txn.type,
          txn.fromWalletType,
          txn.toWalletType
        );

        await tx.financeTransaction.create({
          data: {
            type: txn.type,
            amount: txn.amount,
            category: txn.category,
            note: txn.note?.trim() || null,
            fromWalletId,
            toWalletId,
          },
        });

        await applyWalletDeltaInTx(
          tx,
          txn.type,
          txn.amount,
          fromWalletId,
          toWalletId,
          1
        );
        savedCount += 1;
      }

      // 2. Tasks
      for (const task of tasks) {
        const escalateH3 =
          task.taskType === "ULANGAN_UJIAN" || task.taskType === "TUGAS_KELOMPOK"
            ? true
            : task.escalateH3;

        await tx.task.create({
          data: {
            title: task.title,
            notes: task.notes?.trim() || null,
            taskType: task.taskType,
            dueDate: new Date(task.dueDate),
            subjectId: task.subjectId || null,
            escalateH3,
          },
        });
        savedCount += 1;
      }

      // 3. HabitLogs + XP
      for (const item of habitUpdates) {
        const habit = await tx.habit.findUnique({
          where: { id: item.habitId },
          select: { id: true, targetCount: true, isActive: true },
        });
        if (!habit || !habit.isActive) continue;

        const existingLog = await tx.habitLog.findUnique({
          where: {
            habitId_dateKey: { habitId: habit.id, dateKey: todayWibKey },
          },
        });

        const prevCount = existingLog?.currentCount ?? 0;
        const prevCompleted = existingLog?.isCompleted ?? false;
        const nextCount = item.markComplete
          ? Math.max(prevCount, habit.targetCount)
          : prevCount + (item.incrementBy ?? 1);
        const nextCompleted = nextCount >= habit.targetCount;

        let nextXpAwarded = existingLog?.xpAwarded ?? 0;
        if (!prevCompleted && nextCompleted) {
          xpEarned += HABIT_COMPLETION_XP;
          nextXpAwarded = HABIT_COMPLETION_XP;
        }

        await tx.habitLog.upsert({
          where: {
            habitId_dateKey: { habitId: habit.id, dateKey: todayWibKey },
          },
          update: {
            currentCount: nextCount,
            isCompleted: nextCompleted,
            xpAwarded: nextXpAwarded,
          },
          create: {
            habitId: habit.id,
            dateKey: todayWibKey,
            currentCount: nextCount,
            isCompleted: nextCompleted,
            xpAwarded: nextXpAwarded,
          },
        });
        savedCount += 1;
      }

      await adjustUserXpInTx(tx, xpEarned);

      return { savedCount, xpEarned };
    });

    revalidatePath("/");
    revalidatePath("/tugas");
    revalidatePath("/habit");
    revalidatePath("/keuangan");

    return {
      success: true,
      message:
        result.xpEarned > 0
          ? `${result.savedCount} item tersimpan! +${result.xpEarned} XP untuk Lumo.`
          : `${result.savedCount} item berhasil disimpan sekaligus.`,
      data: result,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan draf Quick Capture.";
    return { success: false, message };
  }
}
