export function escapeTelegramHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

export async function sendTelegramMessage(params: {
  chatId: string;
  title?: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) {
    return { ok: false, error: "TELEGRAM_BOT_TOKEN belum dikonfigurasi." };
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

  const response = await fetch(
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

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    return {
      ok: false,
      error: `Telegram API ${response.status}: ${errBody.slice(0, 140)}`,
    };
  }

  return { ok: true };
}
