"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/auth";
import { getWibDateKey } from "@/lib/date-wib";
import {
  mapGeminiErrorToMessage,
  parseNaturalQuickCapture,
} from "@/lib/gemini";
import { prisma } from "@/lib/prisma";
import {
  quickCaptureCommitSchema,
  quickCaptureUndoSchema,
  rawInputSchema,
  type QuickCaptureCommitPayload,
  type QuickCaptureUndoPayload,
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
  activeTasks: Array<{
    id: string;
    title: string;
    subject: string | null;
  }>;
  wallets: Array<{
    id: string;
    type: "CASH" | "EWALLET" | "SAVINGS";
    name: string;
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

    const now = new Date();
    const todayWibKey = getWibDateKey(now);

    const [subjects, rawHabits, rawActiveTasks, wallets] = await Promise.all([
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
          logs: {
            where: { dateKey: todayWibKey },
            select: { isCompleted: true },
            take: 1,
          },
        },
      }),
      prisma.task.findMany({
        where: { isCompleted: false },
        orderBy: { dueDate: "asc" },
        take: 30,
        select: {
          id: true,
          title: true,
          subject: { select: { name: true } },
        },
      }),
      prisma.wallet.findMany({
        orderBy: { type: "asc" },
        select: { id: true, type: true, name: true },
      }),
    ]);

    const pendingHabits = rawHabits
      .filter((h) => !h.logs[0]?.isCompleted)
      .map(({ id, title, habitType, unitLabel }) => ({
        id,
        title,
        habitType,
        unitLabel,
      }));

    const activeTasks = rawActiveTasks.map((t) => ({
      id: t.id,
      title: t.title,
      subject: t.subject?.name ?? null,
    }));

    const wibDayName = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "long",
    }).format(now);

    const rawDraft = await parseNaturalQuickCapture({
      rawText: parsed.data.text,
      wibDateIso: `${todayWibKey}T12:00:00+07:00`,
      wibDayName,
      subjects,
      activeTasks,
      habits: pendingHabits,
    });

    // Server-side re-validation of all referenced IDs
    const validSubjectIds = new Set(subjects.map((s) => s.id));
    const validHabitIds = new Set(pendingHabits.map((h) => h.id));
    const activeTaskMap = new Map(activeTasks.map((t) => [t.id, t]));
    const seenCompleteTaskIds = new Set<string>();
    const seenHabitIds = new Set<string>();

    const draft: QuickCaptureCommitPayload = {
      transactions: rawDraft.transactions,
      tasks: rawDraft.tasks.map((t) => ({
        ...t,
        subjectId:
          t.subjectId && validSubjectIds.has(t.subjectId) ? t.subjectId : null,
      })),
      completeTasks: rawDraft.completeTasks
        .filter((item) => {
          if (!activeTaskMap.has(item.taskId)) return false;
          if (seenCompleteTaskIds.has(item.taskId)) return false;
          seenCompleteTaskIds.add(item.taskId);
          return true;
        })
        .map((item) => ({
          taskId: item.taskId,
          title: activeTaskMap.get(item.taskId)?.title ?? null,
        })),
      habitUpdates: rawDraft.habitUpdates.filter((h) => {
        if (!validHabitIds.has(h.habitId)) return false;
        if (seenHabitIds.has(h.habitId)) return false;
        seenHabitIds.add(h.habitId);
        return true;
      }),
    };

    return {
      success: true,
      message: "Draf berhasil dipilah Lumo. Silakan periksa sebelum disimpan.",
      data: {
        draft,
        subjects,
        habits: pendingHabits,
        activeTasks,
        wallets,
      },
    };
  } catch (error) {
    return { success: false, message: mapGeminiErrorToMessage(error) };
  }
}

export async function commitQuickCaptureAction(
  payload: QuickCaptureCommitPayload
): Promise<
  ActionResponse<{
    savedCount: number;
    xpEarned: number;
    undo: QuickCaptureUndoPayload;
  }>
