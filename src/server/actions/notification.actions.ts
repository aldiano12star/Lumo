"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ActionResponse } from "@/types/actions";

const notificationIdSchema = z.string().trim().min(1).max(64);

export async function markAllNotificationsReadAction(): Promise<ActionResponse> {
  try {
    await requireOwnerSession();
    await prisma.notificationHistory.updateMany({
      where: { isRead: false },
      data: { isRead: true },
    });
    revalidatePath("/");
    return { success: true, message: "Semua notifikasi ditandai sudah dibaca." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui notifikasi.";
    return { success: false, message };
  }
}

/**
 * Deletes a single notification ONLY if it is already marked as read (isRead: true).
 * Unread notifications cannot be deleted even via a forged request.
 */
export async function deleteReadNotificationAction(
  id: string
): Promise<ActionResponse<{ deletedCount: number }>> {
  try {
    await requireOwnerSession();

    const parsed = notificationIdSchema.safeParse(id);
    if (!parsed.success) {
      return { success: false, message: "ID notifikasi tidak valid." };
    }

    const result = await prisma.notificationHistory.deleteMany({
      where: {
        id: parsed.data,
        isRead: true,
      },
    });

    if (result.count === 0) {
      return {
        success: false,
        message: "Hanya notifikasi yang sudah dibaca yang bisa dihapus.",
      };
    }

    revalidatePath("/");
    return {
      success: true,
      message: "Riwayat notifikasi dihapus.",
      data: { deletedCount: result.count },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus notifikasi.";
    return { success: false, message };
  }
}

/**
 * Deletes all read notifications (isRead: true) while preserving all unread items.
 */
export async function deleteAllReadNotificationsAction(): Promise<
  ActionResponse<{ deletedCount: number }>
> {
  try {
    await requireOwnerSession();

    const result = await prisma.notificationHistory.deleteMany({
      where: { isRead: true },
    });

    revalidatePath("/");
    return {
      success: true,
      message:
        result.count > 0
          ? `${result.count} riwayat terbaca dihapus.`
          : "Tidak ada riwayat terbaca untuk dihapus.",
      data: { deletedCount: result.count },
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menghapus riwayat notifikasi terbaca.";
    return { success: false, message };
  }
}
