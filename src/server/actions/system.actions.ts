"use server";

import { revalidatePath } from "next/cache";
import { requireOwnerSession, signOut } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { sendTelegramMessage } from "@/lib/telegram";
import {
  updateProfileSchema,
  updateScheduleSlotSchema,
  upsertNewsTopicSchema,
  type UpdateProfileInput,
  type UpdateScheduleSlotInput,
  type UpsertNewsTopicInput,
} from "@/lib/validations/settings.schema";
import {
  generateAndSaveDailyBriefing,
  generateAndSaveWeeklyReport,
} from "@/server/helpers/briefing-report";
import type { ActionResponse } from "@/types/actions";

export async function triggerManualBriefingAction(): Promise<
  ActionResponse<{ id: string }>
> {
  try {
    await requireOwnerSession();
    const saved = await generateAndSaveDailyBriefing();

    revalidatePath("/");
    revalidatePath("/kabar");

    return {
      success: true,
      message: "Kabar harian terbaru berhasil disusun Lumo!",
      data: { id: saved.id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui kabar AI.";
    return { success: false, message };
  }
}

export async function markBriefingReadAction(
  id: string
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();
    await prisma.dailyBriefing.update({
      where: { id },
      data: { isRead: true },
    });

    revalidatePath("/");
    revalidatePath("/kabar");

    return { success: true, message: "Briefing ditandai sudah dibaca." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menandai briefing.";
    return { success: false, message };
  }
}

export async function triggerManualWeeklyReportAction(): Promise<
  ActionResponse<{ id: string }>
> {
  try {
    await requireOwnerSession();
    const saved = await generateAndSaveWeeklyReport();

    revalidatePath("/");
    revalidatePath("/rapor");

    return {
      success: true,
      message: "Rapor mingguan Lumo berhasil disusun!",
      data: { id: saved.id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyusun rapor mingguan.";
    return { success: false, message };
  }
}

export async function markWeeklyReportReadAction(
  id: string
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();
    await prisma.weeklyReport.update({
      where: { id },
      data: { isRead: true },
    });

    revalidatePath("/");
    revalidatePath("/rapor");

    return { success: true, message: "Rapor ditandai sudah dibaca." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menandai rapor.";
    return { success: false, message };
  }
}

export async function updateProfileSettingsAction(
  input: UpdateProfileInput
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    const parsed = updateProfileSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message:
          parsed.error.issues[0]?.message ||
          "Periksa kembali pengaturan profil.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const {
      name,
      kkmDefault,
      expenseLimitPct,
      savingsTargetPct,
      telegramChatId,
      telegramEnabled,
      pushEnabled,
      themePreference,
    } = parsed.data;

    await prisma.userProfile.update({
      where: { id: "fauzan-primary" },
      data: {
        name,
        kkmDefault,
        expenseLimitPct,
        savingsTargetPct,
        telegramChatId: telegramChatId?.trim() || null,
        telegramEnabled,
        pushEnabled,
        themePreference,
      },
    });

    revalidatePath("/");
    revalidatePath("/keuangan");
    revalidatePath("/tugas");
    revalidatePath("/pengaturan");

    return { success: true, message: "Pengaturan profil berhasil disimpan." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan profil.";
    return { success: false, message };
  }
}

export async function updateNotificationScheduleAction(
  input: UpdateScheduleSlotInput
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    const parsed = updateScheduleSlotSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Format jadwal notifikasi tidak valid.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { slotType, timeWib, dayOfWeek, isEnabled } = parsed.data;

    await prisma.notificationSchedule.update({
      where: { slotType },
      data: {
        timeWib,
        dayOfWeek: slotType === "WEEKLY_WRAP" ? (dayOfWeek ?? 7) : null,
        isEnabled,
      },
    });

    revalidatePath("/pengaturan");

    return { success: true, message: "Jadwal pengingat diperbarui." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal memperbarui jadwal.";
    return { success: false, message };
  }
}

export async function upsertNewsTopicAction(
  input: UpsertNewsTopicInput
): Promise<ActionResponse<{ id: string }>> {
  try {
    await requireOwnerSession();

    const parsed = upsertNewsTopicSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        message: "Periksa kembali nama dan kata kunci topik berita.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      };
    }

    const { id, name, keywords, isActive } = parsed.data;

    const record = id
      ? await prisma.newsTopic.update({
          where: { id },
          data: { name, keywords, isActive },
          select: { id: true },
        })
      : await prisma.newsTopic.create({
          data: { name, keywords, isActive },
          select: { id: true },
        });

    revalidatePath("/kabar");
    revalidatePath("/pengaturan");

    return {
      success: true,
      message: id ? "Topik kabar diperbarui." : "Topik kabar ditambahkan.",
      data: { id: record.id },
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menyimpan topik berita.";
    return { success: false, message };
  }
}

export async function deleteNewsTopicAction(
  id: string
): Promise<ActionResponse> {
  try {
    await requireOwnerSession();
    await prisma.newsTopic.delete({ where: { id } });

    revalidatePath("/kabar");
    revalidatePath("/pengaturan");

    return { success: true, message: "Topik kabar dihapus." };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal menghapus topik kabar.";
    return { success: false, message };
  }
}

export async function sendTestTelegramAction(): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    const profile = await prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
      select: { name: true, telegramChatId: true },
    });

    if (!profile?.telegramChatId) {
      return {
        success: false,
        message: "Isi dan simpan Telegram Chat ID terlebih dahulu.",
      };
    }

    const sent = await sendTelegramMessage({
      chatId: profile.telegramChatId,
      title: "Halo dari Lumo!",
      text: `Hai ${profile.name}, koneksi bot Telegram kamu sudah aktif. Pengingat pagi, sore, malam, dan tugas H-3 s.d. H-1 akan dikirim lewat sini juga.`,
    });

    if (!sent.ok) {
      return {
        success: false,
        message: sent.error || "Gagal mengirim pesan ke Telegram.",
      };
    }

    return {
      success: true,
      message: "Pesan uji coba terkirim ke Telegram!",
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gagal mengirim tes Telegram.";
    return { success: false, message };
  }
}

export async function signOutOwnerAction() {
  await signOut({ redirectTo: "/login" });
}