> {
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

    const { transactions, tasks, completeTasks, habitUpdates } = parsed.data;
    if (
      transactions.length === 0 &&
      tasks.length === 0 &&
      completeTasks.length === 0 &&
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
      const undo: QuickCaptureUndoPayload = {
        createdTransactionIds: [],
        createdTaskIds: [],
        completedTasks: [],
        habitLogs: [],
        totalXpEarned: 0,
      };

      // Validate referenced subject IDs inside transaction
      const requestedSubjectIds = tasks
        .map((t) => t.subjectId)
        .filter((id): id is string => Boolean(id));
      const validSubjectIds = new Set(
        requestedSubjectIds.length > 0
          ? (
              await tx.subject.findMany({
                where: { id: { in: requestedSubjectIds } },
                select: { id: true },
              })
            ).map((s) => s.id)
          : []
      );

      // 1. Create transactions + update wallet balances
      for (const txn of transactions) {
        const { fromWalletId, toWalletId } = await resolveWalletIdsInTx(
          tx,
          txn.type,
          txn.fromWalletType,
          txn.toWalletType
        );

        const createdTxn = await tx.financeTransaction.create({
          data: {
            type: txn.type,
            amount: txn.amount,
            category: txn.category,
            note: txn.note?.trim() || null,
            fromWalletId,
            toWalletId,
          },
          select: { id: true },
        });

        await applyWalletDeltaInTx(
          tx,
          txn.type,
          txn.amount,
          fromWalletId,
          toWalletId,
          1
        );

        undo.createdTransactionIds.push(createdTxn.id);
        savedCount += 1;
      }

      // 2. Create new tasks
      for (const task of tasks) {
        const escalateH3 =
          task.taskType === "ULANGAN_UJIAN" || task.taskType === "TUGAS_KELOMPOK"
            ? true
            : task.escalateH3;

        const createdTask = await tx.task.create({
          data: {
            title: task.title,
            notes: task.notes?.trim() || null,
            taskType: task.taskType,
            dueDate: new Date(task.dueDate),
            subjectId:
              task.subjectId && validSubjectIds.has(task.subjectId)
                ? task.subjectId
                : null,
            escalateH3,
          },
          select: { id: true },
        });

        undo.createdTaskIds.push(createdTask.id);
        savedCount += 1;
      }

      // 3. Mark active tasks as completed + award XP (exact academic rule)
      const uniqueCompleteIds = Array.from(
        new Set(completeTasks.map((item) => item.taskId))
      );
      for (const taskId of uniqueCompleteIds) {
        const existingTask = await tx.task.findUnique({
          where: { id: taskId },
          select: {
            id: true,
            taskType: true,
            isCompleted: true,
            completedAt: true,
          },
        });
        if (!existingTask || existingTask.isCompleted) continue;

        const rewardXp = existingTask.taskType === "ULANGAN_UJIAN" ? 25 : 15;
        await tx.task.update({
          where: { id: existingTask.id },
          data: {
            isCompleted: true,
            completedAt: new Date(),
            xpAwarded: rewardXp,
          },
        });

        xpEarned += rewardXp;
        undo.completedTasks.push({
          taskId: existingTask.id,
          prevCompletedAt: existingTask.completedAt
            ? existingTask.completedAt.toISOString()
            : null,
          xpAwarded: rewardXp,
        });
        savedCount += 1;
      }

      // 4. Update/complete today's habit logs + award XP
      const uniqueHabitUpdates = new Map(
        habitUpdates.map((item) => [item.habitId, item])
      );
      for (const item of uniqueHabitUpdates.values()) {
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
        const prevXpAwarded = existingLog?.xpAwarded ?? 0;

        if (prevCompleted && item.markComplete && !item.incrementBy) {
          continue;
        }

        const nextCount = item.markComplete
          ? Math.max(prevCount, habit.targetCount)
          : Math.min(habit.targetCount, prevCount + (item.incrementBy ?? 1));
        const nextCompleted = nextCount >= habit.targetCount;

        let nextXpAwarded = prevXpAwarded;
        if (!prevCompleted && nextCompleted) {
          xpEarned += HABIT_COMPLETION_XP;
          nextXpAwarded = HABIT_COMPLETION_XP;
        }

        const upsertedLog = await tx.habitLog.upsert({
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
          select: { id: true },
        });

        undo.habitLogs.push({
          habitLogId: upsertedLog.id,
          wasCreated: !existingLog,
          prevCount,
          prevCompleted,
          prevXpAwarded,
        });
        savedCount += 1;
      }

      if (savedCount === 0) {
        throw new Error(
          "Item yang dipilih sudah selesai atau tidak tersedia lagi."
        );
      }

      undo.totalXpEarned = xpEarned;
      await adjustUserXpInTx(tx, xpEarned);

      return { savedCount, xpEarned, undo };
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
          : `${result.savedCount} item berhasil disimpan.`,
      data: result,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menyimpan draf Quick Capture.";
    return { success: false, message };
  }
}

