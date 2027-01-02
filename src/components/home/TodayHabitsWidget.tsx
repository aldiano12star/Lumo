"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Check, Minus, Plus } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { stepHabitLogAction } from "@/server/actions/habit.actions";
import { triggerHaptic } from "@/lib/haptics";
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

export function TodayHabitsWidget({
  habits,
  dateKey,
}: TodayHabitsWidgetProps) {
  const { playSfx } = useLab();
  const [localCounts, setLocalCounts] = useState<Record<string, number>>({});
  const localCountsRef = useRef<Record<string, number>>({});
  const pendingOpsRef = useRef<Map<string, number>>(new Map());
  const actionQueuesRef = useRef<Map<string, Promise<void>>>(new Map());

  useEffect(() => {
    localCountsRef.current = localCounts;
  }, [localCounts]);

  const effectiveHabits = useMemo(
    () =>
      habits.map((item) => {
        const override = localCounts[item.id];
        if (override === undefined) return item;
        const clamped = Math.max(0, Math.min(item.targetCount, override));
        return {
          ...item,
          currentCount: clamped,
          isCompleted: clamped >= item.targetCount,
        };
      }),
    [habits, localCounts]
  );

  function triggerStep(
    habitId: string,
    action: "TOGGLE" | "INCREMENT" | "DECREMENT"
  ) {
    const baseHabit = habits.find((h) => h.id === habitId);
    if (!baseHabit) return;

    const targetCount = Math.max(1, baseHabit.targetCount);
    const prevCount =
      localCountsRef.current[habitId] !== undefined
        ? localCountsRef.current[habitId]
        : baseHabit.currentCount;
    const wasCompleted = prevCount >= targetCount;

    let nextCount = prevCount;
    if (action === "TOGGLE") {
      nextCount = wasCompleted ? 0 : targetCount;
    } else if (action === "INCREMENT") {
      nextCount = Math.min(targetCount, prevCount + 1);
    } else {
      nextCount = Math.max(0, prevCount - 1);
    }

    if (nextCount === prevCount) return;

    const nextCompleted = nextCount >= targetCount;

    localCountsRef.current = {
      ...localCountsRef.current,
      [habitId]: nextCount,
    };
    setLocalCounts(localCountsRef.current);

    if (action === "INCREMENT") {
      if (nextCompleted && !wasCompleted) {
        playSfx("complete");
        playSfx("waterDrop");
      } else {
        playSfx("habitStep", { step: nextCount, total: targetCount });
      }
      triggerHaptic(nextCompleted && !wasCompleted ? "success" : "light");
    } else if (action === "DECREMENT") {
      playSfx("habitUndo");
      triggerHaptic("light");
    } else if (nextCompleted) {
      playSfx("complete");
      playSfx("waterDrop");
      triggerHaptic("success");
    } else {
      playSfx("habitUndo");
      triggerHaptic("light");
    }

    const nextPending = (pendingOpsRef.current.get(habitId) ?? 0) + 1;
    pendingOpsRef.current.set(habitId, nextPending);

    const prevChain = actionQueuesRef.current.get(habitId) ?? Promise.resolve();
    const nextChain = prevChain
      .catch(() => {})
      .then(async () => {
        const res = await stepHabitLogAction({ habitId, dateKey, action });
        const remaining = (pendingOpsRef.current.get(habitId) ?? 1) - 1;
        pendingOpsRef.current.set(habitId, Math.max(0, remaining));

        if (!res.success) {
          toast.error(res.message);
          if (remaining === 0) {
            setLocalCounts((prev) => {
              const copy = { ...prev };
              delete copy[habitId];
              localCountsRef.current = copy;
              return copy;
            });
          }
          return;
        }

        if (remaining === 0 && res.data) {
          localCountsRef.current = {
            ...localCountsRef.current,
            [habitId]: res.data.currentCount,
          };
          setLocalCounts(localCountsRef.current);
        }

        if (res.data?.leveledUp && nextCompleted && !wasCompleted) {
          playSfx("levelUp");
        }
      });

    actionQueuesRef.current.set(habitId, nextChain);
  }

  if (effectiveHabits.length === 0) {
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
      {effectiveHabits.map((habit) => (
        <li
          key={habit.id}
          className="rounded-2xl border border-edge bg-surface-container-low/70 px-3 py-2 flex items-center justify-between gap-2.5"
        >
          {habit.habitType === "BOOLEAN" ? (
            <button
              type="button"
              data-sfx="custom"
              onClick={() => triggerStep(habit.id, "TOGGLE")}
              className="min-h-[44px] w-full flex items-center gap-3 text-left cursor-pointer"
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
                  data-sfx="custom"
                  onClick={() => triggerStep(habit.id, "DECREMENT")}
                  disabled={habit.currentCount <= 0}
                  aria-label={`Kurangi ${habit.title}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-card hover:bg-surface-container flex items-center justify-center text-ink-secondary disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  data-sfx="custom"
                  onClick={() => triggerStep(habit.id, "INCREMENT")}
                  disabled={habit.currentCount >= habit.targetCount}
                  aria-label={`Tambah ${habit.title}`}
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-card hover:bg-surface-container flex items-center justify-center text-primary disabled:opacity-45 cursor-pointer"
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
