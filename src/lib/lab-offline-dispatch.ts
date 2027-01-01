"use client";

import { upsertTaskAction } from "@/server/actions/academic.actions";
import { createTransactionAction } from "@/server/actions/finance.actions";
import type {
  OfflineExpensePayload,
  OfflineOutboxItem,
  OfflineTaskPayload,
} from "@/lib/lab-offline-logic";

/**
 * Dispatches an offline queue item through Lumo's official validated Server Actions
 * so Zod checks, auth, wallet balances, and cache revalidation stay 100% consistent.
 */
export async function dispatchOfflineMutationToServer(
  item: OfflineOutboxItem
): Promise<{ ok: boolean; error?: string }> {
  if (typeof navigator !== "undefined" && !navigator.onLine) {
    return { ok: false, error: "Perangkat masih offline." };
  }

  if (item.kind === "task") {
    const payload = item.payload as OfflineTaskPayload;
    const dueDate = payload.dueDateIso
      ? new Date(payload.dueDateIso)
      : new Date(Date.now() + 86_400_000);
    const res = await upsertTaskAction({
      title: payload.title,
      taskType: "PR_BIASA",
      dueDate: Number.isNaN(dueDate.getTime())
        ? new Date(Date.now() + 86_400_000)
        : dueDate,
      isPinned: false,
      escalateH3: false,
    });
    return res.success
      ? { ok: true }
      : { ok: false, error: res.message || "Gagal menyinkronkan tugas." };
  }

  const exp = item.payload as OfflineExpensePayload;
  const res = await createTransactionAction({
    type: "EXPENSE",
    amount: exp.amount,
    category: "Makanan/Jajan",
    note: exp.note,
    fromWalletType: exp.walletType,
    occurredAt: new Date(item.createdAtIso),
  });
  return res.success
    ? { ok: true }
    : { ok: false, error: res.message || "Gagal menyinkronkan transaksi." };
}
