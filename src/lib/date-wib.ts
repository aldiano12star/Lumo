const WIB_TIMEZONE = "Asia/Jakarta";

export function getWibDateKey(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: WIB_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function getWibHour(date: Date = new Date()): number {
  const hourStr = new Intl.DateTimeFormat("en-US", {
    timeZone: WIB_TIMEZONE,
    hour: "2-digit",
    hour12: false,
  }).format(date);
  const parsed = Number.parseInt(hourStr, 10);
  return parsed === 24 ? 0 : parsed;
}

export function getWibGreetingPeriod(hour: number = getWibHour()): string {
  if (hour >= 4 && hour < 11) return "Pagi";
  if (hour >= 11 && hour < 15) return "Siang";
  if (hour >= 15 && hour < 18) return "Sore";
  return "Malam";
}

export function formatIndonesianShortDate(date: Date = new Date()): string {
  const formatted = new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TIMEZONE,
    weekday: "long",
    day: "numeric",
    month: "short",
  }).format(date);
  return formatted;
}

export function getWibMonthRange(date: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: WIB_TIMEZONE,
    year: "numeric",
    month: "2-digit",
  }).format(date);
  const [yearStr, monthStr] = parts.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr); // 1-12

  // 00:00:00 WIB is UTC+7
  const start = new Date(Date.UTC(year, month - 1, 1, -7, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, -7, 0, 0, 0));
  return { start, end };
}

export function getWibMonthKey(date: Date = new Date()): string {
  return getWibDateKey(date).slice(0, 7);
}

export function getWibMonthRangeFromKey(monthKey: string): {
  start: Date;
  end: Date;
} {
  const [yearStr, monthStr] = monthKey.split("-");
  const year = Number(yearStr);
  const month = Number(monthStr); // 1-12
  const start = new Date(Date.UTC(year, month - 1, 1, -7, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 1, -7, 0, 0, 0));
  return { start, end };
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const d = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1 + deltaMonths, 15, 12, 0, 0)
  );
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

export function formatIndonesianMonthLabel(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split("-");
  const d = new Date(
    Date.UTC(Number(yearStr), Number(monthStr) - 1, 15, 12, 0, 0)
  );
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TIMEZONE,
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Returns 0 (Senin) .. 6 (Minggu) for a given Date in Asia/Jakarta timezone.
 */
export function getWibWeekdayIndex(date: Date = new Date()): number {
  const dateKey = getWibDateKey(date);
  const [y, m, d] = dateKey.split("-").map(Number);
  // UTC noon on that calendar date guarantees accurate weekday regardless of server TZ
  const day = new Date(Date.UTC(y, m - 1, d, 12, 0, 0)).getUTCDay(); // 0=Sun..6=Sat
  return day === 0 ? 6 : day - 1;
}

/**
 * Returns [start, end) Date range covering Monday 00:00 WIB to next Monday 00:00 WIB.
 */
export function getWibWeekRange(date: Date = new Date()): {
  start: Date;
  end: Date;
} {
  const dateKey = getWibDateKey(date);
  const [y, m, d] = dateKey.split("-").map(Number);
  const weekdayIdx = getWibWeekdayIndex(date); // 0=Mon..6=Sun
  const mondayDay = d - weekdayIdx;
  const start = new Date(Date.UTC(y, m - 1, mondayDay, -7, 0, 0, 0));
  const end = new Date(Date.UTC(y, m - 1, mondayDay + 7, -7, 0, 0, 0));
  return { start, end };
}

export function formatWibWeekRangeLabel(weekStart: Date, weekEnd: Date): string {
  const fmt = new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TIMEZONE,
    day: "numeric",
    month: "short",
  });
  // weekEnd is exclusive (next Monday 00:00 WIB), so subtract 1ms to show Sunday
  const sunday = new Date(weekEnd.getTime() - 1);
  return `${fmt.format(weekStart)} – ${fmt.format(sunday)}`;
}

export function formatIndonesianDateTimeShort(date: Date): string {
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TIMEZONE,
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

/**
 * Computes ISO-8601 week key "YYYY-Www" based on the WIB calendar date.
 */
export function getWibIsoWeekKey(date: Date = new Date()): string {
  const dateKey = getWibDateKey(date);
  const [y, m, d] = dateKey.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1, d));
  const dayNum = target.getUTCDay() || 7; // 1=Mon..7=Sun
  target.setUTCDate(target.getUTCDate() + 4 - dayNum);
  const isoYear = target.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const weekNo = Math.ceil(
    ((target.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7
  );
  return `${isoYear}-W${String(weekNo).padStart(2, "0")}`;
}

export function getWibLast7DaysRange(date: Date = new Date()): {
  start: Date;
  end: Date;
  startKey: string;
  endKey: string;
} {
  const endKey = getWibDateKey(date);
  const [y, m, d] = endKey.split("-").map(Number);
  const startUtcNoon = new Date(Date.UTC(y, m - 1, d - 6, 12, 0, 0));
  const startKey = getWibDateKey(startUtcNoon);
  const start = new Date(Date.UTC(y, m - 1, d - 6, -7, 0, 0, 0));
  const end = new Date(Date.UTC(y, m - 1, d + 1, -7, 0, 0, 0));
  return { start, end, startKey, endKey };
}
