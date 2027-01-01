"use client";

import Dexie, { type Table } from "dexie";
import {
  computeNextOutboxStateAfterAttempt,
  validateOfflineDraft,
  type OfflineDraftInput,
  type OfflineOutboxItem,
} from "@/lib/lab-offline-logic";

class LumoOfflineLabDB extends Dexie {
  outbox!: Table<OfflineOutboxItem, number>;

  constructor() {
    super("LumoOfflineLabDB");
    this.version(1).stores({
      outbox: "++id, &clientMutationId, status, createdAtIso",
    });
  }
}

let dbInstance: LumoOfflineLabDB | null = null;
let isFlushing = false;

function getDb(): LumoOfflineLabDB | null {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") {
    return null;
  }
  if (!dbInstance) {
    dbInstance = new LumoOfflineLabDB();
  }
  return dbInstance;
}

function makeMutationId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `mut-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function notifyChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event("lumo:offline-outbox-changed"));
  }
}

export async function enqueueOfflineMutation(
  draft: OfflineDraftInput
): Promise<{ ok: true; item: OfflineOutboxItem } | { ok: false; error: string }> {
  const validated = validateOfflineDraft(draft);
  if (!validated.ok) return validated;

  const db = getDb();
  if (!db) {
    return {
      ok: false,
      error: "Penyimpanan offline (IndexedDB) tidak tersedia di mode browser ini.",
    };
  }

  try {
    const record: OfflineOutboxItem = {
      clientMutationId: makeMutationId(),
      kind: draft.kind,
      payload: validated.payload,
      status: "pending",
      retryCount: 0,
      createdAtIso: new Date().toISOString(),
    };
    const id = await db.outbox.add(record);
    notifyChange();
    return { ok: true, item: { ...record, id } };
  } catch {
    return {
      ok: false,
      error: "Gagal menyimpan ke antrean offline. Pastikan storage tidak diblokir.",
    };
  }
}

export async function listOutboxItems(): Promise<OfflineOutboxItem[]> {
  const db = getDb();
  if (!db) return [];
  try {
    const all = await db.outbox.orderBy("createdAtIso").reverse().toArray();
    return all;
  } catch {
    return [];
  }
}

export async function flushOfflineQueue(
  dispatcher: (item: OfflineOutboxItem) => Promise<{ ok: boolean; error?: string }>,
  maxRetries = 3
): Promise<{ synced: number; failed: number; skippedBusy: boolean }> {
  if (isFlushing) return { synced: 0, failed: 0, skippedBusy: true };

  const db = getDb();
  if (!db) return { synced: 0, failed: 0, skippedBusy: false };

  isFlushing = true;
  let synced = 0;
  let failed = 0;

  try {
    const pendingItems = await db.outbox
      .where("status")
      .equals("pending")
      .sortBy("createdAtIso");

    for (const item of pendingItems) {
      if (item.id === undefined) continue;
      if (item.retryCount >= maxRetries) {
        await db.outbox.update(item.id, { status: "failed" });
        failed += 1;
        continue;
      }

      await db.outbox.update(item.id, { status: "syncing" });
      notifyChange();

      let result: { ok: boolean; error?: string };
      try {
        result = await dispatcher(item);
      } catch (err) {
        result = {
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : "Koneksi terputus saat mengirim data.",
        };
      }

      const nextState = computeNextOutboxStateAfterAttempt(
        item,
        result,
        new Date().toISOString(),
        maxRetries
      );
      await db.outbox.update(item.id, {
        status: nextState.status,
        retryCount: nextState.retryCount,
        lastError: nextState.lastError,
        syncedAtIso: nextState.syncedAtIso,
      });

      if (nextState.status === "synced") synced += 1;
      else failed += 1;
    }
  } finally {
    isFlushing = false;
    notifyChange();
  }

  return { synced, failed, skippedBusy: false };
}

export async function retryFailedOutboxItems(): Promise<number> {
  const db = getDb();
  if (!db) return 0;
  try {
    const failed = await db.outbox.where("status").equals("failed").toArray();
    for (const item of failed) {
      if (item.id !== undefined) {
        await db.outbox.update(item.id, {
          status: "pending",
          retryCount: 0,
          lastError: undefined,
        });
      }
    }
    notifyChange();
    return failed.length;
  } catch {
    return 0;
  }
}

export async function removeOutboxItem(id: number): Promise<void> {
  const db = getDb();
  if (!db) return;
  try {
    await db.outbox.delete(id);
    notifyChange();
  } catch {
    // Ignore storage issues
  }
}

export async function clearSyncedOutboxItems(): Promise<number> {
  const db = getDb();
  if (!db) return 0;
  try {
    const count = await db.outbox.where("status").equals("synced").delete();
    notifyChange();
    return count;
  } catch {
    return 0;
  }
}
