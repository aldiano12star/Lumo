"use client";

import { useMemo, useState, useTransition } from "react";
import { CalendarClock, Pin, Trash2 } from "lucide-react";
import { CenterModal } from "@/components/ui/CenterModal";
import {
  getNextSubjectOccurrence,
  type ScheduleForSuggestion,
} from "@/lib/academic-helpers";
import { getWibDateKey } from "@/lib/date-wib";
import {
  deleteTaskAction,
  upsertTaskAction,
} from "@/server/actions/academic.actions";
import { toast } from "@/components/ui/Toast";
import type {
  SubjectChipItem,
  TaskCardItem,
  TaskTypeValue,
} from "@/components/tasks/TaskMemoGrid";

interface TaskFormDrawerProps {
  isOpen: boolean;
  editingTask: TaskCardItem | null;
  subjects: SubjectChipItem[];
  schedules: ScheduleForSuggestion[];
  onClose: () => void;
}

const TASK_TYPE_OPTIONS: Array<{ value: TaskTypeValue; label: string }> = [
  { value: "PR_BIASA", label: "PR Biasa" },
  { value: "TUGAS_SENDIRI", label: "Tugas Sendiri" },
  { value: "TUGAS_KELOMPOK", label: "Tugas Kelompok" },
  { value: "ULANGAN_UJIAN", label: "Ulangan / Ujian" },
];

function getDefaultDueDateLocal(): string {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
  return `${getWibDateKey(tomorrow)}T07:00`;
}

