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
  if (status === 400 && lower.includes("https")) {
    return "URL webhook harus memakai HTTPS produksi agar diterima Telegram.";
  }
  return "Gagal terhubung ke Telegram saat ini. Coba beberapa saat lagi.";
}

export interface TelegramInlineButton {
  text: string;
  callback_data: string;
}

export interface TelegramInlineKeyboardMarkup {
  inline_keyboard: TelegramInlineButton[][];
}

export interface TelegramBotCommandDef {
  command: string;
  description: string;
}

export const LUMO_BOT_COMMANDS: readonly TelegramBotCommandDef[] = [
  { command: "status", description: "Ringkasan habit, tugas, quest & jajan hari ini" },
  { command: "salat", description: "Tambah +1 Salat 5 Waktu (atau /salat -1)" },
  { command: "habit", description: "Centang atau +1 habit berdasarkan nama" },
  { command: "jajan", description: "Catat pengeluaran (contoh: /jajan 12k es teh tunai)" },
  { command: "masuk", description: "Catat pemasukan (contoh: /masuk 50rb saku ewallet)" },
  { command: "tugas", description: "Tambah tugas baru (hari ini/besok/lusa)" },
  { command: "selesai", description: "Tandai tugas aktif selesai" },
  { command: "bantuan", description: "Tampilkan panduan perintah cepat" },
] as const;

async function callTelegramApi<T = unknown>(
  method: string,
  payload?: Record<string, unknown>
): Promise<{ ok: boolean; result?: T; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return {
      ok: false,
      error:
        "Token Bot Telegram tidak valid atau belum aktif. Periksa TELEGRAM_BOT_TOKEN di Vercel lalu Redeploy.",
    };
  }

  let response: Response;
  try {
    response = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: payload ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(8000),
    });
  } catch (err) {
    console.error("[telegram] network error", {
      method,
      name: err instanceof Error ? err.name : "UnknownError",
    });
    return {
      ok: false,
      error: "Koneksi ke Telegram gagal. Pastikan internet aktif lalu coba lagi.",
    };
  }

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    console.error("[telegram] api failed", {
      method,
      status: response.status,
      chatNotFound: errBody.toLowerCase().includes("chat not found"),
      unauthorized: errBody.toLowerCase().includes("unauthorized"),
    });
    return {
      ok: false,
      error: mapTelegramApiError(response.status, errBody),
    };
  }

  const data = (await response.json().catch(() => null)) as {
    ok?: boolean;
    result?: T;
    description?: string;
  } | null;

  if (!data?.ok) {
    return {
      ok: false,
      error: mapTelegramApiError(response.status, data?.description ?? ""),
    };
  }

  return { ok: true, result: data.result };
}

export async function sendTelegramMessage(params: {
  chatId: string;
  title?: string;
  text: string;
  replyMarkup?: TelegramInlineKeyboardMarkup;
}): Promise<{ ok: boolean; error?: string }> {
  const chatId = params.chatId.trim();
  if (!chatId) {
    return { ok: false, error: "Telegram Chat ID masih kosong." };
  }

  const htmlMessage = params.title
    ? `<b>${escapeTelegramHtml(params.title)}</b>\n\n${escapeTelegramHtml(
        params.text
      )}`
    : escapeTelegramHtml(params.text);

  const res = await callTelegramApi("sendMessage", {
    chat_id: chatId,
    text: htmlMessage,
    parse_mode: "HTML",
    disable_web_page_preview: true,
    ...(params.replyMarkup ? { reply_markup: params.replyMarkup } : {}),
  });

  return { ok: res.ok, error: res.error };
}

export async function answerTelegramCallbackQuery(params: {
  callbackQueryId: string;
  text?: string;
  showAlert?: boolean;
}): Promise<{ ok: boolean }> {
  const res = await callTelegramApi("answerCallbackQuery", {
    callback_query_id: params.callbackQueryId,
    ...(params.text ? { text: params.text.slice(0, 180) } : {}),
    ...(params.showAlert ? { show_alert: true } : {}),
  });
  return { ok: res.ok };
}

export async function setTelegramWebhook(params: {
  url: string;
  secretToken: string;
}): Promise<{ ok: boolean; error?: string }> {
  const res = await callTelegramApi("setWebhook", {
    url: params.url,
    secret_token: params.secretToken,
    allowed_updates: ["message", "callback_query"],
  });
  return { ok: res.ok, error: res.error };
}

export async function deleteTelegramWebhook(): Promise<{
  ok: boolean;
  error?: string;
}> {
  const res = await callTelegramApi("deleteWebhook", {
    drop_pending_updates: false,
  });
  return { ok: res.ok, error: res.error };
}

export interface TelegramWebhookInfo {
  ok: boolean;
  url: string;
  pendingUpdateCount: number;
  lastErrorMessage: string | null;
  error?: string;
}

export async function getTelegramWebhookInfo(): Promise<TelegramWebhookInfo> {
  const res = await callTelegramApi<{
    url?: string;
    pending_update_count?: number;
    last_error_message?: string;
  }>("getWebhookInfo");

  if (!res.ok) {
    return {
      ok: false,
      url: "",
      pendingUpdateCount: 0,
      lastErrorMessage: null,
      error: res.error,
    };
  }

  return {
    ok: true,
    url: res.result?.url ?? "",
    pendingUpdateCount: res.result?.pending_update_count ?? 0,
    lastErrorMessage: res.result?.last_error_message ?? null,
  };
}

export async function setTelegramBotCommands(
  commands: readonly TelegramBotCommandDef[] = LUMO_BOT_COMMANDS
): Promise<{ ok: boolean; error?: string }> {
  const res = await callTelegramApi("setMyCommands", {
    commands,
  });
  return { ok: res.ok, error: res.error };
}
