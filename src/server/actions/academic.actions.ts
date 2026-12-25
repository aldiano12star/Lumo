"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/auth";
import { computeTomorrowDueDate } from "@/lib/companion-helpers";
import { prisma } from "@/lib/prisma";
import {
  upsertGradeSchema,
  upsertScheduleSchema,
  upsertSubjectSchema,
  upsertTaskSchema,
  type UpsertGradeInput,
  type UpsertScheduleInput,
  type UpsertSubjectInput,
  type UpsertTaskInput,
} from "@/lib/validations/task.schema";
import { adjustUserXpInTx } from "@/server/helpers/xp-tx";
import type { ActionResponse } from "@/types/actions";

export async function upsertTaskAction(
  input: UpsertTaskInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertTaskSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali detail tugas.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { id, title, notes, taskType, dueDate, subjectId, isPinned, escalateH3 } =
      parsed.data;

    const enforcedEscalateH3 =
      taskType === "ULANGAN_UJIAN" || taskType === "TUGAS_KELOMPOK"
        ? true
        : escalateH3;

    const data = {
      title,
      notes: notes?.trim() || null,
      taskType,
      dueDate,
      subjectId: subjectId || null,
      isPinned,
      escalateH3: enforcedEscalateH3,
    };

    const record = id
      ? await prisma.task.update({
          where: { id },
          data,
          select: { id: true },
        })
      : await prisma.task.create({
          data,
          select: { id: true },
        });

    revalidatePath("/");
    revalidatePath("/tugas");

    return {
      success: true,
      message: id ? "Tugas berhasil diperbarui." : "Tugas baru ditambahkan.",
      data: { id: record.id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan tugas.";
    return { success: false, message };
  }
}

export async function toggleTaskCompleteAction(
  taskId: string
): Promise<ActionResponse<{ isCompleted: boolean; xpDelta: number }>> {
  try {
    await requireOwnerSession();

    if (!taskId) {
      return { success: false, message: "ID tugas tidak valid." };
    }

    const result = await prisma.$transaction(async (tx) => {
      const task = await tx.task.findUnique({
        where: { id: taskId },
        select: {
          id: true,
          taskType: true,
          isCompleted: true,
          xpAwarded: true,
        },
      });

      if (!task) {
        throw new Error("Tugas tidak ditemukan.");
      }

      if (!task.isCompleted) {
        const rewardXp = task.taskType === "ULANGAN_UJIAN" ? 25 : 15;
        await tx.task.update({
          where: { id: task.id },
          data: {
            isCompleted: true,
            completedAt: new Date(),
            xpAwarded: rewardXp,
          },
        });
        await adjustUserXpInTx(tx, rewardXp);
        return { isCompleted: true, xpDelta: rewardXp };
      }

      const rollbackXp = task.xpAwarded;
      await tx.task.update({
        where: { id: task.id },
        data: {
          isCompleted: false,
          completedAt: null,
          xpAwarded: 0,
        },
      });
      await adjustUserXpInTx(tx, -rollbackXp);
      return { isCompleted: false, xpDelta: -rollbackXp };
    });

    revalidatePath("/");
    revalidatePath("/tugas");

    return {
      success: true,
      message: result.isCompleted
        ? `Beres! +${result.xpDelta} XP untuk Lumo.`
        : "Tugas dikembalikan ke daftar aktif.",
      data: result,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengubah status tugas.";
    return { success: false, message };
  }
}

export async function toggleTaskPinAction(
  taskId: string
): Promise<ActionResponse<{ isPinned: boolean }>> {
  try {
    await requireOwnerSession();

    const task = await prisma.task.findUnique({
      where: { id: taskId },
      select: { id: true, isPinned: true },
    });
    if (!task) {
      return { success: false, message: "Tugas tidak ditemukan." };
    }

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: { isPinned: !task.isPinned },
      select: { isPinned: true },
    });

    revalidatePath("/");
    revalidatePath("/tugas");

    return {
      success: true,
      message: updated.isPinned ? "Tugas disematkan." : "Sematkan dilepas.",
      data: updated,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyematkan tugas.";
    return { success: false, message };
  }
}

export async function deleteTaskAction(taskId: string): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    await prisma.$transaction(async (tx) => {
      const task = await tx.task.findUnique({
        where: { id: taskId },
        select: { id: true, isCompleted: true, xpAwarded: true },
      });

      if (!task) {
        throw new Error("Tugas tidak ditemukan.");
      }

      if (task.isCompleted && task.xpAwarded > 0) {
        await adjustUserXpInTx(tx, -task.xpAwarded);
      }

      await tx.task.delete({ where: { id: taskId } });
    });

    revalidatePath("/");
    revalidatePath("/tugas");

    return { success: true, message: "Tugas dihapus." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus tugas.";
    return { success: false, message };
  }
}

