"use client";

import {
  Suspense,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { useSearchParams } from "next/navigation";
import { m } from "motion/react";
import {
  Check,
  Minus,
  Pencil,
  Plus,
  Shield,
  Timer,
  Trash2,
} from "lucide-react";
import type { HabitSevenDayPoint } from "@/lib/habit-metrics";
import type { GeneratedDailyQuest } from "@/lib/daily-quest";
import {
  DailyQuestCard,
  type DailyQuestStatusValue,
} from "@/components/habits/DailyQuestCard";
import {
  HabitGrowthGarden,
  type HeatmapDayItem,
} from "@/components/habits/HabitGrowthGarden";
import type { MemoryForestMonth } from "@/lib/lab-memories";
import { fireCelebration } from "@/lib/celebrate";
import { useLab } from "@/components/lab/LabProvider";
import {
  deleteHabitAction,
  stepHabitLogAction,
} from "@/server/actions/habit.actions";
import {
  HabitFormDrawer,
  type EditableHabitItem,
  type HabitTimeOfDayValue,
  type HabitTypeValue,
} from "@/components/habits/HabitFormDrawer";
import {
  FocusTimerModal,
  type FocusOptionItem,
} from "@/components/lumo/FocusTimerModal";
import { triggerHaptic } from "@/lib/haptics";
import { toast } from "@/components/ui/Toast";

export interface HabitCardItem {
  id: string;
  title: string;
  description: string | null;
  habitType: HabitTypeValue;
  targetCount: number;
  unitLabel: string | null;
  timeOfDay: HabitTimeOfDayValue;
  allowQuestModifier: boolean;
  currentCount: number;
  isCompleted: boolean;
  weekPoints: HabitSevenDayPoint[];
}

interface HabitListClientProps {
  habits: HabitCardItem[];
  monthlyConsistencyPct: number;
  treeProgressPct: number;
  treeCompletedCount: number;
  treeTargetGoalCount: number;
  monthLabel: string;
  heatmapDays: HeatmapDayItem[];
  memoryForest?: MemoryForestMonth[];
  tasksForFocus: FocusOptionItem[];
  todayDateKey: string;
  dailyQuest: GeneratedDailyQuest;
  dailyQuestStatus: DailyQuestStatusValue;
  dailyQuestBonusXp?: number;
}

function HabitListInner({
  habits,
  monthlyConsistencyPct,
  treeProgressPct,
  treeCompletedCount,
  treeTargetGoalCount,
  monthLabel,
  heatmapDays,
  memoryForest = [],
  tasksForFocus,
  todayDateKey,
  dailyQuest,
  dailyQuestStatus,
  dailyQuestBonusXp,
}: HabitListClientProps) {
  const { playSfx } = useLab();
  const searchParams = useSearchParams();
  const [timeFilter, setTimeFilter] = useState<"ALL" | "MORNING" | "EVENING">(
    "ALL"
  );
  const [waterPulseKey, setWaterPulseKey] = useState(0);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editingHabit, setEditingHabit] = useState<EditableHabitItem | null>(
    null
  );
  const [drawerKey, setDrawerKey] = useState(0);

  const [focusOpen, setFocusOpen] = useState(searchParams.get("focus") === "1");
  const [focusHabitId, setFocusHabitId] = useState<string | null>(null);
  const [focusTaskId, setFocusTaskId] = useState<string | null>(null);
  const [focusKey, setFocusKey] = useState(0);

  const [isPending, startTransition] = useTransition();

  // Rapid-tap responsive local overrides + per-habit serialized action queues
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

  const filteredHabits = useMemo(() => {
    if (timeFilter === "ALL") return effectiveHabits;
    return effectiveHabits.filter(
      (h) => h.timeOfDay === timeFilter || h.timeOfDay === "ANYTIME"
    );
  }, [effectiveHabits, timeFilter]);

  function handleStep(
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

    // Immediate tactile feedback (allows rapid +1/+1/+1 or -1/-1 without UI lock)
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

    // Track in-flight count and serialize server mutations per habit to prevent race overwrites
    const nextPendingCount = (pendingOpsRef.current.get(habitId) ?? 0) + 1;
    pendingOpsRef.current.set(habitId, nextPendingCount);

    const prevChain = actionQueuesRef.current.get(habitId) ?? Promise.resolve();
    const nextChain = prevChain
      .catch(() => {})
      .then(async () => {
        const res = await stepHabitLogAction({
          habitId,
          dateKey: todayDateKey,
          action,
        });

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
          const syncedCount = res.data.currentCount;
          localCountsRef.current = {
            ...localCountsRef.current,
            [habitId]: syncedCount,
          };
          setLocalCounts(localCountsRef.current);
        }

        if (res.data?.isCompleted && nextCompleted && !wasCompleted) {
          setWaterPulseKey((k) => k + 1);
          const allNowCompleted =
            habits.length > 0 &&
            habits.every(
              (h) =>
                h.id === habitId ||
                (localCountsRef.current[h.id] ?? h.currentCount) >= h.targetCount
            );
          if (res.data.leveledUp) {
            playSfx("levelUp");
            void fireCelebration("level_up");
            toast.success("Naik level! Habit selesai (+10 XP)!");
          } else if (allNowCompleted) {
            void fireCelebration("habit_all");
            toast.success("Semua habit hari ini beres! +10 XP");
          } else {
            toast.success("+10 XP · Habit selesai!");
          }
        }
      });

    actionQueuesRef.current.set(habitId, nextChain);
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteHabitAction(id);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  function openNewHabit() {
    setEditingHabit(null);
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  }

  function openEditHabit(habit: HabitCardItem) {
    setEditingHabit({
      id: habit.id,
      title: habit.title,
      description: habit.description,
      habitType: habit.habitType,
      targetCount: habit.targetCount,
      unitLabel: habit.unitLabel,
      timeOfDay: habit.timeOfDay,
      allowQuestModifier: habit.allowQuestModifier,
    });
    setDrawerKey((k) => k + 1);
    setDrawerOpen(true);
  }

  function openFocus(habitId: string | null, taskId: string | null = null) {
    setFocusHabitId(habitId);
    setFocusTaskId(taskId);
    setFocusKey((k) => k + 1);
    setFocusOpen(true);
  }

  return (
    <div className="space-y-3">
      {/* Daily Quest / Event Harian (0-token deterministic) */}
      <DailyQuestCard
        quest={dailyQuest}
        status={dailyQuestStatus}
        claimedBonusXp={dailyQuestBonusXp}
        todayDateKey={todayDateKey}
        onStartTaskFocus={(taskId) => openFocus(null, taskId)}
      />

      {/* Full-Width Filter Tabs (sliding pill) */}
      <div className="grid grid-cols-3 w-full rounded-2xl bg-surface-container p-1 gap-1">
        {(
          [
            { id: "ALL", label: "Semua" },
            { id: "MORNING", label: "Pagi" },
            { id: "EVENING", label: "Malam" },
          ] as const
        ).map((tab) => {
          const active = timeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setTimeFilter(tab.id)}
              className={`relative min-h-[44px] px-3 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                active ? "text-primary" : "text-ink-secondary hover:text-ink"
              }`}
            >
              {active && (
                <m.span
                  layoutId="habit-time-pill"
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-card shadow-xs"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Full-Width Action Buttons (avoid duplicate + button when list empty) */}
      <div
        className={`grid w-full gap-2.5 ${
          filteredHabits.length > 0 ? "grid-cols-2" : "grid-cols-1"
        }`}
      >
        <button
          type="button"
          onClick={() => openFocus(null)}
          className="min-h-[44px] px-3.5 rounded-2xl border border-edge bg-card hover:bg-surface-container-low text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Timer className="h-4 w-4 text-primary shrink-0" />
          <span>Mode Fokus</span>
        </button>

        {filteredHabits.length > 0 && (
          <button
            type="button"
            onClick={openNewHabit}
            className="min-h-[44px] px-4 rounded-2xl bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Habit Baru</span>
          </button>
        )}
      </div>

      {/* Habit List */}
      {filteredHabits.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-edge bg-card/60 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-ink-secondary">
            Belum ada habit di filter ini. Mulai dari kebiasaan kecil yang ringan.
          </p>
          <button
            type="button"
            onClick={openNewHabit}
            className="min-h-[44px] px-4 rounded-full bg-surface-container hover:bg-surface-container-low text-xs font-semibold text-primary cursor-pointer"
          >
            + Tambah Habit Pertama
          </button>
        </div>
      ) : (
        <ul className="space-y-3">
          {filteredHabits.map((habit) => (
            <li
              key={habit.id}
              className="rounded-3xl border border-edge bg-card p-4 shadow-xs space-y-3"
            >
              <div className="flex items-center justify-between gap-2.5">
                {habit.habitType === "BOOLEAN" ? (
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => handleStep(habit.id, "TOGGLE")}
                    className="min-h-[44px] min-w-0 flex-1 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <span
                      className={`h-6 w-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        habit.isCompleted
                          ? "bg-success border-success text-primary-foreground"
                          : "border-edge bg-surface-container-low text-transparent"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={`text-sm font-semibold truncate ${
                          habit.isCompleted
                            ? "line-through text-ink-muted"
                            : "text-ink"
                        }`}
                      >
                        {habit.title}
                      </p>
                      {habit.description && (
                        <p className="text-xs text-ink-muted truncate">
                          {habit.description}
                        </p>
                      )}
                    </div>
                  </button>
                ) : (
                  <div className="w-full space-y-2">
                    <div className="flex items-center justify-between gap-2.5">
                      <div className="min-w-0 flex-1">
                        <p
                          className={`text-sm font-semibold truncate ${
                            habit.isCompleted
                              ? "line-through text-ink-muted"
                              : "text-ink"
                          }`}
                        >
                          {habit.title}
                        </p>
                        <p className="text-xs font-medium text-ink-secondary tabular-nums truncate">
                          {habit.currentCount} / {habit.targetCount}
                          {habit.unitLabel ? ` ${habit.unitLabel}` : ""}
                          {!habit.allowQuestModifier && (
                            <span className="text-ink-muted"> · Tetap</span>
                          )}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <m.button
                          type="button"
                          data-sfx="custom"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => handleStep(habit.id, "DECREMENT")}
                          disabled={habit.currentCount <= 0}
                          aria-label={`Kurangi ${habit.title}`}
                          className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-surface-container-low hover:bg-surface-container flex items-center justify-center text-ink-secondary disabled:opacity-40 cursor-pointer"
                        >
                          <Minus className="h-4 w-4" />
                        </m.button>
                        <m.button
                          type="button"
                          data-sfx="custom"
                          whileTap={{ scale: 0.92 }}
                          onClick={() => handleStep(habit.id, "INCREMENT")}
                          disabled={habit.currentCount >= habit.targetCount}
                          aria-label={`Tambah ${habit.title}`}
                          className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center cursor-pointer disabled:opacity-45 ${
                            habit.isCompleted
                              ? "bg-success text-primary-foreground"
                              : "bg-primary text-primary-foreground hover:bg-primary-hover"
                          }`}
                        >
                          {habit.isCompleted ? (
                            <Check className="h-4 w-4" />
                          ) : (
                            <Plus className="h-4 w-4" />
                          )}
                        </m.button>
                      </div>
                    </div>

                    {/* Thin Counter Progress Bar */}
                    <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          habit.isCompleted ? "bg-success" : "bg-primary"
                        }`}
                        style={{
                          width: `${Math.min(
                            100,
                            Math.round(
                              (habit.currentCount /
                                Math.max(1, habit.targetCount)) *
                                100
                            )
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* 7-Day History Dots + Quick Actions */}
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-edge/60">
                <div className="flex items-center gap-1.5 min-w-0 flex-1">
                  {habit.weekPoints.map((pt) => (
                    <div
                      key={pt.dateKey}
                      className="flex flex-col items-center gap-1"
                      title={`${pt.shortLabel} (${pt.dateKey}): ${pt.status}`}
                    >
                      <span
                        className={`h-2.5 w-2.5 rounded-full flex items-center justify-center ${
                          pt.status === "COMPLETED"
                            ? "bg-success"
                            : pt.status === "SHIELDED"
                            ? "bg-accent-amber"
                            : pt.status === "MISSED"
                            ? "bg-edge"
                            : "bg-surface-container"
                        }`}
                      >
                        {pt.status === "SHIELDED" && (
                          <Shield className="h-2 w-2 text-primary-foreground" />
                        )}
                      </span>
                      <span className="text-[10px] text-ink-muted">
                        {pt.shortLabel.slice(0, 1)}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => openFocus(habit.id)}
                    aria-label={`Fokus untuk ${habit.title}`}
                    className="min-h-[44px] px-2.5 rounded-xl text-xs font-semibold text-primary hover:bg-primary/10 flex items-center gap-1 cursor-pointer"
                  >
                    <Timer className="h-3.5 w-3.5 shrink-0" />
                    <span>Fokus</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditHabit(habit)}
                    aria-label={`Edit ${habit.title}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(habit.id)}
                    disabled={isPending}
                    aria-label={`Hapus ${habit.title}`}
                    className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Taman Cahaya & Peta Bulan Ini (replaces flat weekly bars) */}
      <HabitGrowthGarden
        monthlyConsistencyPct={monthlyConsistencyPct}
        treeProgressPct={treeProgressPct}
        treeCompletedCount={treeCompletedCount}
        treeTargetGoalCount={treeTargetGoalCount}
        monthLabel={monthLabel}
        heatmapDays={heatmapDays}
        waterPulseKey={waterPulseKey}
        memoryForest={memoryForest}
      />

      <HabitFormDrawer
        key={drawerKey}
        isOpen={drawerOpen}
        editingHabit={editingHabit}
        onClose={() => setDrawerOpen(false)}
      />

      <FocusTimerModal
        key={focusKey}
        isOpen={focusOpen}
        habits={habits.map((h) => ({ id: h.id, title: h.title }))}
        tasks={tasksForFocus}
        initialHabitId={focusHabitId}
        initialTaskId={focusTaskId}
        onClose={() => setFocusOpen(false)}
      />
    </div>
  );
}

export function HabitListClient(props: HabitListClientProps) {
  return (
    <Suspense fallback={null}>
      <HabitListInner {...props} />
    </Suspense>
  );
}
