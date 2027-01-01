"use client";

import { useCallback, useEffect, useState } from "react";
import { CloudOff, RefreshCw } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { summarizeOutbox } from "@/lib/lab-offline-logic";
import { toast } from "@/components/ui/Toast";

/**
 * Slim non-intrusive offline indicator.
 * Renders NOTHING when online and outbox queue is empty (0 visual clutter).
 */
export function OfflineStatusBanner() {
  const { state, isReady, playSfx } = useLab();
  const [isOnline, setIsOnline] = useState(true);
  const [activeCount, setActiveCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  const refreshOutboxCount = useCallback(async () => {
    const { listOutboxItems } = await import("@/lib/lab-offline-db");
    const items = await listOutboxItems();
    setActiveCount(summarizeOutbox(items).activeCount);
  }, []);

  const handleSync = useCallback(async () => {
    if (syncing || (typeof navigator !== "undefined" && !navigator.onLine)) {
      return;
    }
    setSyncing(true);
    try {
      const [{ flushOfflineQueue }, { dispatchOfflineMutationToServer }] =
        await Promise.all([
          import("@/lib/lab-offline-db"),
          import("@/lib/lab-offline-dispatch"),
        ]);
      const res = await flushOfflineQueue(dispatchOfflineMutationToServer);
      if (res.synced > 0) {
        playSfx("complete");
        toast.success(`${res.synced} catatan offline tersinkron!`);
      }
      if (res.failed > 0) {
        toast.info(`${res.failed} item belum terkirim, coba lagi nanti.`);
      }
      await refreshOutboxCount();
    } finally {
      setSyncing(false);
    }
  }, [syncing, playSfx, refreshOutboxCount]);

  useEffect(() => {
    if (!isReady || !state.flags.offlineSync) return;

    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);
    void refreshOutboxCount();

    const onOnline = () => {
      setIsOnline(true);
      void handleSync();
    };
    const onOffline = () => setIsOnline(false);
    const onQueueChange = () => void refreshOutboxCount();

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("lumo:offline-outbox-changed", onQueueChange);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("lumo:offline-outbox-changed", onQueueChange);
    };
  }, [isReady, state.flags.offlineSync, refreshOutboxCount, handleSync]);

  if (!isReady || !state.flags.offlineSync) return null;
  if (isOnline && activeCount === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mx-auto max-w-2xl px-4 pt-3"
    >
      <div className="rounded-2xl border border-warning/35 bg-warning/10 px-3.5 py-2 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <CloudOff className="h-4 w-4 text-warning shrink-0" />
          <span className="font-semibold text-ink truncate">
            {!isOnline
              ? `Mode offline${activeCount > 0 ? ` · ${activeCount} antrean` : ""}`
              : `${activeCount} catatan menunggu sinkronisasi`}
          </span>
        </div>
        {isOnline && activeCount > 0 && (
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSync()}
            className="min-h-[44px] px-3.5 rounded-full bg-primary text-primary-foreground text-[11px] font-semibold flex items-center gap-1 cursor-pointer disabled:opacity-50 shrink-0 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${syncing ? "animate-spin" : ""}`} />
            <span>Sinkronkan</span>
          </button>
        )}
      </div>
    </div>
  );
}
