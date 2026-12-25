"use client";

import React, { useState, useEffect } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  type: ToastType;
  message: string;
  description?: string;
  duration?: number;
  action?: {
    label: string;
    onClick: () => void;
  };
}

type ToastListener = (toasts: ToastItem[]) => void;

let toastsState: ToastItem[] = [];
const listeners = new Set<ToastListener>();

function notifyListeners() {
  listeners.forEach((listener) => listener([...toastsState]));
}

export const toast = {
  show: (
    type: ToastType,
    message: string,
    description?: string,
    duration = 4000,
    action?: ToastItem["action"]
  ) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast: ToastItem = {
      id,
      type,
      message,
      description,
      duration,
      action,
    };
    toastsState = [...toastsState, newToast];
    notifyListeners();

    if (duration > 0) {
      setTimeout(() => {
        toast.dismiss(id);
      }, duration);
    }
    return id;
  },
  success: (
    message: string,
    description?: string,
    duration?: number,
    action?: ToastItem["action"]
  ) => toast.show("success", message, description, duration, action),
  error: (message: string, description?: string, duration?: number) =>
    toast.show("error", message, description, duration),
  info: (message: string, description?: string, duration?: number) =>
    toast.show("info", message, description, duration),
  dismiss: (id: string) => {
    toastsState = toastsState.filter((t) => t.id !== id);
    notifyListeners();
  },
};

export function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const handleUpdate = (updated: ToastItem[]) => {
      setToasts(updated);
    };
    listeners.add(handleUpdate);
    return () => {
      listeners.delete(handleUpdate);
    };
  }, []);

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom,0px))] sm:bottom-5 left-3 right-3 sm:left-auto sm:right-5 z-50 flex flex-col gap-2.5 sm:max-w-sm w-auto sm:w-full pointer-events-none"
    >
      {toasts.map((item) => {
        const icons = {
          success: <CheckCircle2 className="w-5 h-5 text-success shrink-0" />,
          error: <AlertCircle className="w-5 h-5 text-danger shrink-0" />,
          info: <Info className="w-5 h-5 text-info shrink-0" />,
        };

        return (
          <div
            key={item.id}
            role="status"
            className="pointer-events-auto w-full px-4 py-3 rounded-2xl bg-card border border-edge shadow-lg flex items-center gap-3 animate-in slide-in-from-bottom-2 fade-in duration-200 transition-all"
          >
            {icons[item.type]}
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-ink leading-snug">
                {item.message}
              </p>
              {item.description && (
                <p className="text-xs text-ink-muted mt-0.5 leading-relaxed">
                  {item.description}
                </p>
              )}
            </div>
            {item.action && (
              <button
                type="button"
                onClick={() => {
                  const fn = item.action?.onClick;
                  toast.dismiss(item.id);
                  fn?.();
                }}
                className="min-h-[44px] px-3 rounded-xl text-xs font-bold text-primary hover:bg-primary/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {item.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => toast.dismiss(item.id)}
              aria-label="Tutup notifikasi"
              className="min-h-[44px] min-w-[44px] -my-1 -mr-2 flex items-center justify-center text-ink-muted hover:text-ink transition-colors rounded-xl hover:bg-surface-raised cursor-pointer shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
