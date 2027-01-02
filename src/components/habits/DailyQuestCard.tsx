"use client";

import { useState, useTransition } from "react";
import {
  BookCheck,
  CheckCircle2,
  Coffee,
  Flame,
  Sparkles,
  SunMedium,
  Timer,
} from "lucide-react";
import type { GeneratedDailyQuest } from "@/lib/daily-quest";
import { fireCelebration } from "@/lib/celebrate";
import { useLab } from "@/components/lab/LabProvider";
import { triggerHaptic } from "@/lib/haptics";
import {
  completeDailyQuestAction,
  dismissDailyQuestAction,
} from "@/server/actions/habit.actions";
import { toast } from "@/components/ui/Toast";

export type DailyQuestStatusValue = "ACTIVE" | "COMPLETED" | "DISMISSED";

interface DailyQuestCardProps {
  quest: GeneratedDailyQuest;
  status: DailyQuestStatusValue;
  claimedBonusXp?: number;
  todayDateKey: string;
  onStartTaskFocus?: (taskId: string) => void;
}

function QuestIcon({ type }: { type: GeneratedDailyQuest["questType"] }) {
  switch (type) {
    case "HABIT_BOOST":
      return <Flame className="h-5 w-5 text-primary shrink-0" />;
    case "TASK_FOCUS":
      return <BookCheck className="h-5 w-5 text-accent-amber shrink-0" />;
    case "RELAX_PASS":
      return <Coffee className="h-5 w-5 text-success shrink-0" />;
    case "BONUS_DOUBLE_XP":
      return <Sparkles className="h-5 w-5 text-accent-amber shrink-0" />;
    default:
      return <SunMedium className="h-5 w-5 text-ink-secondary shrink-0" />;
  }
}

export function DailyQuestCard({
  quest,
  status: initialStatus,
  claimedBonusXp,
  todayDateKey,
  onStartTaskFocus,
}: DailyQuestCardProps) {
  const { playSfx } = useLab();
  const [status, setStatus] = useState<DailyQuestStatusValue>(initialStatus);
  const [earnedXp, setEarnedXp] = useState<number>(
    claimedBonusXp ?? quest.bonusXp
  );
  const [selectedHabitId, setSelectedHabitId] = useState<string>(
    quest.eligibleHabits[0]?.id ?? ""
  );
  const [isPending, startTransition] = useTransition();

  if (status === "COMPLETED") {
    return (
      <section className="rounded-3xl border border-success/35 bg-card px-4 py-3.5 shadow-xs flex items-center gap-3">
        <CheckCircle2 className="h-5 w-5 text-success shrink-0" />
        <p className="text-xs font-semibold text-ink tabular-nums min-w-0 flex-1">
          Event hari ini selesai{" "}
          {earnedXp > 0 ? `· +${earnedXp} XP` : ""}
        </p>
      </section>
    );
  }

  if (status === "DISMISSED") {
    return (
      <section className="rounded-2xl border border-edge bg-surface-container-low/70 px-4 py-2.5">
        <p className="text-xs text-ink-muted">
          Event hari ini dilewati — cukup jaga ritme utamamu saja.
        </p>
      </section>
    );
  }

  if (quest.questType === "NORMAL") {
    return (
      <section className="rounded-3xl border border-edge bg-card px-4 py-3.5 shadow-xs flex items-start gap-3">
        <QuestIcon type={quest.questType} />
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-sm font-bold text-ink">{quest.title}</h2>
          <p className="text-xs text-ink-secondary leading-relaxed">
            {quest.description}
          </p>
        </div>
      </section>
    );
  }

  function handleComplete() {
    startTransition(async () => {
      const res = await completeDailyQuestAction({
        dateKey: todayDateKey,
        selectedHabitId:
          quest.questType === "RELAX_PASS" && selectedHabitId
            ? selectedHabitId
            : null,
      });

      if (res.success && res.data) {
        triggerHaptic("success");
        playSfx(res.data.leveledUp ? "levelUp" : "questWin");
        setEarnedXp(res.data.bonusXp);
        setStatus("COMPLETED");
        void fireCelebration(res.data.leveledUp ? "level_up" : "habit_all");
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDismiss() {
    startTransition(async () => {
      const res = await dismissDailyQuestAction({ dateKey: todayDateKey });
      if (res.success) {
        setStatus("DISMISSED");
        toast.info(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <section className="rounded-3xl border border-primary/25 bg-card p-4 shadow-xs space-y-3">
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5 min-w-0 flex-1">
          <QuestIcon type={quest.questType} />
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              Event Hari Ini
            </p>
            <h2 className="text-sm font-bold text-ink leading-snug">
              {quest.title}
            </h2>
            <p className="text-xs text-ink-secondary leading-relaxed">
              {quest.description}
            </p>
          </div>
        </div>
        {quest.bonusXp > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[11px] font-bold tabular-nums whitespace-nowrap shrink-0">
            +{quest.bonusXp} XP
          </span>
        )}
      </div>

      {/* Flexible habit picker for RELAX_PASS */}
      {quest.questType === "RELAX_PASS" && quest.eligibleHabits.length > 0 && (
        <select
          aria-label="Pilih habit fleksibel untuk dibebaskan hari ini"
          value={selectedHabitId}
          onChange={(e) => setSelectedHabitId(e.target.value)}
          className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3 text-xs text-ink"
        >
          {quest.eligibleHabits.map((h) => (
            <option key={h.id} value={h.id}>
              {h.title}
            </option>
          ))}
        </select>
      )}

      {/* Actions */}
      <div className="flex items-center gap-2 pt-0.5">
        {quest.questType === "TASK_FOCUS" &&
          quest.targetTaskId &&
          onStartTaskFocus && (
            <button
              type="button"
              onClick={() => onStartTaskFocus(quest.targetTaskId!)}
              disabled={isPending}
              className="min-h-[44px] px-3.5 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Timer className="h-4 w-4 text-primary shrink-0" />
              <span>Fokus</span>
            </button>
          )}

        <button
          type="button"
          data-sfx="custom"
          onClick={handleComplete}
          disabled={isPending}
          className="flex-1 min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <span>{isPending ? "Memproses..." : "Selesai!"}</span>
        </button>

        <button
          type="button"
          onClick={handleDismiss}
          disabled={isPending}
          className="min-h-[44px] px-3.5 rounded-full text-xs font-medium text-ink-muted hover:text-ink hover:bg-surface-container-low transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          Lewati
        </button>
      </div>
    </section>
  );
}
