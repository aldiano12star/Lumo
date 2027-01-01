export const FOCUS_SESSIONS_STORAGE_KEY = "lumo:lab:focus-sessions:v1";
export const MAX_FOCUS_SESSIONS = 300;

export interface FocusSessionLog {
  id: string;
  startedAtIso: string;
  endedAtIso: string;
  wibHour: number; // 0..23
  durationMinutes: number;
  plannedMinutes: number;
  status: "completed" | "aborted";
  label?: string;
}

export interface HourlyFocusStat {
  hour: number;
  label: string;
  completedCount: number;
  abortedCount: number;
  totalMinutes: number;
  completionRate: number;
}

export interface FocusBlockStat {
  id: "morning" | "noon" | "afternoon" | "night";
  label: string;
  rangeLabel: string;
  completedCount: number;
  totalMinutes: number;
  sharePct: number;
}

export interface PeakFocusAnalytics {
  hours: HourlyFocusStat[];
  blocks: FocusBlockStat[];
  goldenHour: HourlyFocusStat | null;
  goldenBlock: FocusBlockStat | null;
  totalCompletedSessions: number;
  totalAbortedSessions: number;
  totalFocusMinutes: number;
  overallCompletionRate: number;
  insightText: string;
}

export function normalizeFocusSessions(raw: unknown): FocusSessionLog[] {
  if (!Array.isArray(raw)) return [];
  const out: FocusSessionLog[] = [];
  const ids = new Set<string>();

  for (const item of raw) {
    if (out.length >= MAX_FOCUS_SESSIONS) break;
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim().slice(0, 80) : "";
    if (!id || ids.has(id)) continue;
    const status = obj.status === "completed" || obj.status === "aborted" ? obj.status : null;
    if (!status) continue;

    const hourRaw = typeof obj.wibHour === "number" && Number.isFinite(obj.wibHour)
      ? Math.floor(obj.wibHour)
      : -1;
    if (hourRaw < 0 || hourRaw > 23) continue;

    const dur =
      typeof obj.durationMinutes === "number" && Number.isFinite(obj.durationMinutes)
        ? Math.max(0, Math.min(300, Math.round(obj.durationMinutes)))
        : 0;
    const planned =
      typeof obj.plannedMinutes === "number" && Number.isFinite(obj.plannedMinutes)
        ? Math.max(1, Math.min(300, Math.round(obj.plannedMinutes)))
        : Math.max(1, dur);

    ids.add(id);
    out.push({
      id,
      startedAtIso:
        typeof obj.startedAtIso === "string" ? obj.startedAtIso : new Date().toISOString(),
      endedAtIso:
        typeof obj.endedAtIso === "string" ? obj.endedAtIso : new Date().toISOString(),
      wibHour: hourRaw,
      durationMinutes: dur,
      plannedMinutes: planned,
      status,
      label:
        typeof obj.label === "string" && obj.label.trim()
          ? obj.label.trim().slice(0, 80)
          : undefined,
    });
  }

  return out;
}

export function loadFocusSessions(): FocusSessionLog[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(FOCUS_SESSIONS_STORAGE_KEY);
    if (!raw) return [];
    return normalizeFocusSessions(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveFocusSessions(sessions: FocusSessionLog[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      FOCUS_SESSIONS_STORAGE_KEY,
      JSON.stringify(sessions.slice(0, MAX_FOCUS_SESSIONS))
    );
  } catch {
    // Ignore storage issues
  }
}

export function appendFocusSession(entry: FocusSessionLog): FocusSessionLog[] {
  const existing = loadFocusSessions();
  if (existing.some((s) => s.id === entry.id)) {
    return existing;
  }
  const next = [entry, ...existing].slice(0, MAX_FOCUS_SESSIONS);
  saveFocusSessions(next);
  return next;
}

export function clearFocusSessions(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(FOCUS_SESSIONS_STORAGE_KEY);
  } catch {
    // Ignore storage issues
  }
}

