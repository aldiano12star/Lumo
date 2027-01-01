export type ReceiptWalletKind = "tunai" | "ewallet";

export interface ReceiptParseResult {
  merchant: string;
  totalAmount: number | null;
  walletType: ReceiptWalletKind;
  itemCount: number;
  suggestedNote: string;
  confidence: "high" | "medium" | "low";
  matchedTotalLine: string | null;
}

export interface DemoReceiptSample {
  id: string;
  label: string;
  rawText: string;
}

const KNOWN_MERCHANTS: ReadonlyArray<{ pattern: RegExp; displayName: string }> = [
  { pattern: /\bINDOMARET\b/i, displayName: "Indomaret" },
  { pattern: /\bALFAMIDI\b/i, displayName: "Alfamidi" },
  { pattern: /\bALFAMART\b/i, displayName: "Alfamart" },
  { pattern: /\bSUPER\s*INDO\b/i, displayName: "Super Indo" },
  { pattern: /\bKOPI\s*KENANGAN\b/i, displayName: "Kopi Kenangan" },
  { pattern: /\bJANJI\s*JIWA\b/i, displayName: "Janji Jiwa" },
  { pattern: /\bFORE\s*COFFEE\b/i, displayName: "Fore Coffee" },
  { pattern: /\bMIXUE\b/i, displayName: "Mixue" },
  { pattern: /\bWARTEG\b/i, displayName: "Warteg" },
  { pattern: /\bKANTIN\b/i, displayName: "Kantin" },
  { pattern: /\bFAMILY\s*MART\b/i, displayName: "FamilyMart" },
  { pattern: /\bLAWSON\b/i, displayName: "Lawson" },
  { pattern: /\bCIRCLE\s*K\b/i, displayName: "Circle K" },
  { pattern: /\bGRAMEDIA\b/i, displayName: "Gramedia" },
  { pattern: /\bKOPERASI\b/i, displayName: "Koperasi" },
  { pattern: /\bHOKBEN\b/i, displayName: "HokBen" },
  { pattern: /\bMCDONALD'?S?\b/i, displayName: "McDonald's" },
  { pattern: /\bKFC\b/i, displayName: "KFC" },
  { pattern: /\bAPOTEK\s*K-?24\b/i, displayName: "Apotek K-24" },
  { pattern: /\bKIMIA\s*FARMA\b/i, displayName: "Kimia Farma" },
];

const EWALLET_REGEX =
  /\b(QRIS|GOPAY|GO-PAY|DANA|OVO|SHOPEEPAY|SHOPEE\s*PAY|LINKAJA|DEBIT|TRANSFER|BCA|BRI|BNI|MANDIRI|E-?WALLET|NON\s*TUNAI)\b/i;

const IGNORED_AMOUNT_LINE_REGEX =
  /\b(KEMBALI|KEMBALIAN|CHANGE|NO\.?\s*TELP|TELP|PHONE|HP|NPWP|REF|NO\.?\s*STRUK|TRX|ORDER\s*ID|INVOICE|POS|KASIR|TANGGAL|TGL|WAKTU|JAM|POIN|MEMBER|DISKON|HEMAT|POTONGAN|PPN|TAX|PAJAK)\b/i;

const PAYMENT_ONLY_LINE_REGEX = /^\s*(TUNAI|CASH|BAYAR\s+TUNAI|UANG\s+TUNAI|QRIS|GOPAY|DANA|OVO|SHOPEEPAY|DEBIT|TRANSFER)\b/i;

const NON_MERCHANT_HEADER_REGEX =
  /^(PT\.?|CV\.?|JL\.?|JALAN|RT\.?|RW\.?|TELP|NO\.?\s*TELP|NPWP|STRUK|RECEIPT|NOTA|SELAMAT|TERIMA\s*KASIH|\d[\d\s\-/:.]+)$/i;

const PRICE_TOKEN_REGEX =
  /(?<![A-Za-z0-9])(?:Rp\.?\s*)?([\dOo]{1,3}(?:[.,][\dOo]{3})+|\d{4,9})(?:\s*(?:,-|\.-|,\d{2}|\.\d{2}))?(?![\d])/gi;

export const DEMO_RECEIPT_TEXTS: readonly DemoReceiptSample[] = [
  {
    id: "minimarket-tunai",
    label: "Struk Minimarket Tunai",
    rawText: [
      "INDOMARET POINT MALIOBORO",
      "JL. MALIOBORO NO. 14",
      "02/01/2027 07:45  KASIR: RINA",
      "--------------------------------",
      "ROTI COKLAT           1   7.500",
      "SUSU UHT 250ML        1   6.000",
      "AIR MINERAL 600ML     2   8.000",
      "PULPEN GEL HITAM      1   3.000",
      "--------------------------------",
      "TOTAL BELANJA        Rp 24.500",
      "TUNAI                Rp 50.000",
      "KEMBALI              Rp 25.500",
      "TERIMA KASIH",
    ].join("\n"),
  },
  {
    id: "kopi-qris",
    label: "Struk Es Kopi QRIS",
    rawText: [
      "KOPI KENANGAN",
      "Outlet Gejayan Yogyakarta",
      "NO. TELP 0274-5551234",
      "--------------------------------",
      "Kopi Kenangan Mantan  1  18.000",
      "Add Oat Milk          1   6.000",
      "--------------------------------",
      "Subtotal                 24.000",
      "GRAND TOTAL          Rp 24.000",
      "QRIS GOPAY           Rp 24.000",
      "KEMBALI                       0",
    ].join("\n"),
  },
] as const;

export function toFinanceWalletType(
  walletType: ReceiptWalletKind
): "CASH" | "EWALLET" {
  return walletType === "ewallet" ? "EWALLET" : "CASH";
}

function normalizeOcrAmountToken(rawToken: string): number | null {
  const digitsOnly = rawToken.replace(/[Oo]/g, "0").replace(/[.,\s]/g, "");
  if (!digitsOnly || !/^\d+$/.test(digitsOnly)) return null;
  if (digitsOnly.length > 9) return null; // Abaikan nomor referensi/ID panjang
  const value = Number.parseInt(digitsOnly, 10);
  if (!Number.isFinite(value) || value < 500 || value > 100_000_000) {
    return null;
  }
  return value;
}

function extractAmountsFromLine(line: string): number[] {
  const results: number[] = [];
  PRICE_TOKEN_REGEX.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = PRICE_TOKEN_REGEX.exec(line)) !== null) {
    const numStr = match[1];
    if (!numStr) continue;
    // Skip raw 4-digit year numbers like 2026/2027 without separator when standing near date slashes
    if (/^\d{4}$/.test(numStr)) {
      const start = Math.max(0, match.index - 2);
      const end = Math.min(line.length, match.index + match[0].length + 2);
      const surrounding = line.slice(start, end);
      if (/[/:-]/.test(surrounding) && !/Rp/i.test(match[0])) {
        continue;
      }
      const yr = Number.parseInt(numStr, 10);
      if (yr >= 1990 && yr <= 2099 && !/Rp/i.test(match[0])) {
        continue;
      }
    }
    const parsed = normalizeOcrAmountToken(numStr);
    if (parsed !== null) {
      results.push(parsed);
    }
  }
  return results;
}

