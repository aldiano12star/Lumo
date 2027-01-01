"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bell, Settings, Sun, Moon, CheckCheck, Search } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
import { useLab } from "@/components/lab/LabProvider";
import { AudioQuickControl } from "@/components/lab/AudioQuickControl";
import { CenterModal } from "@/components/ui/CenterModal";
import { markAllNotificationsReadAction } from "@/server/actions/notification.actions";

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
  const { state: labState, isReady: labReady, openCommandPalette } = useLab();
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const isDark = resolvedTheme === "dark";

  function handleMarkAllRead() {
    startTransition(async () => {
      await markAllNotificationsReadAction();
    });
  }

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

        {/* Quick Audio & Soundscape Control (Naked Icon) */}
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
        onClose={() => setIsNotifOpen(false)}
        closeLabel="Tutup notifikasi"
        maxWidthClass="max-w-sm"
        headerIcon={<Bell className="h-4.5 w-4.5 text-primary shrink-0" />}
        footer={
          unreadCount > 0 ? (
            <button
              type="button"
              onClick={handleMarkAllRead}
              disabled={isPending}
              className="w-full min-h-[44px] px-4 rounded-full bg-surface-container hover:bg-surface-container-low text-xs font-semibold text-primary flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <CheckCheck className="h-4 w-4 shrink-0" />
              <span>Tandai semua dibaca</span>
            </button>
          ) : undefined
        }
      >
        {notifications.length === 0 ? (
          <p className="text-xs text-ink-muted py-6 text-center">
            Belum ada riwayat notifikasi.
          </p>
        ) : (
          <ul className="space-y-2">
            {notifications.map((item) => (
              <li
                key={item.id}
                className={`rounded-2xl border border-edge p-3 space-y-1 ${
                  item.isRead
                    ? "bg-surface-container-low/50"
                    : "bg-surface-container-low"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-ink leading-snug min-w-0 flex-1">
                    {item.title}
                  </p>
                  {!item.isRead && (
                    <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                  )}
                </div>
                <p className="text-xs text-ink-secondary leading-relaxed">
                  {item.body}
                </p>
              </li>
            ))}
          </ul>
        )}
      </CenterModal>
    </header>
  );
}
