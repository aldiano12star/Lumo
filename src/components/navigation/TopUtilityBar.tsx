"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import {
  Bell,
  Settings,
  Sun,
  Moon,
  CheckCheck,
  Search,
  Trash2,
} from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useLab } from "@/components/lab/LabProvider";
import { AudioQuickControl } from "@/components/lab/AudioQuickControl";
import { CenterModal } from "@/components/ui/CenterModal";
import { toast } from "@/components/ui/Toast";
import {
  deleteAllReadNotificationsAction,
  deleteReadNotificationAction,
  markAllNotificationsReadAction,
} from "@/server/actions/notification.actions";

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface TopUtilityBarProps {
  greeting: string;
  userName: string;
  formattedDate: string;
  notifications: NotificationItem[];
}

export function TopUtilityBar({
  greeting,
  userName,
  formattedDate,
  notifications,
}: TopUtilityBarProps) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const { state: labState, isReady: labReady, openCommandPalette, playSfx } =
    useLab();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [items, setItems] = useState<NotificationItem[]>(notifications);
  const [confirmDeleteAll, setConfirmDeleteAll] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setItems(notifications);
  }, [notifications]);

  const unreadCount = items.filter((n) => !n.isRead).length;
  const readCount = items.filter((n) => n.isRead).length;
  const isDark = resolvedTheme === "dark";

  function closeNotifModal() {
    setConfirmDeleteAll(false);
    setIsNotifOpen(false);
  }

  function handleMarkAllRead() {
    playSfx("toggle");
    startTransition(async () => {
      const res = await markAllNotificationsReadAction();
      if (res.success) {
        setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDeleteOne(id: string) {
    playSfx("habitUndo");
    startTransition(async () => {
      const res = await deleteReadNotificationAction(id);
      if (res.success) {
        setItems((prev) => prev.filter((n) => n.id !== id));
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDeleteAllRead() {
    playSfx("habitUndo");
    startTransition(async () => {
      const res = await deleteAllReadNotificationsAction();
      if (res.success) {
        setItems((prev) => prev.filter((n) => !n.isRead));
        setConfirmDeleteAll(false);
        toast.info(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  const hasFooterActions = unreadCount > 0 || readCount > 0;

  return (
    <header className="relative flex items-center justify-between gap-3">
      <div className="min-w-0 flex-1">
        <Link
          href="/tugas?tab=jadwal"
          className="inline-flex items-center min-h-[28px] text-xs font-medium text-ink-muted hover:text-primary transition-colors truncate"
        >
          {formattedDate}
        </Link>
        <h1 className="text-lg sm:text-2xl font-bold tracking-tight text-ink truncate">
          {greeting}, {userName}!
        </h1>
      </div>

      <div className="flex items-center gap-0 sm:gap-0.5 shrink-0">
        {/* Command Palette Trigger (Naked Icon, Ctrl+K hint on desktop) */}
        {labReady && labState.flags.commandPalette && (
          <button
            type="button"
            onClick={openCommandPalette}
            aria-label="Buka Command Palette (Ctrl+K)"
            className="min-h-[44px] min-w-[44px] sm:px-2.5 rounded-full flex items-center justify-center gap-1.5 text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors cursor-pointer"
          >
            <Search className="h-5 w-5 shrink-0" />
            <span className="hidden md:inline text-[10px] font-semibold px-1.5 py-0.5 rounded-md border border-edge bg-surface-container-low text-ink-muted">
              Ctrl+K
            </span>
          </button>
        )}

        {/* Quick Audio Control (Naked Icon) */}
        <AudioQuickControl />

        {/* Bell Notification Button (Naked Icon) */}
        <button
          type="button"
          onClick={() => setIsNotifOpen(true)}
          aria-label="Riwayat notifikasi"
          className="relative min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors cursor-pointer"
        >
          <Bell className="h-5 w-5" />
          {unreadCount > 0 && (
            <span
              className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-primary"
              aria-hidden="true"
            />
          )}
        </button>

        {/* Theme Toggle Button (Naked Icon) */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={isDark ? "Beralih ke mode terang" : "Beralih ke mode gelap"}
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors cursor-pointer"
        >
          {isDark ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        {/* Settings Link (Naked Icon) */}
        <Link
          href="/pengaturan"
          aria-label="Pengaturan"
          className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors"
        >
          <Settings className="h-5 w-5" />
        </Link>
      </div>

      {/* Centered Notification Modal */}
      <CenterModal
        isOpen={isNotifOpen}
        title="Notifikasi Terbaru"
        onClose={closeNotifModal}
        closeLabel="Tutup notifikasi"
        maxWidthClass="max-w-sm"
        headerIcon={<Bell className="h-4.5 w-4.5 text-primary shrink-0" />}
        footer={
          hasFooterActions ? (
            confirmDeleteAll ? (
              <div className="space-y-2">
                <p className="text-xs text-ink-secondary text-center">
                  Yakin hapus <strong className="text-ink">{readCount}</strong> riwayat terbaca?
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={isPending}
                    onClick={() => setConfirmDeleteAll(false)}
                    className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low text-xs font-semibold text-ink cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    data-sfx="custom"
                    disabled={isPending}
                    onClick={handleDeleteAllRead}
                    className="min-h-[44px] px-3 rounded-full bg-danger text-primary-foreground text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {isPending ? "Menghapus..." : "Ya, Hapus"}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={handleMarkAllRead}
                    disabled={isPending}
                    className="w-full min-h-[44px] px-4 rounded-full bg-surface-container hover:bg-surface-container-low text-xs font-semibold text-primary flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <CheckCheck className="h-4 w-4 shrink-0" />
                    <span>Tandai semua dibaca</span>
                  </button>
                )}

                {readCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteAll(true)}
                    disabled={isPending}
                    className="w-full min-h-[44px] px-4 rounded-full border border-danger/30 bg-danger/10 hover:bg-danger/15 text-xs font-semibold text-danger flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4 shrink-0" />
                    <span>Hapus Semua Terbaca ({readCount})</span>
                  </button>
                )}
              </div>
            )
          ) : undefined
        }
      >
        {items.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            Belum ada riwayat notifikasi.
          </p>
        ) : (
          <ul className="space-y-2">
            {items.map((item) => (
              <li
                key={item.id}
                className={`rounded-2xl border border-edge p-3 flex items-start justify-between gap-2 ${
                  item.isRead
                    ? "bg-surface-container-low/50"
                    : "bg-surface-container-low"
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    {!item.isRead && (
                      <span
                        className="h-2 w-2 rounded-full bg-primary shrink-0"
                        aria-hidden="true"
                      />
                    )}
                    <p className="text-xs font-semibold text-ink leading-snug min-w-0 flex-1">
                      {item.title}
                    </p>
                  </div>
                  <p className="text-xs text-ink-secondary leading-relaxed">
                    {item.body}
                  </p>
                  {!item.isRead && (
                    <span className="inline-block text-[10px] font-semibold text-primary">
                      Belum dibaca
                    </span>
                  )}
                </div>

                {item.isRead && (
                  <button
                    type="button"
                    data-sfx="custom"
                    disabled={isPending}
                    onClick={() => handleDeleteOne(item.id)}
                    aria-label="Hapus notifikasi ini"
                    className="min-h-[44px] min-w-[44px] -mt-1.5 -mr-1.5 rounded-xl flex items-center justify-center text-ink-muted hover:text-danger transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CenterModal>
    </header>
  );
}