const taskIdSchema = z.string().cuid();
const restoreDueDateSchema = z.object({
  taskId: z.string().cuid(),
  previousDueDate: z.string().datetime().nullable(),
});

export async function rescheduleTaskTomorrowAction(
  taskId: string
): Promise<
  ActionResponse<{
    newDueDate: string;
    previousDueDate: string;
    label: string;
  }>
> {
  try {
    await requireOwnerSession();

    const parsedId = taskIdSchema.safeParse(taskId);
    if (!parsedId.success) {
      return { success: false, message: "ID tugas tidak valid." };
    }

    const existing = await prisma.task.findUnique({
      where: { id: parsedId.data },
      select: { id: true, dueDate: true, isCompleted: true },
    });

    if (!existing) {
      return { success: false, message: "Tugas tidak ditemukan." };
    }
    if (existing.isCompleted) {
      return {
        success: false,
        message: "Tugas yang sudah selesai tidak perlu digeser.",
      };
    }

    const newDue = computeTomorrowDueDate(existing.dueDate, new Date());
    await prisma.task.update({
      where: { id: existing.id },
      data: { dueDate: newDue },
    });

    const label = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      weekday: "short",
      day: "numeric",
      month: "short",
    }).format(newDue);

    revalidatePath("/");
    revalidatePath("/tugas");

    return {
      success: true,
      message: `Digeser ke ${label}.`,
      data: {
        newDueDate: newDue.toISOString(),
        previousDueDate: existing.dueDate.toISOString(),
        label,
      },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menggeser tugas.";
    return { success: false, message };
  }
}

export async function restoreTaskDueDateAction(
  taskId: string,
  previousDueDate: string | null
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    const parsed = restoreDueDateSchema.safeParse({ taskId, previousDueDate });
    if (!parsed.success || !parsed.data.previousDueDate) {
      return { success: false, message: "Data pembatalan tidak valid." };
    }

    const existing = await prisma.task.findUnique({
      where: { id: parsed.data.taskId },
      select: { id: true },
    });
    if (!existing) {
      return { success: false, message: "Tugas tidak ditemukan." };
    }

    await prisma.task.update({
      where: { id: existing.id },
      data: { dueDate: new Date(parsed.data.previousDueDate) },
    });

    revalidatePath("/");
    revalidatePath("/tugas");

    return { success: true, message: "Tenggat tugas dikembalikan." };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengembalikan tenggat tugas.";
    return { success: false, message };
  }
}

export async function upsertSubjectAction(
  input: UpsertSubjectInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertSubjectSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali data mata pelajaran.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { id, name, colorTag, targetGrade } = parsed.data;
    const data = {
      name,
      colorTag,
      targetGrade: targetGrade ?? null,
    };

    const record = id
      ? await prisma.subject.update({
          where: { id },
          data,
          select: { id: true },
        })
      : await prisma.subject.create({
          data,
          select: { id: true },
        });

    revalidatePath("/");
    revalidatePath("/tugas");
    revalidatePath("/rapor");
    revalidatePath("/pengaturan");

    return {
      success: true,
      message: id ? "Mata pelajaran diperbarui." : "Mata pelajaran ditambahkan.",
      data: { id: record.id },
    };
  } catch (error) {
    const code = (error as { code?: unknown } | null)?.code;
    if (code === "P2002") {
      return {
        success: false,
        message: "Nama mata pelajaran tersebut sudah ada.",
      };
    }
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan mata pelajaran.";
    return { success: false, message };
  }
}