function detectMerchant(lines: string[]): string {
  const fullHeader = lines.slice(0, 8).join(" ");
  for (const entry of KNOWN_MERCHANTS) {
    if (entry.pattern.test(fullHeader) || entry.pattern.test(lines.join(" "))) {
      return entry.displayName;
    }
  }

  for (const line of lines.slice(0, 5)) {
    const cleaned = line.replace(/[^A-Za-z0-9&'.\-\s]/g, " ").replace(/\s+/g, " ").trim();
    if (cleaned.length < 3 || cleaned.length > 36) continue;
    if (NON_MERCHANT_HEADER_REGEX.test(cleaned)) continue;
    if (!/[A-Za-z]{3,}/.test(cleaned)) continue;
    if (/^\d{1,2}[/-]\d{1,2}[/-]\d{2,4}/.test(cleaned)) continue;
    if (/\b(TELP|NPWP|JALAN|JL\.|DATE|KASIR|ITEM|QTY)\b/i.test(cleaned)) continue;
    return cleaned
      .split(" ")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(" ");
  }

  return "Struk Belanja";
}

function getTotalLinePriority(line: string): number {
  const upper = line.toUpperCase();
  if (IGNORED_AMOUNT_LINE_REGEX.test(upper)) return 0;
  if (/\b(GRAND\s+TOTAL|TOTAL\s+BAYAR|TOTAL\s+BELANJA|TOTAL\s+PEMBAYARAN|AMOUNT\s+DUE)\b/.test(upper)) {
    return 4;
  }
  if (/\bSUB\s*-?\s*TOTAL\b/.test(upper)) {
    return 1;
  }
  if (/\bTOTAL\b/.test(upper)) {
    return 3;
  }
  if (/\b(TAGIHAN|JUMLAH)\b/.test(upper)) {
    return 2;
  }
  return 0;
}

export function parseIndonesianReceiptText(rawText: string): ReceiptParseResult {
  const lines = (rawText ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0 && !/^[-=_*.\s]{3,}$/.test(l));

  if (lines.length === 0) {
    return {
      merchant: "Struk Belanja",
      totalAmount: null,
      walletType: "tunai",
      itemCount: 0,
      suggestedNote: "Belanja (scan struk)",
      confidence: "low",
      matchedTotalLine: null,
    };
  }

  const merchant = detectMerchant(lines);
  const walletType: ReceiptWalletKind = EWALLET_REGEX.test(lines.join("\n"))
    ? "ewallet"
    : "tunai";

  let bestPriority = 0;
  let totalAmount: number | null = null;
  let matchedTotalLine: string | null = null;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const priority = getTotalLinePriority(line);
    if (priority === 0) continue;

    let amounts = extractAmountsFromLine(line);
    let sourceLine = line;
    if (amounts.length === 0 && i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      if (!IGNORED_AMOUNT_LINE_REGEX.test(nextLine)) {
        const nextAmounts = extractAmountsFromLine(nextLine);
        if (nextAmounts.length > 0) {
          amounts = nextAmounts;
          sourceLine = `${line} ${nextLine}`;
        }
      }
    }

    if (amounts.length === 0) continue;
    const candidate = amounts[amounts.length - 1];

    if (priority > bestPriority || (priority === bestPriority && i > 0)) {
      bestPriority = priority;
      totalAmount = candidate;
      matchedTotalLine = sourceLine;
    }
  }

  // Fallback jika tidak ada kata kunci TOTAL: cari nominal valid terbesar di luar baris KEMBALI/TELP/TUNAI
  if (totalAmount === null) {
    let fallbackMax: number | null = null;
    let fallbackLine: string | null = null;
    for (const line of lines) {
      if (IGNORED_AMOUNT_LINE_REGEX.test(line)) continue;
      if (PAYMENT_ONLY_LINE_REGEX.test(line)) continue;
      const amounts = extractAmountsFromLine(line);
      if (amounts.length === 0) continue;
      const lastAmt = amounts[amounts.length - 1];
      if (fallbackMax === null || lastAmt > fallbackMax) {
        fallbackMax = lastAmt;
        fallbackLine = line;
      }
    }
    if (fallbackMax !== null) {
      totalAmount = fallbackMax;
      matchedTotalLine = fallbackLine;
    }
  }

  // Estimasi jumlah baris item produk
  let itemCount = 0;
  for (const line of lines) {
    if (getTotalLinePriority(line) > 0) continue;
    if (IGNORED_AMOUNT_LINE_REGEX.test(line)) continue;
    if (PAYMENT_ONLY_LINE_REGEX.test(line)) continue;
    if (/\b(TERIMA\s*KASIH|THANK\s*YOU|OUTLET|MALIOBORO|JL\.|JALAN)\b/i.test(line)) {
      continue;
    }
    if (!/[A-Za-z]{2,}/.test(line)) continue;
    const amounts = extractAmountsFromLine(line);
    if (amounts.length === 0) continue;
    const linePrice = amounts[amounts.length - 1];
    if (totalAmount !== null && linePrice > totalAmount) continue;
    itemCount += 1;
  }

  const suggestedNote =
    merchant !== "Struk Belanja"
      ? itemCount > 0
        ? `Belanja ${merchant} (${itemCount} item)`
        : `Jajan di ${merchant}`
      : itemCount > 0
      ? `Belanja (${itemCount} item)`
      : "Belanja (scan struk)";

  const confidence: ReceiptParseResult["confidence"] =
    totalAmount !== null && bestPriority >= 3 && merchant !== "Struk Belanja"
      ? "high"
      : totalAmount !== null
      ? "medium"
      : "low";

  return {
    merchant,
    totalAmount,
    walletType,
    itemCount,
    suggestedNote,
    confidence,
    matchedTotalLine,
  };
}
