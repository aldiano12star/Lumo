export function escapeTelegramHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export function mapTelegramApiError(status: number, rawBody: string): string {
  const lower = rawBody.toLowerCase();
  if (status === 401 || lower.includes("unauthorized")) {
    return "Token Bot Telegram tidak valid atau belum aktif. Periksa TELEGRAM_BOT_TOKEN di Vercel lalu Redeploy.";
  }
  if (status === 400 && lower.includes("chat not found")) {
    return "Chat ID belum ditemukan. Pastikan sudah tekan /start di bot Telegram.";
  }
  if (status === 403 || lower.includes("blocked by the user")) {
    return "Bot Telegram sedang diblokir oleh akunmu.";
  }
  return "Gagal terhubung ke Telegram saat ini. Coba beberapa saat lagi.";
}

export async function sendTelegramMessage(params: {
  chatId: string;
  title?: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      error:
        "Token Bot Telegram tidak valid atau belum aktif. Periksa TELEGRAM_BOT_TOKEN di Vercel lalu Redeploy.",
    };
  }

  const chatId = params.chatId.trim();
  if (!chatId) {
    return { ok: false, error: "Telegram Chat ID masih kosong." };
  }

  const htmlMessage = params.title
    ? `<b>${escapeTelegramHtml(params.title)}</b>\n\n${escapeTelegramHtml(
        params.text
      )}`
    : escapeTelegramHtml(params.text);

  let response: Response;
  try {
    response = await fetch(
      `https://api.telegram.org/bot${token}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: htmlMessage,
          parse_mode: "HTML",
          disable_web_page_preview: true,
        }),
      }
    );
  } catch (err) {
    console.error("[telegram] network error", {
      name: err instanceof Error ? err.name : "UnknownError",
    });
    return {
      ok: false,
      error: "Koneksi ke Telegram gagal. Pastikan internet aktif lalu coba lagi.",
    };
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    // Log only safe HTTP status metadata on server (never print bot token)
    console.error("[telegram] sendMessage failed", {
      status: response.status,
      chatNotFound: errBody.toLowerCase().includes("chat not found"),
      unauthorized: errBody.toLowerCase().includes("unauthorized"),
    });
    return {
      ok: false,
      error: mapTelegramApiError(response.status, errBody),
    };
  }

  return { ok: true };
}