export async function deleteSubjectAction(id: string): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    const [taskCount, gradeCount, scheduleCount] = await Promise.all([
      prisma.task.count({ where: { subjectId: id } }),
      prisma.gradeRecord.count({ where: { subjectId: id } }),
      prisma.weeklySchedule.count({ where: { subjectId: id } }),
    ]);

    if (taskCount > 0 || gradeCount > 0 || scheduleCount > 0) {
      const parts: string[] = [];
      if (taskCount > 0) parts.push(`${taskCount} tugas`);
      if (gradeCount > 0) parts.push(`${gradeCount} nilai`);
      if (scheduleCount > 0) parts.push(`${scheduleCount} jadwal`);
      return {
        success: false,
        message: `Mapel masih dipakai oleh ${parts.join(", ")}. Hapus atau pindahkan datanya dulu ya.`,
      };
    }

    await prisma.subject.delete({ where: { id } });

    revalidatePath("/");
    revalidatePath("/tugas");
    revalidatePath("/rapor");
    revalidatePath("/pengaturan");

    return { success: true, message: "Mata pelajaran dihapus." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus mata pelajaran.";
    return { success: false, message };
  }
}

export async function upsertWeeklyScheduleAction(
  input: UpsertScheduleInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertScheduleSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali jam dan detail jadwal.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const {
      id,
      dayOfWeek,
      startTime,
      endTime,
      title,
      activityType,
      location,
      subjectId,
    } = parsed.data;

    const data = {
      dayOfWeek,
      startTime,
      endTime,
      title,
      activityType,
      location: location?.trim() || null,
      subjectId: subjectId || null,
    };

    const record = id
      ? await prisma.weeklySchedule.update({
          where: { id },
          data,
          select: { id: true },
        })
      : await prisma.weeklySchedule.create({
          data,
          select: { id: true },
        });

    revalidatePath("/");
    revalidatePath("/tugas");
    revalidatePath("/pengaturan");

    return {
      success: true,
      message: id ? "Jadwal diperbarui." : "Slot jadwal ditambahkan.",
      data: { id: record.id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan jadwal.";
    return { success: false, message };
  }
}

export async function deleteWeeklyScheduleAction(
  id: string
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();
    await prisma.weeklySchedule.delete({ where: { id } });

    revalidatePath("/");
    revalidatePath("/tugas");
    revalidatePath("/pengaturan");

    return { success: true, message: "Slot jadwal dihapus." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus jadwal.";
    return { success: false, message };
  }
}

async function saveGrade(
  input: UpsertGradeInput,
  requireId: boolean
): Promise<ActionResponse<{ id: string }>> {
  await requireOwnerSession();

  const parsed = upsertGradeSchema.safeParse(input);
  if (!parsed.success || (requireId && !parsed.data.id)) {
    return {
      success: false,
      message: "Periksa kembali skor dan detail nilai.",
      fieldErrors: parsed.success ? undefined : parsed.error.flatten().fieldErrors,
    };
  }

  const { id, subjectId, category, score, title, recordedAt } = parsed.data;
  const data = {
    subjectId,
    category,
    score,
    title: title?.trim() || null,
    recordedAt: recordedAt ?? new Date(),
  };

  const record = id
    ? await prisma.gradeRecord.update({
        where: { id },
        data,
        select: { id: true },
      })
    : await prisma.gradeRecord.create({
        data,
        select: { id: true },
      });

  revalidatePath("/");
  revalidatePath("/tugas");

  return {
    success: true,
    message: id ? "Nilai diperbarui." : "Nilai berhasil dicatat.",
    data: { id: record.id },
  };
}

export async function createGradeAction(
  input: UpsertGradeInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    return await saveGrade(input, false);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan nilai.";
    return { success: false, message };
  }
}

export async function updateGradeAction(
  input: UpsertGradeInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    return await saveGrade(input, true);
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui nilai.";
    return { success: false, message };
  }
}

export async function deleteGradeAction(id: string): Promise<ActionResponse> {
  try {
    await requireOwnerSession();
    await prisma.gradeRecord.delete({ where: { id } });

    revalidatePath("/");
    revalidatePath("/tugas");

    return { success: true, message: "Catatan nilai dihapus." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus nilai.";
    return { success: false, message };
  }
}
