"use client";

import { useMemo, useState, useTransition } from "react";
import {
  CalendarArrowUp,
  Check,
  Pencil,
  Pin,
  Plus,
  RotateCcw,
  Trash2,
} from "lucide-react";
import {
  deleteTaskAction,
  rescheduleTaskTomorrowAction,
  restoreTaskDueDateAction,
  toggleTaskCompleteAction,
  toggleTaskPinAction,
} from "@/server/actions/academic.actions";
import { toast } from "@/components/ui/Toast";

export type TaskTypeValue =
  | "PR_BIASA"
  | "TUGAS_SENDIRI"
  | "TUGAS_KELOMPOK"
  | "ULANGAN_UJIAN";

export interface TaskCardItem {
  id: string;
  title: string;
  notes: string | null;
  taskType: TaskTypeValue;
  dueDateIso: string;
  dueDateLocal: string;
  dueDateShortLabel: string;
  isPinned: boolean;
  isCompleted: boolean;
  escalateH3: boolean;
  subjectId: string | null;
  subjectName: string | null;
  subjectColor: string | null;
}

export interface SubjectChipItem {
  id: string;
  name: string;
  colorTag: string;
}

interface TaskMemoGridProps {
  tasks: TaskCardItem[];
  subjects: SubjectChipItem[];
  onCreateTask: () => void;
  onEditTask: (task: TaskCardItem) => void;
}

const TASK_TYPE_LABEL: Record<TaskTypeValue, string> = {
  PR_BIASA: "PR Biasa",
  TUGAS_SENDIRI: "Tugas Sendiri",
  TUGAS_KELOMPOK: "Kelompok",
  ULANGAN_UJIAN: "Ulangan",
};

