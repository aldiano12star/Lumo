"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { Timer } from "lucide-react";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import type { FocusOptionItem } from "@/components/lumo/FocusTimerModal";
import type { LumoExpression } from "@/lib/lumo-dialogue";
import { getLevelProgress } from "@/lib/xp";

const FocusTimerModal = dynamic(
  () =>
    import("@/components/lumo/FocusTimerModal").then(
      (mod) => mod.FocusTimerModal
    ),
  { ssr: false }
);

interface LumoCompanionCardProps {
  expression: LumoExpression;
  message: string;
  totalXp: number;
  focusHabits?: FocusOptionItem[];
  focusTasks?: FocusOptionItem[];
}

export function LumoCompanionCard({
  expression,
  message,
  totalXp,
  focusHabits = [],
  focusTasks = [],
}: LumoCompanionCardProps) {
  const { level, progressPct } = getLevelProgress(totalXp);
  const [focusOpen, setFocusOpen] = useState(false);

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-center gap-3.5 sm:gap-4">
        <LumoAvatar expression={expression} size={74} />
        <div className="min-w-0 flex-1 rounded-2xl bg-surface-container-low border border-edge/70 px-3.5 py-3">
          <p className="text-sm text-ink leading-relaxed">{message}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-3 pt-1">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs font-medium text-ink-secondary tabular-nums">
            <span className="truncate">
              Lumo • Lv. {level} • {progressPct}% EXP
            </span>
            <span className="text-ink-muted shrink-0">{totalXp} XP</span>
          </div>
          <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={() => setFocusOpen(true)}
          className="min-h-[44px] px-3.5 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-ink text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-colors cursor-pointer"
        >
          <Timer className="h-4 w-4 text-primary shrink-0" />
          <span>Mode Fokus</span>
        </button>
      </div>

      {focusOpen && (
        <FocusTimerModal
          isOpen={focusOpen}
          habits={focusHabits}
          tasks={focusTasks}
          onClose={() => setFocusOpen(false)}
        />
      )}
    </section>
  );
}
