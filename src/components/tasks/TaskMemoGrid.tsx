"use client";

import { useMemo, useState, useTransition } from "react";
import { m } from "motion/react";
import {
  CalendarArrowUp,
  Check,
  ChevronDown,
  Pin,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { CenterModal } from "@/components/ui/CenterModal";
import { useLab } from "@/components/lab/LabProvider";
import { triggerHaptic } from "@/lib/haptics";
import {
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
  const { playSfx } = useLab();
  const [statusFilter, setStatusFilter] = useState<"ACTIVE" | "COMPLETED">(
    "ACTIVE"
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string | null>(
    null
  );
  const [filterModalOpen, setFilterModalOpen] = useState(false);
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
      playSfx("complete");
      setStampingId(task.id);
    } else {
      playSfx("habitUndo");
    }

    startTransition(async () => {
      if (!task.isCompleted) {
        await new Promise((resolve) => setTimeout(resolve, 380));
      }
      const res = await toggleTaskCompleteAction(task.id);
      setStampingId(null);
      if (res.success) {
        if (!task.isCompleted) triggerHaptic("success");
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handlePin(taskId: string) {
    playSfx("toggle");
    startTransition(async () => {
      const res = await toggleTaskPinAction(taskId);
      if (!res.success) toast.error(res.message);
    });
  }

  function handleReschedule(taskId: string) {
    playSfx("toggle");
    startTransition(async () => {
      const res = await rescheduleTaskTomorrowAction(taskId);
      if (res.success && res.data) {
        triggerHaptic("light");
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

  const selectedSubject = selectedSubjectId
    ? subjects.find((s) => s.id === selectedSubjectId) ?? null
    : null;
  const totalInCurrentStatus =
    statusFilter === "ACTIVE" ? activeCount : completedCount;

  return (
    <section className="space-y-3">
      {/* Full-Width Status Tabs (sliding pill) */}
      <div className="grid grid-cols-2 w-full rounded-2xl bg-surface-container p-1 gap-1">
        <button
          type="button"
          onClick={() => setStatusFilter("ACTIVE")}
          className={`relative min-h-[44px] px-3 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
            statusFilter === "ACTIVE"
              ? "text-primary"
              : "text-ink-secondary hover:text-ink"
          }`}
        >
          {statusFilter === "ACTIVE" && (
            <m.span
              layoutId="task-status-pill"
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-xl bg-card shadow-xs"
              aria-hidden="true"
            />
          )}
          <span className="relative z-10">Belum Selesai ({activeCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setStatusFilter("COMPLETED")}
          className={`relative min-h-[44px] px-3 rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
            statusFilter === "COMPLETED"
              ? "text-primary"
              : "text-ink-secondary hover:text-ink"
          }`}
        >
          {statusFilter === "COMPLETED" && (
            <m.span
              layoutId="task-status-pill"
              transition={{ type: "spring", stiffness: 420, damping: 32 }}
              className="absolute inset-0 rounded-xl bg-card shadow-xs"
              aria-hidden="true"
            />
          )}
          <span className="relative z-10">Selesai ({completedCount})</span>
        </button>
      </div>

      {/* Full-Width Subject Filter Row + Optional Add Button */}
      <div className="flex items-center gap-2 w-full">
        <button
          type="button"
          onClick={() => setSelectedSubjectId(null)}
          className={`min-h-[44px] px-3.5 rounded-2xl border text-xs font-semibold whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer ${
            selectedSubjectId === null
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-card text-ink-secondary hover:text-ink"
          }`}
        >
          Semua ({totalInCurrentStatus})
        </button>

        <div className="flex items-center gap-1 flex-1 min-w-0">
          <button
            type="button"
            onClick={() => setFilterModalOpen(true)}
            className={`min-h-[44px] flex-1 min-w-0 px-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 transition-colors cursor-pointer ${
              selectedSubject
                ? "border-primary bg-primary/10 text-primary"
                : "border-edge bg-card text-ink-secondary hover:text-ink"
            }`}
          >
            <span className="flex items-center gap-1.5 min-w-0 flex-1">
              {selectedSubject ? (
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: selectedSubject.colorTag }}
                />
              ) : (
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
              )}
              <span className="truncate">
                {selectedSubject
                  ? `${selectedSubject.name} (${subjectCounts.get(selectedSubject.id) ?? 0})`
                  : "Pilih Filter"}
              </span>
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 opacity-70" />
          </button>

          {selectedSubject && (
            <button
              type="button"
              onClick={() => setSelectedSubjectId(null)}
              aria-label="Reset filter mapel"
              className="min-h-[44px] min-w-[44px] rounded-2xl border border-edge bg-card flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {(filteredTasks.length > 0 || statusFilter === "COMPLETED") && (
          <button
            type="button"
            onClick={onCreateTask}
            aria-label="Tambah tugas baru"
            className="min-h-[44px] px-3.5 rounded-2xl bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Tugas</span>
          </button>
        )}
      </div>

      {/* Filter Subject CenterModal */}
      <CenterModal
        isOpen={filterModalOpen}
        title="Filter Mata Pelajaran"
        onClose={() => setFilterModalOpen(false)}
        maxWidthClass="max-w-sm"
        bodyClassName="px-4 py-3 space-y-1.5"
      >
        <button
          type="button"
          onClick={() => {
            setSelectedSubjectId(null);
            setFilterModalOpen(false);
          }}
          className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-medium transition-colors cursor-pointer ${
            selectedSubjectId === null
              ? "bg-primary/10 text-primary font-semibold"
              : "hover:bg-surface-container-low text-ink"
          }`}
        >
          <span className="tabular-nums">
            Semua Mapel ({totalInCurrentStatus})
          </span>
          {selectedSubjectId === null && <Check className="h-4 w-4 shrink-0" />}
        </button>

        {subjects.map((subject) => {
          const count = subjectCounts.get(subject.id) ?? 0;
          const isSelected = selectedSubjectId === subject.id;
          return (
            <button
              key={subject.id}
              type="button"
              onClick={() => {
                setSelectedSubjectId(subject.id);
                setFilterModalOpen(false);
              }}
              className={`w-full min-h-[44px] px-3.5 rounded-2xl flex items-center justify-between gap-2 text-sm font-medium transition-colors cursor-pointer ${
                isSelected
                  ? "bg-primary/10 text-primary font-semibold"
                  : "hover:bg-surface-container-low text-ink"
              }`}
            >
              <span className="flex items-center gap-2.5 min-w-0 flex-1">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: subject.colorTag }}
                />
                <span className="truncate">{subject.name}</span>
              </span>
              <span className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-ink-muted tabular-nums">
                  {count}
                </span>
                {isSelected && <Check className="h-4 w-4 text-primary" />}
              </span>
            </button>
          );
        })}
      </CenterModal>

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
              <div
                key={task.id}
                className="relative rounded-2xl overflow-hidden bg-surface-container-low"
              >
                {/* Swipe Action Hints behind card */}
                {!task.isCompleted && (
                  <div
                    aria-hidden="true"
                    className="absolute inset-0 flex items-center justify-between px-3.5 pointer-events-none"
                  >
                    <Check className="h-5 w-5 text-success" />
                    <CalendarArrowUp className="h-5 w-5 text-primary" />
                  </div>
                )}

                <m.article
                  drag={task.isCompleted ? false : "x"}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.35}
                  onDragEnd={(_, info) => {
                    if (task.isCompleted || isPending) return;
                    if (info.offset.x > 80) {
                      handleComplete(task);
                    } else if (info.offset.x < -80) {
                      handleReschedule(task.id);
                    }
                  }}
                  style={{ touchAction: "pan-y" }}
                  className={`relative rounded-2xl border bg-card p-3.5 shadow-xs flex flex-col justify-between gap-3 h-full transition-colors ${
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
                      data-sfx="custom"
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

                  {/* Title + Metadata (tap to edit or delete) */}
                  <button
                    type="button"
                    onClick={() => onEditTask(task)}
                    className="w-full text-left space-y-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
                    aria-label={`Edit tugas ${task.title}`}
                  >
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
                  </button>
                </div>

                {/* Clean 2-slot Card Actions (tap body to edit/delete) */}
                <div className="flex items-center justify-between gap-1 pt-1 border-t border-edge/60">
                  <button
                    type="button"
                    data-sfx="custom"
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

                  {!task.isCompleted && (
                    <button
                      type="button"
                      data-sfx="custom"
                      onClick={() => handleReschedule(task.id)}
                      disabled={isPending}
                      aria-label="Geser ke besok"
                      title="Geser ke besok"
                      className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-primary cursor-pointer disabled:opacity-50"
                    >
                      <CalendarArrowUp className="h-4 w-4" />
                    </button>
                  )}
                </div>
                </m.article>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
