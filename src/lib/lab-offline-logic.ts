export type OfflineMutationKind = "task" | "expense";
export type OfflineOutboxStatus = "pending" | "syncing" | "synced" | "failed";

export interface OfflineTaskPayload {
  title: string;
  dueDateIso?: string;
}

export interface OfflineExpensePayload {
  amount: number;
  note: string;
  walletType: "CASH" | "EWALLET";
}

export type OfflineOutboxPayload = OfflineTaskPayload | OfflineExpensePayload;

export interface OfflineOutboxItem {
  id?: number;
  clientMutationId: string;
  kind: OfflineMutationKind;
  payload: OfflineOutboxPayload;
  status: OfflineOutboxStatus;
  retryCount: number;
  lastError?: string;
  createdAtIso: string;
  syncedAtIso?: string;
}

export type OfflineDraftInput =
  | { kind: "task"; title: string; dueDateIso?: string }
  | {
      kind: "expense";
      amount: number;
      note?: string;
      walletType: "CASH" | "EWALLET";
    };

export function validateOfflineDraft(
  input: OfflineDraftInput
): { ok: true; payload: OfflineOutboxPayload } | { ok: false; error: string } {
  if (input.kind === "task") {
    const cleanTitle = input.title.trim();
    if (cleanTitle.length < 2) {
      return { ok: false, error: "Judul tugas minimal 2 karakter." };
    }
    if (cleanTitle.length > 140) {
      return { ok: false, error: "Judul tugas maksimal 140 karakter." };
    }
    let validDueIso: string | undefined;
    if (input.dueDateIso) {
      const dt = new Date(input.dueDateIso);
      if (!Number.isNaN(dt.getTime())) {
        validDueIso = dt.toISOString();
      }
    }
    return {
      ok: true,
      payload: {
        title: cleanTitle,
        dueDateIso: validDueIso,
      },
    };
  }

  const amount = Math.round(Number(input.amount));
  if (!Number.isFinite(amount) || amount <= 0) {
    return { ok: false, error: "Nominal pengeluaran harus lebih dari Rp0." };
  }
  if (amount > 100_000_000) {
    return { ok: false, error: "Nominal maksimal Rp100.000.000." };
  }

  const walletType = input.walletType === "EWALLET" ? "EWALLET" : "CASH";
  const note = (input.note ?? "").trim().slice(0, 140);

  return {
    ok: true,
    payload: {
      amount,
      note: note || "Catatan offline",
      walletType,
    },
  };
}

export function canRetryOutboxItem(
  item: OfflineOutboxItem,
  maxRetries = 3
): boolean {
  if (item.status === "synced" || item.status === "syncing") return false;
  return item.retryCount < Math.max(1, maxRetries);
}

export interface OutboxSummary {
  pendingCount: number;
  failedCount: number;
  syncedCount: number;
  activeCount: number;
}

export function summarizeOutbox(items: OfflineOutboxItem[]): OutboxSummary {
  let pendingCount = 0;
  let failedCount = 0;
  let syncedCount = 0;

  for (const item of items) {
    if (item.status === "pending" || item.status === "syncing") {
      pendingCount += 1;
    } else if (item.status === "failed") {
      failedCount += 1;
    } else if (item.status === "synced") {
      syncedCount += 1;
    }
  }

  return {
    pendingCount,
    failedCount,
    syncedCount,
    activeCount: pendingCount + failedCount,
  };
}

export function computeNextOutboxStateAfterAttempt(
  item: OfflineOutboxItem,
  result: { ok: boolean; error?: string },
  nowIso: string = new Date().toISOString(),
  maxRetries = 3
): OfflineOutboxItem {
  if (result.ok) {
    return {
      ...item,
      status: "synced",
      lastError: undefined,
      syncedAtIso: nowIso,
    };
  }

  const nextRetry = item.retryCount + 1;
  const friendlyError =
    result.error?.trim() || "Gagal terhubung ke server. Coba lagi saat online.";

  return {
    ...item,
    retryCount: nextRetry,
    status: nextRetry >= maxRetries ? "failed" : "pending",
    lastError: friendlyError,
  };
}