export async function undoQuickCaptureAction(
  payload: QuickCaptureUndoPayload
): Promise<ActionResponse<{ undoneCount: number }>> {
  try {
    await requireOwnerSession();

    const parsed = quickCaptureUndoSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        success: false,
        message: "Data pembatalan tidak valid.",
      };
    }

    const { createdTransactionIds, createdTaskIds, completedTasks, habitLogs } =
      parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      let undoneCount = 0;
      let xpToRollback = 0;

      // 1. Revert created transactions & wallet balances
      for (const txnId of createdTransactionIds) {
        const txn = await tx.financeTransaction.findUnique({
          where: { id: txnId },
          select: {
            id: true,
            type: true,
            amount: true,
            fromWalletId: true,
            toWalletId: true,
          },
        });
        if (!txn) continue;

        await applyWalletDeltaInTx(
          tx,
          txn.type,
          txn.amount,
          txn.fromWalletId,
          txn.toWalletId,
          -1
        );
        await tx.financeTransaction.delete({ where: { id: txn.id } });
        undoneCount += 1;
      }

      // 2. Delete newly created tasks
      if (createdTaskIds.length > 0) {
        const deleted = await tx.task.deleteMany({
          where: { id: { in: createdTaskIds } },
        });
        undoneCount += deleted.count;
      }

      // 3. Revert completed tasks to active state
      for (const item of completedTasks) {
        const task = await tx.task.findUnique({
          where: { id: item.taskId },
          select: { id: true, isCompleted: true, xpAwarded: true },
        });
        if (!task || !task.isCompleted) continue;

        xpToRollback += task.xpAwarded;
        await tx.task.update({
          where: { id: task.id },
          data: {
            isCompleted: false,
            completedAt: item.prevCompletedAt
              ? new Date(item.prevCompletedAt)
              : null,
            xpAwarded: 0,
          },
        });
        undoneCount += 1;
      }

      // 4. Revert habit logs
      for (const item of habitLogs) {
        const log = await tx.habitLog.findUnique({
          where: { id: item.habitLogId },
          select: { id: true, xpAwarded: true },
        });
        if (!log) continue;

        if (item.wasCreated) {
          xpToRollback += log.xpAwarded;
          await tx.habitLog.delete({ where: { id: log.id } });
        } else {
          xpToRollback += Math.max(0, log.xpAwarded - item.prevXpAwarded);
          await tx.habitLog.update({
            where: { id: log.id },
            data: {
              currentCount: item.prevCount,
              isCompleted: item.prevCompleted,
              xpAwarded: item.prevXpAwarded,
            },
          });
        }
        undoneCount += 1;
      }

      if (xpToRollback > 0) {
        await adjustUserXpInTx(tx, -xpToRollback);
      }

      return { undoneCount };
    });

    revalidatePath("/");
    revalidatePath("/tugas");
    revalidatePath("/habit");
    revalidatePath("/keuangan");

    return {
      success: true,
      message:
        result.undoneCount > 0
          ? `${result.undoneCount} perubahan berhasil dibatalkan.`
          : "Tidak ada perubahan tersisa untuk dibatalkan.",
      data: result,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal membatalkan perubahan.";
    return { success: false, message };
  }
}