export function TaskMemoGrid({
  tasks,
  subjects,
  onCreateTask,
  onEditTask,
}: TaskMemoGridProps) {
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "COMPLETED">(
    "ACTIVE"
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    null
  );
  const [stampingId, setStampingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const { activeCount, completedCount, subjectCounts, filteredTasks } =
    useMemo(() => {
      const activeList = tasks.filter((t) => !t.isCompleted);
      const completedList = tasks.filter((t) => t.isCompleted);
      const baseList =
        statusFilter === "ACTIVE" ? activeList : completedList;

      const counts = new Map<string, number>();
      for (const task of baseList) {
        if (task.subjectId) {
          counts.set(task.subjectId, (counts.get(task.subjectId) ?? 0) + 1);
        }
      }

      const filtered = (
        selectedSubjectId
          ? baseList.filter((t) => t.subjectId === selectedSubjectId)
          : baseList
      )
        .slice()
        .sort((a, b) => {
          if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
          return a.dueDateIso.localeCompare(b.dueDateIso);
        });

      return {
        activeCount: activeList.length,
        completedCount: completedList.length,
        subjectCounts: counts,
        filteredTasks: filtered,
      };
    }, [tasks, statusFilter, selectedSubjectId]);

  function handleComplete(task: TaskCardItem) {
    if (!task.isCompleted) {
      setStampingId(task.id);
    }

    startTransition(async () => {
      if (!task.isCompleted) {
        await new Promise((resolve) => setTimeout(resolve, 380));
      }
      const res = await toggleTaskCompleteAction(task.id);
      setStampingId(null);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handlePin(taskId: string) {
    startTransition(async () => {
      const res = await toggleTaskPinAction(taskId);
      if (!res.success) toast.error(res.message);
    });
  }

  function handleDelete(taskId: string) {
    startTransition(async () => {
      const res = await deleteTaskAction(taskId);
      if (res.success) {
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleReschedule(taskId: string) {
    startTransition(async () => {
      const res = await rescheduleTaskTomorrowAction(taskId);
      if (res.success && res.data) {
        const prevDue = res.data.previousDueDate;
        toast.success(res.message, undefined, 6000, {
          label: "Urungkan",
          onClick: () => {
            void restoreTaskDueDateAction(taskId, prevDue).then((undoRes) => {
              if (undoRes.success) toast.info(undoRes.message);
              else toast.error(undoRes.message);
            });
          },
        });
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <section className="space-y-4">
      {/* Status Tabs & Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex rounded-2xl bg-surface-container p-1 gap-1">
          <button
            type="button"
            onClick={() => setStatusFilter("ACTIVE")}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
              statusFilter === "ACTIVE"
                ? "bg-card text-primary shadow-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Belum Selesai ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setStatusFilter("COMPLETED")}
            className={`min-h-[44px] px-3.5 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
              statusFilter === "COMPLETED"
                ? "bg-card text-primary shadow-xs"
                : "text-ink-secondary hover:text-ink"
            }`}
          >
            Selesai ({completedCount})
          </button>
        </div>

        {(filteredTasks.length > 0 || statusFilter === "COMPLETED") && (
          <button
            type="button"
            onClick={onCreateTask}
            className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Tugas Baru</span>
          </button>
        )}
      </div>

      {/* Subject Filter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1 pr-4">
        <button
          type="button"
          onClick={() => setSelectedSubjectId(null)}
          className={`min-h-[44px] px-3.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
            selectedSubjectId === null
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-card text-ink-secondary hover:text-ink"
          }`}
        >
          Semua ({statusFilter === "ACTIVE" ? activeCount : completedCount})
        </button>

        {subjects.map((subject) => {
          const count = subjectCounts.get(subject.id) ?? 0;
          const isSelected = selectedSubjectId === subject.id;
          return (
            <button
              key={subject.id}
              type="button"
              onClick={() =>
                setSelectedSubjectId(isSelected ? null : subject.id)
              }
              className={`min-h-[44px] px-3.5 rounded-full border text-xs font-medium whitespace-nowrap shrink-0 tabular-nums flex items-center gap-1.5 transition-colors cursor-pointer ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              <span
                className="h-2 w-2 rounded-full shrink-0"
                style={{
                  backgroundColor: isSelected ? "currentColor" : subject.colorTag,
                }}
              />
              <span>
                {subject.name} ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* 2-Column Tactile Memo-Slip Grid */}
      {filteredTasks.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-edge bg-card/60 p-8 text-center space-y-2">
          <p className="text-sm font-medium text-ink-secondary">
            {statusFilter === "ACTIVE"
              ? "Tidak ada tugas aktif pada filter ini."
              : "Belum ada tugas yang diselesaikan."}
          </p>
          {statusFilter === "ACTIVE" && (
            <button
              type="button"
              onClick={onCreateTask}
              className="min-h-[44px] px-4 rounded-full bg-surface-container hover:bg-surface-container-low text-xs font-semibold text-primary cursor-pointer"
            >
              + Tambah Tugas Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {filteredTasks.map((task) => {
            const isStamping = stampingId === task.id;
            const isUrgentType =
              task.taskType === "ULANGAN_UJIAN" ||
              task.taskType === "TUGAS_KELOMPOK";

            return (
              <article
                key={task.id}
                className={`relative rounded-2xl border bg-card p-3.5 shadow-xs flex flex-col justify-between gap-3 transition-all ${
                  task.isPinned ? "border-primary/45" : "border-edge"
                }`}
              >
                {/* BERES Stamp Animation Overlay */}
                {isStamping && (
                  <div className="absolute inset-0 z-10 rounded-2xl bg-card/85 backdrop-blur-xs flex items-center justify-center">
                    <span className="-rotate-12 border-2 border-success text-success px-3 py-1 rounded-xl text-sm font-extrabold tracking-widest uppercase">
                      BERES
                    </span>
                  </div>
                )}

                <div className="space-y-2">
                  {/* Top Badges & Pin */}
                  <div className="flex items-start justify-between gap-1">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap ${
                        isUrgentType
                          ? "bg-primary/15 text-primary"
                          : "bg-surface-container text-ink-secondary"
                      }`}
                    >
                      {TASK_TYPE_LABEL[task.taskType]}
                    </span>

                    <button
                      type="button"
                      onClick={() => handlePin(task.id)}
                      disabled={isPending}
                      aria-label={
                        task.isPinned ? "Lepas sematan" : "Sematkan tugas"
                      }
                      className={`min-h-[44px] min-w-[44px] -mt-2 -mr-2 rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                        task.isPinned
                          ? "text-primary"
                          : "text-ink-muted hover:text-ink-secondary"
                      }`}
                    >
                      <Pin className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Title */}
                  <h3
                    className={`text-sm font-semibold leading-snug line-clamp-2 ${
                      task.isCompleted
                        ? "line-through text-ink-muted"
                        : "text-ink"
                    }`}
                  >
                    {task.title}
                  </h3>

                  {/* 375px-Safe Metadata Row */}
                  <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-[11px] text-ink-secondary tabular-nums">
                    <span className="truncate">
                      {task.subjectName ?? "Umum"}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span className="shrink-0">{task.dueDateShortLabel}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-1 pt-1 border-t border-edge/60">
                  <button
                    type="button"
                    onClick={() => handleComplete(task)}
                    disabled={isPending}
                    className={`min-h-[44px] px-2.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50 ${
                      task.isCompleted
                        ? "text-ink-secondary hover:bg-surface-container-low"
                        : "text-success hover:bg-success/10"
                    }`}
                  >
                    {task.isCompleted ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
                        <span>Batal</span>
                      </>
                    ) : (
                      <>
                        <Check className="h-3.5 w-3.5 shrink-0" />
                        <span>Selesai</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center">
                    {!task.isCompleted && (
                      <button
                        type="button"
                        onClick={() => handleReschedule(task.id)}
                        disabled={isPending}
                        aria-label="Geser ke besok"
                        title="Geser ke besok"
                        className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-primary cursor-pointer disabled:opacity-50"
                      >
                        <CalendarArrowUp className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onEditTask(task)}
                      aria-label="Edit tugas"
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(task.id)}
                      disabled={isPending}
                      aria-label="Hapus tugas"
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
