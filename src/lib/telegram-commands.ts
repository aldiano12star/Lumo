import { getWibDateKey, getWibHour } from "@/lib/date-wib";

export type TelegramWalletType = "CASH" | "EWALLET" | "SAVINGS";

export type ParsedTelegramCommand =
  | { type: "help" }
  | { type: "status" }
  | { type: "salat"; delta: number }
  | { type: "habit"; keyword: string }
  | {
      type: "expense";
      amount: number;
      note: string;
      walletType: TelegramWalletType;
      category: string;
    }
  | {
      type: "income";
      amount: number;
      note: string;
      walletType: TelegramWalletType;
      category: string;
    }
  | {
      type: "add_task";
      title: string;
      dueDate: Date;
      dueLabel: string;
    }
  | { type: "complete_task"; keyword: string }
  | { type: "error"; message: string }
  | { type: "unknown"; raw: string };

const MAX_NOMINAL_RUPIAH = 1_000_000_000;

/**
 * Parses Indonesian Rupiah expressions:
 * "12000", "12.000", "12,000", "12k", "12rb", "12.5k", "1,5jt", "Rp15.500"
 */
export function parseIndonesianNominal(raw: string): number | null {
  if (!raw || typeof raw !== "string") return null;

  let cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/^rp\.?\s*/i, "")
    .replace(/\s+/g, "")
    .replace(/[.,]+$/, "");

  if (!cleaned) return null;

  let multiplier = 1;
  if (cleaned.endsWith("juta")) {
    multiplier = 1_000_000;
    cleaned = cleaned.slice(0, -4);
  } else if (cleaned.endsWith("jt")) {
    multiplier = 1_000_000;
    cleaned = cleaned.slice(0, -2);
  } else if (cleaned.endsWith("ribu")) {
    multiplier = 1_000;
    cleaned = cleaned.slice(0, -4);
  } else if (cleaned.endsWith("rb")) {
    multiplier = 1_000;
    cleaned = cleaned.slice(0, -2);
  } else if (cleaned.endsWith("k")) {
    multiplier = 1_000;
    cleaned = cleaned.slice(0, -1);
  }

  if (!cleaned || !/^\d+([.,]\d+)*$/.test(cleaned)) {
    return null;
  }

  let numeric: number;
  if (multiplier > 1) {
    // With k/rb/jt multiplier, a single dot or comma is a decimal ("1.5jt" -> 1.5 * 1_000_000)
    const normalizedDecimal = cleaned.replace(",", ".");
    if ((normalizedDecimal.match(/\./g) ?? []).length > 1) return null;
    numeric = Number(normalizedDecimal);
  } else {
    // Without multiplier, treat ".000" / ",000" groups as thousands separators
    if (/^\d{1,3}([.,]\d{3})+$/.test(cleaned)) {
      numeric = Number(cleaned.replace(/[.,]/g, ""));
    } else if (/^\d+$/.test(cleaned)) {
      numeric = Number(cleaned);
    } else {
      // Ambiguous like "12.50" without multiplier -> reject to stay safe
      return null;
    }
  }

  if (!Number.isFinite(numeric)) return null;
  const amount = Math.round(numeric * multiplier);
  if (amount <= 0 || amount > MAX_NOMINAL_RUPIAH) return null;
  return amount;
}

export function parseWalletKeyword(word: string): TelegramWalletType | null {
  const lower = word.trim().toLowerCase();
  if (["tunai", "cash", "dompet", "fisik"].includes(lower)) return "CASH";
  if (
    [
      "ewallet",
      "e-wallet",
      "qris",
      "gopay",
      "ovo",
      "dana",
      "shopeepay",
      "spay",
      "linkaja",
      "digital",
    ].includes(lower)
  ) {
    return "EWALLET";
  }
  if (
    [
      "tabungan",
      "nabung",
      "bank",
      "bca",
      "bri",
      "bni",
      "mandiri",
      "jago",
      "seabank",
    ].includes(lower)
  ) {
    return "SAVINGS";
  }
  return null;
}

function guessExpenseCategory(note: string): string {
  const lower = note.toLowerCase();
  if (
    /(makan|minum|bakso|mie|nasi|es|kopi|teh|jajan|snack|roti|ayam|soto|sate|kantin)/.test(
      lower
    )
  ) {
    return "Makanan/Jajan";
  }
  if (/(bensin|ojol|gojek|grab|bus|angkot|parkir|kereta|transport)/.test(lower)) {
    return "Transport";
  }
  if (/(buku|fotokopi|print|pulpen|pensil|lks|spp|sekolah|kelas|kertas)/.test(lower)) {
    return "Sekolah";
  }
  if (/(game|nonton|bioskop|topup|spotify|film|hiburan|kuota|paket)/.test(lower)) {
    return "Hiburan";
  }
  return "Lainnya";
}

function shiftDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays, 12, 0, 0));
  return dt.toISOString().slice(0, 10);
}

