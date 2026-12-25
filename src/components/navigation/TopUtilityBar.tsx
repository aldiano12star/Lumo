"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bell, Settings, Sun, Moon, CheckCheck, X } from "lucide-react";
import { useTheme } from "@/components/theme/ThemeProvider";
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
        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink truncate">
          {greeting}, {userName}!
        </h1>
      </div>

      <div className="flex items-center gap-1 shrink-0">
        {/* Bell Notification Button (Naked Icon) */}
        <button
          type="button"
          onClick={() => setIsNotifOpen((prev) => !prev)}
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

      {/* Notification Popover */}
      {isNotifOpen && (
        <div className="absolute right-0 top-14 z-50 w-80 max-w-[calc(100vw-2rem)] rounded-2xl border border-edge bg-card p-4 shadow-lg space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-ink">Notifikasi Terbaru</h2>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  disabled={isPending}
                  className="min-h-[44px] px-2.5 rounded-xl text-xs font-medium text-primary hover:bg-surface-container-low flex items-center gap-1 cursor-pointer disabled:opacity-50"
                >
                  <CheckCheck className="h-4 w-4" />
                  <span>Tandai dibaca</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsNotifOpen(false)}
                aria-label="Tutup notifikasi"
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {notifications.length === 0 ? (
            <p className="text-xs text-ink-muted py-4 text-center">
              Belum ada riwayat notifikasi.
            </p>
          ) : (
            <ul className="space-y-2 max-h-64 overflow-y-auto">
              {notifications.map((item) => (
                <li
                  key={item.id}
                  className={`rounded-xl border border-edge p-3 space-y-1 ${
                    item.isRead ? "bg-surface-container-low/50" : "bg-surface-container-low"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold text-ink truncate">
                      {item.title}
                    </p>
                    {!item.isRead && (
                      <span className="h-2 w-2 rounded-full bg-primary shrink-0" />
                    )}
                  </div>
                  <p className="text-xs text-ink-secondary line-clamp-2">
                    {item.body}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </header>
  );
}
