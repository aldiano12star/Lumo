"use client";

import { useOptimistic, useTransition } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { stepHabitLogAction } from "@/server/actions/habit.actions";
import { toast } from "@/components/ui/Toast";

export interface TodayHabitItem {
  id: string;
  title: string;
  habitType: "BOOLEAN" | "COUNTER";
  targetCount: number;
  unitLabel: string | null;
  currentCount: number;
  isCompleted: boolean;
}

interface TodayHabitsWidgetProps {
  habits: TodayHabitItem[];
  dateKey: string;
}

type OptimisticAction = {
  habitId: string;
  action: "TOGGLE" | "INCREMENT" | "DECREMENT";
};

export function TodayHabitsWidget({
  habits,
  dateKey,
}: TodayHabitsWidgetProps) {
  const [isPending, startTransition] = useTransition();
  const [optimisticHabits, applyOptimistic] = useOptimistic(
    habits,
    (currentList, update: OptimisticAction) =>
      currentList.map((item) => {
        if (item.id !== update.habitId) return item;
        let nextCount = item.currentCount;
        if (update.action === "TOGGLE") {
          nextCount = item.isCompleted ? 0 : item.targetCount;
        } else if (update.action === "INCREMENT") {
          nextCount = item.currentCount + 1;
        } else {
          nextCount = Math.max(0, item.currentCount - 1);
        }
        return {
          ...item,
          currentCount: nextCount,
          isCompleted: nextCount >= item.targetCount,
        };
      })
  );

  function triggerStep(
    habitId: string,
    action: "TOGGLE" | "INCREMENT" | "DECREMENT"
  ) {
    startTransition(async () => {
      applyOptimistic({ habitId, action });
      const res = await stepHabitLogAction({ habitId, dateKey, action });
      if (!res.success) {
        toast.error(res.message);
      }
    });
  }

  if (optimisticHabits.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-edge p-4 text-center space-y-2">
        <p className="text-xs text-ink-secondary">
          Belum ada habit aktif hari ini.
        </p>
        <Link
          href="/habit"
          className="inline-flex min-h-[44px] items-center px-3 text-xs font-semibold text-primary hover:underline"
        >
          Tambah Habit di Tab Habit →
        </Link>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {optimisticHabits.map((habit) => (
        <li
          key={habit.id}
          className="rounded-2xl border border-edge bg-surface-container-low/70 px-3 py-2 flex items-center justify-between gap-2.5"
        >
          {habit.habitType === "BOOLEAN" ? (
            <button
              type="button"
              onClick={() => triggerStep(habit.id, "TOGGLE")}
              disabled={isPending}
              className="min-h-[44px] w-full flex items-center gap-3 text-left cursor-pointer disabled:opacity-70"
            >
              <span
                className={`h-6 w-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                  habit.isCompleted
                    ? "bg-success border-success text-primary-foreground"
                    : "border-edge bg-card text-transparent"
                }`}
              >
                <Check className="h-3.5 w-3.5" />
              </span>
              <span
                className={`min-w-0 flex-1 text-sm font-medium truncate ${
                  habit.isCompleted
                    ? "line-through text-ink-muted"
                    : "text-ink"
                }`}
              >
                {habit.title}
              </span>
            </button>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <p
                  className={`text-sm font-medium truncate ${
                    habit.isCompleted
                      ? "line-through text-ink-muted"
                      : "text-ink"
                  }`}
                >
                  {habit.title}
                </p>
                <p className="text-xs text-ink-secondary tabular-nums truncate">
                  {habit.currentCount}/{habit.targetCount}
                  {habit.unitLabel ? ` ${habit.unitLabel}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => triggerStep(habit.id, "DECREMENT")}
                  disabled={isPending || habit.currentCount <= 0}
                  aria-label={`Kurangi ${habit.title}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-card hover:bg-surface-container flex items-center justify-center text-ink-secondary disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => triggerStep(habit.id, "INCREMENT")}
                  disabled={isPending}
                  aria-label={`Tambah ${habit.title}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-card hover:bg-surface-container flex items-center justify-center text-primary cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </>
          )}
        </li>
      ))}
    </ul>
  );
}