export function TaskFormDrawer({
  isOpen,
  editingTask,
  subjects,
  schedules,
  onClose,
}: TaskFormDrawerProps) {
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(editingTask?.title ?? "");
  const [notes, setNotes] = useState(editingTask?.notes ?? "");
  const [taskType, setTaskType] = useState<TaskTypeValue>(
    editingTask?.taskType ?? "PR_BIASA"
  );
  const [subjectId, setSubjectId] = useState<string>(
    editingTask?.subjectId ?? ""
  );
  const [dueDateLocal, setDueDateLocal] = useState<string>(
    editingTask?.dueDateLocal ?? getDefaultDueDateLocal()
  );
  const [isPinned, setIsPinned] = useState<boolean>(
    editingTask?.isPinned ?? false
  );
  const [escalateH3, setEscalateH3] = useState<boolean>(
    editingTask?.escalateH3 ?? false
  );

  const isEscalateForced =
    taskType === "ULANGAN_UJIAN" || taskType === "TUGAS_KELOMPOK";

  const suggestion = useMemo(() => {
    if (!subjectId) return null;
    return getNextSubjectOccurrence(subjectId, schedules);
  }, [subjectId, schedules]);

  if (!isOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Judul tugas wajib diisi.");
      return;
    }

    const parsedDate = new Date(`${dueDateLocal}:00+07:00`);
    if (Number.isNaN(parsedDate.getTime())) {
      toast.error("Format tenggat tidak valid.");
      return;
    }

    startTransition(async () => {
      const res = await upsertTaskAction({
        ...(editingTask ? { id: editingTask.id } : {}),
        title: title.trim(),
        notes: notes.trim() || null,
        taskType,
        dueDate: parsedDate,
        subjectId: subjectId || null,
        isPinned,
        escalateH3: isEscalateForced ? true : escalateH3,
      });

      if (res.success) {
        toast.success(res.message);
        onClose();
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDelete() {
    if (!editingTask) return;
    startTransition(async () => {
      const res = await deleteTaskAction(editingTask.id);
      if (res.success) {
        toast.success(res.message);
        onClose();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <CenterModal
      isOpen={isOpen}
      title={editingTask ? "Edit Tugas" : "Tambah Tugas Baru"}
      onClose={onClose}
      closeLabel="Tutup form tugas"
      footer={
        <div className="flex items-center gap-2">
          {editingTask && (
            <button
              type="button"
              onClick={handleDelete}
              disabled={isPending}
              aria-label="Hapus tugas"
              className="min-h-[46px] px-4 rounded-full border border-danger/40 text-danger hover:bg-danger/10 font-semibold text-xs flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer shrink-0"
            >
              <Trash2 className="h-4 w-4 shrink-0" />
              <span>Hapus</span>
            </button>
          )}
          <button
            type="submit"
            form="task-form-modal"
            disabled={isPending}
            className="flex-1 min-h-[46px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm transition-colors disabled:opacity-50 cursor-pointer"
          >
            {isPending ? "Menyimpan..." : "Simpan Tugas"}
          </button>
        </div>
      }
    >
      <form id="task-form-modal" onSubmit={handleSubmit} className="space-y-3.5">

        {/* Title */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-secondary">
            Judul Tugas
          </label>
          <input
            type="text"
            required
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: PR Kimia Bab 4 Hal 52"
            className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary"
          />
        </div>

        {/* Subject Selector + 1-Tap Deadline Suggestion */}
        <div className="space-y-2">
          <label className="text-xs font-medium text-ink-secondary">
            Mata Pelajaran
          </label>
          <select
            value={subjectId}
            onChange={(e) => setSubjectId(e.target.value)}
            className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink focus:outline-none focus:border-primary"
          >
            <option value="">Umum / Tanpa Mapel</option>
            {subjects.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>

          {suggestion && (
            <button
              type="button"
              onClick={() => setDueDateLocal(suggestion.dateTimeLocalValue)}
              className="min-h-[44px] w-full px-3.5 rounded-2xl border border-primary/35 bg-primary/10 text-primary text-xs font-semibold flex items-center gap-2 hover:bg-primary/15 transition-colors cursor-pointer"
            >
              <CalendarClock className="h-4 w-4 shrink-0" />
              <span className="truncate">
                Saran pertemuan berikutnya: {suggestion.label}
              </span>
            </button>
          )}
        </div>

        {/* Due Date WIB */}
        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-secondary">
            Tenggat Waktu (WIB)
          </label>
          <input
            type="datetime-local"
            required
            value={dueDateLocal}
            onChange={(e) => setDueDateLocal(e.target.value)}
            className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums focus:outline-none focus:border-primary"
          />
        </div>

        {/* Task Type */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink-secondary">Jenis Tugas</p>
          <div className="grid grid-cols-2 gap-2">
            {TASK_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTaskType(opt.value)}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  taskType === opt.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Switches: Pin & H-3 Escalation */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setIsPinned((p) => !p)}
            className={`min-h-[44px] px-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
              isPinned
                ? "border-primary bg-primary/10 text-primary"
                : "border-edge bg-surface-container-low text-ink-secondary"
            }`}
          >
            <span className="flex items-center gap-1.5">
              <Pin className="h-4 w-4" />
              <span>Sematkan di Atas</span>
            </span>
            <span>{isPinned ? "Aktif" : "Mati"}</span>
          </button>

          <button
            type="button"
            disabled={isEscalateForced}
            onClick={() => setEscalateH3((v) => !v)}
            className={`min-h-[44px] px-3.5 rounded-2xl border text-xs font-semibold flex items-center justify-between cursor-pointer disabled:opacity-80 ${
              isEscalateForced || escalateH3
                ? "border-accent-amber bg-accent-amber/10 text-ink"
                : "border-edge bg-surface-container-low text-ink-secondary"
            }`}
          >
            <span>Ingatkan H-3..H-1</span>
            <span>
              {isEscalateForced ? "Otomatis" : escalateH3 ? "Aktif" : "H-1"}
            </span>
          </button>
        </div>

        {/* Notes */}
        <textarea
          rows={2}
          maxLength={1000}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Catatan tambahan (opsional)"
          className="w-full rounded-2xl border border-edge bg-surface-container-low px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:outline-none focus:border-primary resize-none"
        />

      </form>
    </CenterModal>
  );
}
