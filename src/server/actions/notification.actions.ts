"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import type { ActionResponse } from "@/types/actions";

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
