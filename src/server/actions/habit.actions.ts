"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/auth";
import { getWibDateKey } from "@/lib/date-wib";
import { prisma } from "@/lib/prisma";
import {
  completeFocusSchema,
  stepHabitSchema,
  upsertHabitSchema,
  type CompleteFocusInput,
  type StepHabitInput,
  type UpsertHabitInput,
} from "@/lib/validations/habit.schema";
import { adjustUserXpInTx } from "@/server/helpers/xp-tx";
import type { ActionResponse } from "@/types/actions";

const HABIT_COMPLETION_XP = 10;
const FOCUS_COMPLETION_XP = 20;

export async function createHabitAction(
  input: UpsertHabitInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertHabitSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali data habit.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { title, description, habitType, targetCount, unitLabel, timeOfDay } =
      parsed.data;

    const created = await prisma.habit.create({
      data: {
        title,
        description: description?.trim() || null,
        habitType,
        targetCount: habitType === "BOOLEAN" ? 1 : targetCount,
        unitLabel: habitType === "BOOLEAN" ? null : unitLabel?.trim() || null,
        timeOfDay,
      },
      select: { id: true },
    });

    revalidatePath("/");
    revalidatePath("/habit");

    return {
      success: true,
      message: "Habit baru berhasil ditambahkan.",
      data: { id: created.id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal membuat habit.";
    return { success: false, message };
  }
}

export async function updateHabitAction(
  input: UpsertHabitInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertHabitSchema.safeParse(input);
    if (!parsed.success || !parsed.data.id) {
      return {
        success: false,
        message: "Data pembaruan habit tidak valid.",
        fieldErrors: parsed.success ? undefined : parsed.error.flatten().fieldErrors,
      };
    }

    const {
      id,
      title,
      description,
      habitType,
      targetCount,
      unitLabel,
      timeOfDay,
    } = parsed.data;

    await prisma.habit.update({
      where: { id },
      data: {
        title,
        description: description?.trim() || null,
        habitType,
        targetCount: habitType === "BOOLEAN" ? 1 : targetCount,
        unitLabel: habitType === "BOOLEAN" ? null : unitLabel?.trim() || null,
        timeOfDay,
      },
    });

    revalidatePath("/");
    revalidatePath("/habit");

    return {
      success: true,
      message: "Habit diperbarui.",
      data: { id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui habit.";
    return { success: false, message };
  }
}

export async function deleteHabitAction(id: string): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    await prisma.habit.update({
      where: { id },
      data: { isActive: false },
    });

    revalidatePath("/");
    revalidatePath("/habit");

    return {
      success: true,
      message: "Habit dinonaktifkan (riwayat konsistensi tetap aman).",
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus habit.";
    return { success: false, message };
  }
}

export async function stepHabitLogAction(
  input: StepHabitInput
): Promise<ActionResponse<{ isCompleted: boolean; currentCount: number }>> {
  try {
    await requireOwnerSession();

    const parsed = stepHabitSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Data habit tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { habitId, dateKey, action } = parsed.data;

    const result = await prisma.$transaction(async (tx) => {
      const habit = await tx.habit.findUnique({
        where: { id: habitId },
        select: { id: true, targetCount: true, isActive: true },
      });

      if (!habit || !habit.isActive) {
        throw new Error("Habit tidak ditemukan atau tidak aktif.");
      }

      const existingLog = await tx.habitLog.findUnique({
        where: {
          habitId_dateKey: { habitId, dateKey },
        },
      });

      const prevCount = existingLog?.currentCount ?? 0;
      const prevCompleted = existingLog?.isCompleted ?? false;
      const prevXpAwarded = existingLog?.xpAwarded ?? 0;

      let nextCount = prevCount;
      if (action === "TOGGLE") {
        nextCount = prevCompleted ? 0 : habit.targetCount;
      } else if (action === "INCREMENT") {
        nextCount = prevCount + 1;
      } else if (action === "DECREMENT") {
        nextCount = Math.max(0, prevCount - 1);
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
        where: {
          habitId_dateKey: { habitId, dateKey },
        },
        update: {
          currentCount: nextCount,
          isCompleted: nextCompleted,
          xpAwarded: nextXpAwarded,
        },
        create: {
          habitId,
          dateKey,
          currentCount: nextCount,
          isCompleted: nextCompleted,
          xpAwarded: nextXpAwarded,
        },
      });

      await adjustUserXpInTx(tx, xpDelta);

      return { isCompleted: nextCompleted, currentCount: nextCount };
    });

    revalidatePath("/");
    revalidatePath("/habit");

    return {
      success: true,
      message: result.isCompleted
        ? "Habit tercatat selesai!"
        : "Progres habit diperbarui.",
      data: result,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui habit.";
    return { success: false, message };
  }
}

export async function completeFocusSessionAction(
  input: CompleteFocusInput
): Promise<ActionResponse<{ xpEarned: number; habitAutoCompleted: boolean }>> {
  try {
    await requireOwnerSession();

    const parsed = completeFocusSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Data sesi fokus tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { durationMinutes, completedMinutes, taskId, habitId, startedAt } =
      parsed.data;
    const todayWibKey = getWibDateKey();

    const result = await prisma.$transaction(async (tx) => {
      await tx.focusSession.create({
        data: {
          durationMinutes,
          completedMinutes,
          status: "COMPLETED",
          xpAwarded: FOCUS_COMPLETION_XP,
          taskId: taskId || null,
          habitId: habitId || null,
          startedAt: new Date(startedAt),
          endedAt: new Date(),
        },
      });

      let totalXpGain = FOCUS_COMPLETION_XP;
      let habitAutoCompleted = false;

      if (habitId) {
        const habit = await tx.habit.findUnique({
          where: { id: habitId },
          select: { id: true, targetCount: true, isActive: true },
        });

        if (habit && habit.isActive) {
          const existingLog = await tx.habitLog.findUnique({
            where: {
              habitId_dateKey: { habitId, dateKey: todayWibKey },
            },
          });

          if (!existingLog?.isCompleted) {
            await tx.habitLog.upsert({
              where: {
                habitId_dateKey: { habitId, dateKey: todayWibKey },
              },
              update: {
                currentCount: habit.targetCount,
                isCompleted: true,
                xpAwarded: HABIT_COMPLETION_XP,
              },
              create: {
                habitId,
                dateKey: todayWibKey,
                currentCount: habit.targetCount,
                isCompleted: true,
                xpAwarded: HABIT_COMPLETION_XP,
              },
            });
            totalXpGain += HABIT_COMPLETION_XP;
            habitAutoCompleted = true;
          }
        }
      }

      await adjustUserXpInTx(tx, totalXpGain);

      return { xpEarned: totalXpGain, habitAutoCompleted };
    });

    revalidatePath("/");
    revalidatePath("/habit");
    revalidatePath("/tugas");

    return {
      success: true,
      message: result.habitAutoCompleted
        ? `Fokus tuntas! +${result.xpEarned} XP & habit tertaut otomatis selesai.`
        : `Fokus tuntas! +${result.xpEarned} XP untuk Lumo.`,
      data: result,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan sesi fokus.";
    return { success: false, message };
  }
}