export function parseTaskDueKeyword(
  rawText: string,
  now: Date = new Date()
): { cleanTitle: string; dueDate: Date; dueLabel: string } {
  const todayKey = getWibDateKey(now);
  const hourWib = getWibHour(now);
  let working = rawText.trim();

  const dueRules: Array<{
    regex: RegExp;
    dayOffset: number;
    label: string;
  }> = [
    { regex: /\b(hari\s+ini|nanti\s+malam|malam\s+ini)\b/i, dayOffset: 0, label: "Hari ini" },
    { regex: /\b(lusa)\b/i, dayOffset: 2, label: "Lusa" },
    { regex: /\b(besok)\b/i, dayOffset: 1, label: "Besok" },
  ];

  for (const rule of dueRules) {
    if (rule.regex.test(working)) {
      const stripped = working
        .replace(rule.regex, " ")
        .replace(/\s{2,}/g, " ")
        .replace(/^[,\-:\s]+|[,\-:\s]+$/g, "")
        .trim();
      const targetKey = shiftDateKey(todayKey, rule.dayOffset);
      const timeStr =
        rule.dayOffset === 0 && hourWib >= 7 ? "21:00:00" : "07:00:00";
      return {
        cleanTitle: stripped || working,
        dueDate: new Date(`${targetKey}T${timeStr}+07:00`),
        dueLabel: rule.label,
      };
    }
  }

  // Default: tomorrow 07:00 WIB
  const tomorrowKey = shiftDateKey(todayKey, 1);
  return {
    cleanTitle: working,
    dueDate: new Date(`${tomorrowKey}T07:00:00+07:00`),
    dueLabel: "Besok",
  };
}

export function parseTelegramCommand(
  rawText: string,
  now: Date = new Date()
): ParsedTelegramCommand {
  const trimmed = rawText.trim();
  if (!trimmed) {
    return { type: "unknown", raw: "" };
  }

  const firstSpace = trimmed.search(/\s/);
  const head = firstSpace === -1 ? trimmed : trimmed.slice(0, firstSpace);
  const rest = firstSpace === -1 ? "" : trimmed.slice(firstSpace + 1).trim();

  // Strip optional @BotUsername suffix (e.g. /status@LumoBot)
  const cmd = head.toLowerCase().split("@")[0];

  switch (cmd) {
    case "/start":
    case "/help":
    case "/bantuan":
      return { type: "help" };

    case "/status":
      return { type: "status" };

    case "/salat":
    case "/sholat": {
      if (!rest) return { type: "salat", delta: 1 };
      const parsedDelta = Number.parseInt(rest, 10);
      if (!Number.isFinite(parsedDelta) || parsedDelta === 0 || Math.abs(parsedDelta) > 5) {
        return {
          type: "error",
          message:
            "Format /salat belum pas. Coba ketik /salat (untuk +1) atau /salat -1 (untuk koreksi).",
        };
      }
      return { type: "salat", delta: parsedDelta };
    }

    case "/habit": {
      if (!rest) {
        return {
          type: "error",
          message: "Tulis nama habit-nya juga ya. Contoh: /habit baca buku",
        };
      }
      return { type: "habit", keyword: rest };
    }

    case "/jajan":
    case "/keluar":
    case "/masuk": {
      const isIncome = cmd === "/masuk";
      if (!rest) {
        return {
          type: "error",
          message: isIncome
            ? "Contoh: /masuk 50rb uang saku tunai"
            : "Contoh: /jajan 12k es teh tunai",
        };
      }

      const tokens = rest.split(/\s+/);
      const amount = parseIndonesianNominal(tokens[0] ?? "");
      if (amount === null) {
        return {
          type: "error",
          message: isIncome
            ? "Nominal belum terbaca. Contoh: /masuk 100k uang saku ewallet"
            : "Nominal belum terbaca. Contoh: /jajan 12.500 bakso tunai",
        };
      }

      const remaining = tokens.slice(1);
      let walletType: TelegramWalletType = "CASH";
      if (remaining.length > 0) {
        const lastToken = remaining[remaining.length - 1];
        const maybeWallet = parseWalletKeyword(lastToken);
        if (maybeWallet) {
          walletType = maybeWallet;
          remaining.pop();
        }
      }

      if (walletType === "SAVINGS") {
        return {
          type: "error",
          message:
            "Perintah /jajan dan /masuk hanya mendukung dompet tunai atau ewallet (untuk Tabungan pakai Transfer di web).",
        };
      }

      const note =
        remaining.join(" ").trim() || (isIncome ? "Pemasukan" : "Pengeluaran");

      return isIncome
        ? {
            type: "income",
            amount,
            note,
            walletType,
            category: "Uang Saku",
          }
        : {
            type: "expense",
            amount,
            note,
            walletType,
            category: guessExpenseCategory(note),
          };
    }

    case "/tugas":
    case "/pr": {
      if (!rest) {
        return {
          type: "error",
          message: "Tulis judul tugasnya dulu ya. Contoh: /tugas PR Kimia hal 52 besok",
        };
      }
      const { cleanTitle, dueDate, dueLabel } = parseTaskDueKeyword(rest, now);
      return {
        type: "add_task",
        title: cleanTitle.slice(0, 140),
        dueDate,
        dueLabel,
      };
    }

    case "/selesai": {
      if (!rest) {
        return {
          type: "error",
          message: "Tulis kata kunci tugasnya. Contoh: /selesai kimia",
        };
      }
      return { type: "complete_task", keyword: rest };
    }

    default:
      return { type: "unknown", raw: trimmed };
  }
}

export const TELEGRAM_BOT_HELP_TEXT = [
  "Hai! Ini daftar perintah cepat Lumo (0 token AI):",
  "",
  "• /status — ringkasan habit, tugas, quest & jajan hari ini",
  "• /salat — tambah +1 Salat 5 Waktu (atau /salat -1 koreksi)",
  "• /habit <nama> — centang / +1 habit (contoh: /habit baca)",
  "• /jajan <nominal> <ket> [dompet] — contoh: /jajan 12k es teh tunai",
  "• /masuk <nominal> <ket> [dompet] — contoh: /masuk 50rb saku ewallet",
  "• /tugas <judul> [hari ini|besok|lusa] — alias /pr",
  "• /selesai <kata kunci> — tandai tugas aktif selesai",
  "• /bantuan — tampilkan panduan ini lagi",
].join("\n");
