"use server";

import { headers } from "next/headers";
import { requireOwnerSession } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  deleteTelegramWebhook,
  getTelegramWebhookInfo,
  LUMO_BOT_COMMANDS,
  setTelegramBotCommands,
  setTelegramWebhook,
} from "@/lib/telegram";
import type { ActionResponse } from "@/types/actions";

export interface TelegramTwoWayStatus {
  hasBotToken: boolean;
  hasWebhookSecret: boolean;
  hasChatId: boolean;
  isActive: boolean;
  urlMatch: boolean;
  pendingUpdateCount: number;
  lastErrorMessage: string | null;
}

async function resolveExpectedWebhookUrl(): Promise<string> {
  const configured =
    process.env.NEXT_PUBLIC_APP_URL?.trim() ||
    process.env.AUTH_URL?.trim() ||
    "";
  if (configured) {
    return `${configured.replace(/\/+$/, "")}/api/telegram/webhook`;
  }

  const hdrs = await headers();
  const rawHost = hdrs.get("x-forwarded-host") || hdrs.get("host") || "";
  const host = rawHost.split(",")[0]?.trim() || "";
  const rawProto = hdrs.get("x-forwarded-proto") || "https";
  const proto = rawProto.split(",")[0]?.trim() || "https";
  if (!host) return "";
  return `${proto}://${host}/api/telegram/webhook`;
}

export async function getTelegramTwoWayStatusAction(): Promise<
  ActionResponse<TelegramTwoWayStatus>
> {
  try {
    await requireOwnerSession();

    const hasBotToken = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
    const hasWebhookSecret = Boolean(
      process.env.TELEGRAM_WEBHOOK_SECRET?.trim()
    );

    const profile = await prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
      select: { telegramChatId: true },
    });
    const hasChatId = Boolean(profile?.telegramChatId?.trim());

    if (!hasBotToken) {
      return {
        success: true,
        message: "Token Telegram belum diatur.",
        data: {
          hasBotToken,
          hasWebhookSecret,
          hasChatId,
          isActive: false,
          urlMatch: false,
          pendingUpdateCount: 0,
          lastErrorMessage: null,
        },
      };
    }

    const expectedUrl = await resolveExpectedWebhookUrl();
    const info = await getTelegramWebhookInfo();

    return {
      success: true,
      message: info.ok
        ? "Status webhook Telegram dimuat."
        : info.error || "Gagal memeriksa webhook Telegram.",
      data: {
        hasBotToken,
        hasWebhookSecret,
        hasChatId,
        isActive: info.ok && Boolean(info.url),
        urlMatch: info.ok && Boolean(info.url) && info.url === expectedUrl,
        pendingUpdateCount: info.pendingUpdateCount,
        lastErrorMessage: info.lastErrorMessage,
      },
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal memeriksa status Telegram.";
    return { success: false, message };
  }
}

export async function activateTelegramWebhookAction(): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    const secretToken = process.env.TELEGRAM_WEBHOOK_SECRET?.trim();
    if (!secretToken) {
      return {
        success: false,
        message:
          "Tambahkan TELEGRAM_WEBHOOK_SECRET di Vercel Environment Variables lalu Redeploy terlebih dahulu.",
      };
    }

    const profile = await prisma.userProfile.findUnique({
      where: { id: "fauzan-primary" },
      select: { telegramChatId: true },
    });
    if (!profile?.telegramChatId?.trim()) {
      return {
        success: false,
        message:
          "Isi & simpan Telegram Chat ID di halaman Pengaturan dulu agar bot terkunci hanya untuk akunmu.",
      };
    }

    const webhookUrl = await resolveExpectedWebhookUrl();
    if (!webhookUrl || !webhookUrl.startsWith("https://")) {
      return {
        success: false,
        message:
          "Aktivasi webhook harus dijalankan dari domain HTTPS produksi (mis. lumo-7cqr.vercel.app).",
      };
    }

    const setRes = await setTelegramWebhook({
      url: webhookUrl,
      secretToken,
    });
    if (!setRes.ok) {
      return {
        success: false,
        message: setRes.error || "Gagal mengaktifkan webhook Telegram.",
      };
    }

    const cmdRes = await setTelegramBotCommands(LUMO_BOT_COMMANDS);
    if (!cmdRes.ok) {
      return {
        success: true,
        message:
          "Webhook 2-arah aktif! Menu perintah belum sempat tersinkron, coba klik sekali lagi nanti.",
      };
    }

    return {
      success: true,
      message: "Bot Telegram 2-arah & menu perintah berhasil diaktifkan!",
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal mengaktifkan webhook Telegram.";
    return { success: false, message };
  }
}

export async function deactivateTelegramWebhookAction(): Promise<ActionResponse> {
  try {
    await requireOwnerSession();

    const res = await deleteTelegramWebhook();
    if (!res.ok) {
      return {
        success: false,
        message: res.error || "Gagal menonaktifkan webhook Telegram.",
      };
    }

    return {
      success: true,
      message: "Webhook dimatikan. Bot kembali ke mode pengingat 1-arah.",
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Gagal menonaktifkan webhook.";
    return { success: false, message };
  }
}
