"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession } from "@/lib/auth";
import {
  customReminderSchema,
  MAX_CUSTOM_REMINDERS,
  type CustomReminderInput,
} from "@/lib/custom-reminders";
import { prisma } from "@/lib/prisma";
import type { ActionResponse } from "@/types/actions";

export interface CustomReminderItem {
  id: string;
  title: string;
  message: string;
  timeWib: string;
  enabled: boolean;
  lastSentDateWib: string | null;
}

export async function createCustomReminderAction(
  input: CustomReminderInput
): Promise<ActionResponse<CustomReminderItem>> {
  try {
    await requireOwnerSession();

    const parsed = customReminderSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali jam, judul, dan teks pengingat.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const created = await prisma.$transaction(async (tx) => {
      const count = await tx.customReminder.count();
      if (count >= MAX_CUSTOM_REMINDERS) {
        throw new Error(`Maksimal ${MAX_CUSTOM_REMINDERS} jadwal pengingat kustom.`);
      }
      return tx.customReminder.create({
        data: {
          title: parsed.data.title,
          message: parsed.data.message,
          timeWib: parsed.data.timeWib,
          enabled: parsed.data.enabled,
        },
        select: {
          id: true,
          title: true,
          message: true,
          timeWib: true,
          enabled: true,
          lastSentDateWib: true,
        },
      });
    });

    revalidatePath("/pengaturan");

    return {
      success: true,
      message: "Jadwal pengingat kustom ditambahkan.",
      data: created,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menambahkan jadwal pengingat kustom.";
    return { success: false, message };
  }
}

export async function updateCustomReminderAction(
  id: string,
  input: CustomReminderInput
): Promise<ActionResponse<CustomReminderItem>> {
  try {
    await requireOwnerSession();

    if (!id || typeof id !== "string" || !id.trim()) {
      return { success: false, message: "ID pengingat tidak valid." };
    }

    const parsed = customReminderSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali jam, judul, dan teks pengingat.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const updated = await prisma.$transaction(async (tx) => {
      const existing = await tx.customReminder.findUnique({
        where: { id },
        select: { timeWib: true },
      });
      if (!existing) {
        throw new Error("Jadwal pengingat tidak ditemukan.");
      }

      const timeChanged = existing.timeWib !== parsed.data.timeWib;
      return tx.customReminder.update({
        where: { id },
        data: {
          title: parsed.data.title,
          message: parsed.data.message,
          timeWib: parsed.data.timeWib,
          enabled: parsed.data.enabled,
          // Reset daily guard when jam berubah agar jam baru hari ini tetap aktif
          ...(timeChanged ? { lastSentDateWib: null } : {}),
        },
        select: {
          id: true,
          title: true,
          message: true,
          timeWib: true,
          enabled: true,
          lastSentDateWib: true,
        },
      });
    });

    revalidatePath("/pengaturan");

    return {
      success: true,
      message: "Jadwal pengingat kustom diperbarui.",
      data: updated,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal memperbarui jadwal pengingat kustom.";
    return { success: false, message };
  }
}

export async function toggleCustomReminderAction(
  id: string,
  enabled: boolean
): Promise<ActionResponse<{ id: string; enabled: boolean }>> {
  try {
    await requireOwnerSession();

    if (!id || typeof id !== "string" || !id.trim()) {
      return { success: false, message: "ID pengingat tidak valid." };
    }

    const updated = await prisma.customReminder.update({
      where: { id },
      data: { enabled: Boolean(enabled) },
      select: { id: true, enabled: true },
    });

    revalidatePath("/pengaturan");

    return {
      success: true,
      message: updated.enabled
        ? "Pengingat kustom diaktifkan."
        : "Pengingat kustom dimatikan.",
      data: updated,
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal mengubah status pengingat kustom.";
    return { success: false, message };
  }
}

export async function deleteCustomReminderAction(
  id: string
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    if (!id || typeof id !== "string" || !id.trim()) {
      return { success: false, message: "ID pengingat tidak valid." };
    }

    await prisma.customReminder.delete({ where: { id } });

    revalidatePath("/pengaturan");

    return {
      success: true,
      message: "Jadwal pengingat kustom dihapus.",
    };
  } catch (error) {
    const message =
      error instanceof Error
        ? error.message
        : "Gagal menghapus jadwal pengingat kustom.";
    return { success: false, message };
  }
}