function formatHourRange(hour: number): string {
  const hh = String(hour).padStart(2, "0");
  const next = String((hour + 1) % 24).padStart(2, "0");
  return `${hh}:00–${next}:00`;
}

export function computePeakFocusAnalytics(
  sessions: FocusSessionLog[]
): PeakFocusAnalytics {
  const hours: HourlyFocusStat[] = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    completedCount: 0,
    abortedCount: 0,
    totalMinutes: 0,
    completionRate: 0,
  }));

  let totalCompletedSessions = 0;
  let totalAbortedSessions = 0;
  let totalFocusMinutes = 0;

  for (const s of sessions) {
    if (s.wibHour < 0 || s.wibHour > 23) continue;
    const h = hours[s.wibHour];
    if (s.status === "completed") {
      h.completedCount += 1;
      h.totalMinutes += Math.max(0, s.durationMinutes);
      totalCompletedSessions += 1;
      totalFocusMinutes += Math.max(0, s.durationMinutes);
    } else {
      h.abortedCount += 1;
      totalAbortedSessions += 1;
    }
  }

  for (const h of hours) {
    const attempts = h.completedCount + h.abortedCount;
    h.completionRate =
      attempts > 0 ? Math.round((h.completedCount / attempts) * 100) : 0;
  }

  const totalAttempts = totalCompletedSessions + totalAbortedSessions;
  const overallCompletionRate =
    totalAttempts > 0
      ? Math.round((totalCompletedSessions / totalAttempts) * 100)
      : 0;

  // Score each hour with >=1 completed session by minutes * reliability factor
  let goldenHour: HourlyFocusStat | null = null;
  let bestScore = -1;
  for (const h of hours) {
    if (h.completedCount === 0) continue;
    const score = h.totalMinutes * (0.6 + (h.completionRate / 100) * 0.4);
    if (score > bestScore) {
      bestScore = score;
      goldenHour = h;
    }
  }

  const blockDefs: Array<{
    id: FocusBlockStat["id"];
    label: string;
    rangeLabel: string;
    match: (hour: number) => boolean;
  }> = [
    {
      id: "morning",
      label: "Pagi",
      rangeLabel: "05–10 WIB",
      match: (h) => h >= 5 && h <= 10,
    },
    {
      id: "noon",
      label: "Siang",
      rangeLabel: "11–14 WIB",
      match: (h) => h >= 11 && h <= 14,
    },
    {
      id: "afternoon",
      label: "Sore",
      rangeLabel: "15–18 WIB",
      match: (h) => h >= 15 && h <= 18,
    },
    {
      id: "night",
      label: "Malam",
      rangeLabel: "19–04 WIB",
      match: (h) => h >= 19 || h <= 4,
    },
  ];

  const blocks: FocusBlockStat[] = blockDefs.map((b) => {
    let completedCount = 0;
    let totalMinutes = 0;
    for (const h of hours) {
      if (b.match(h.hour)) {
        completedCount += h.completedCount;
        totalMinutes += h.totalMinutes;
      }
    }
    return {
      id: b.id,
      label: b.label,
      rangeLabel: b.rangeLabel,
      completedCount,
      totalMinutes,
      sharePct:
        totalFocusMinutes > 0
          ? Math.round((totalMinutes / totalFocusMinutes) * 100)
          : 0,
    };
  });

  const goldenBlock =
    totalFocusMinutes > 0
      ? blocks.slice().sort((a, b) => b.totalMinutes - a.totalMinutes)[0] ?? null
      : null;

  const insightText = goldenHour
    ? `Jam emasmu ada di pukul ${formatHourRange(goldenHour.hour)} WIB dengan tingkat tuntas ${goldenHour.completionRate}% (${goldenHour.totalMinutes} menit).`
    : "Belum ada sesi fokus tercatat. Jalankan Mode Fokus atau catat sesi manual untuk menemukan jam emasmu!";

  return {
    hours,
    blocks,
    goldenHour,
    goldenBlock,
    totalCompletedSessions,
    totalAbortedSessions,
    totalFocusMinutes,
    overallCompletionRate,
    insightText,
  };
}
