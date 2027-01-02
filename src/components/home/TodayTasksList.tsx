"use client";

import { useTransition } from "react";
import { CalendarArrowUp, Check } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import {
  rescheduleTaskTomorrowAction,
  restoreTaskDueDateAction,
  toggleTaskCompleteAction,
} from "@/server/actions/academic.actions";
import { triggerHaptic } from "@/lib/haptics";
import { toast } from "@/components/ui/Toast";

export interface TodayTaskCardItem {
  id: string;
  title: string;
  taskTypeLabel: string;
  subjectName: string;
  dueLabel: string;
}

interface TodayTasksListProps {
  tasks: TodayTaskCardItem[];
}

export function TodayTasksList({ tasks }: TodayTasksListProps) {
  const { playSfx } = useLab();
  const [isPending, startTransition] = useTransition();

  function handleComplete(task: TodayTaskCardItem) {
    playSfx("complete");
    startTransition(async () => {
      const res = await toggleTaskCompleteAction(task.id);
      if (res.success && res.data) {
        triggerHaptic("success");
        toast.success(res.message, undefined, 6000, {
          label: "Urungkan",
          onClick: () => {
            playSfx("habitUndo");
            void toggleTaskCompleteAction(task.id).then((undoRes) => {
              if (undoRes.success) toast.info("Tugas dikembalikan ke daftar aktif.");
              else toast.error(undoRes.message);
            });
          },
        });
      } else {
        toast.error(res.message);
      }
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
            playSfx("habitUndo");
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

  if (tasks.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-edge p-4 text-center">
        <p className="text-xs text-ink-secondary">
          Belum ada tugas aktif. Aman!
        </p>
      </div>
    );
  }

  return (
    <ul className="space-y-2">
      {tasks.map((task) => (
        <li
          key={task.id}
          className="rounded-2xl border border-edge bg-surface-container-low/70 p-2.5 flex items-center gap-2"
        >
          <button
            type="button"
            data-sfx="custom"
            onClick={() => handleComplete(task)}
            disabled={isPending}
            aria-label={`Tandai ${task.title} selesai`}
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center shrink-0 cursor-pointer group disabled:opacity-50"
          >
            <span className="h-5 w-5 rounded-full border border-edge bg-card group-hover:border-success group-hover:bg-success/10 flex items-center justify-center transition-colors">
              <Check className="h-3 w-3 text-transparent group-hover:text-success transition-colors" />
            </span>
          </button>

          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-sm font-medium text-ink line-clamp-2">
              {task.title}
            </p>
            <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs text-ink-secondary tabular-nums">
              <span className="font-medium text-primary truncate">
                {task.taskTypeLabel}
              </span>
              <span aria-hidden="true">•</span>
              <span className="truncate">{task.subjectName}</span>
              <span aria-hidden="true">•</span>
              <span className="shrink-0">{task.dueLabel}</span>
            </div>
          </div>

          <button
            type="button"
            data-sfx="custom"
            onClick={() => handleReschedule(task.id)}
            disabled={isPending}
            aria-label={`Geser ${task.title} ke besok`}
            title="Geser ke besok"
            className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-primary hover:bg-surface-container transition-colors cursor-pointer shrink-0 disabled:opacity-50"
          >
            <CalendarArrowUp className="h-4 w-4 shrink-0" />
          </button>
        </li>
      ))}
    </ul>
  );
}
