"use client";

import { useState, useTransition } from "react";
import { X } from "lucide-react";
import {
  createHabitAction,
  updateHabitAction,
} from "@/server/actions/habit.actions";
import { toast } from "@/components/ui/Toast";

export type HabitTypeValue = "BOOLEAN" | "COUNTER";
export type HabitTimeOfDayValue = "ANYTIME" | "MORNING" | "EVENING";

export interface EditableHabitItem {
  id: string;
  title: string;
  description: string | null;
  habitType: HabitTypeValue;
  targetCount: number;
  unitLabel: string | null;
  timeOfDay: HabitTimeOfDayValue;
}

interface HabitFormDrawerProps {
  isOpen: boolean;
  editingHabit: EditableHabitItem | null;
  onClose: () => void;
}

export function HabitFormDrawer({
  isOpen,
  editingHabit,
  onClose,
}: HabitFormDrawerProps) {
  const [isPending, startTransition] = useTransition();

  const [title, setTitle] = useState(editingHabit?.title ?? "");
  const [description, setDescription] = useState(
    editingHabit?.description ?? ""
  );
  const [habitType, setHabitType] = useState<HabitTypeValue>(
    editingHabit?.habitType ?? "BOOLEAN"
  );
  const [targetCount, setTargetCount] = useState(
    String(editingHabit?.targetCount ?? 6)
  );
  const [unitLabel, setUnitLabel] = useState(
    editingHabit?.unitLabel ?? "gelas"
  );
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDayValue>(
    editingHabit?.timeOfDay ?? "ANYTIME"
  );

  if (!isOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Judul habit wajib diisi.");
      return;
    }

    const parsedTarget =
      habitType === "BOOLEAN" ? 1 : Math.max(1, Number(targetCount) || 1);

    startTransition(async () => {
      const payload = {
        ...(editingHabit ? { id: editingHabit.id } : {}),
        title: title.trim(),
        description: description.trim() || null,
        habitType,
        targetCount: parsedTarget,
        unitLabel: habitType === "COUNTER" ? unitLabel.trim() || null : null,
        timeOfDay,
      };

      const res = editingHabit
        ? await updateHabitAction(payload)
        : await createHabitAction(payload);

      if (res.success) {
        toast.success(res.message);
        onClose();
      } else {
        toast.error(res.message);
      }
    });
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={editingHabit ? "Edit Habit" : "Tambah Habit Baru"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-edge bg-card px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-ink">
            {editingHabit ? "Edit Habit" : "Tambah Habit Baru"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup form habit"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-1">
          <label className="text-xs font-medium text-ink-secondary">
            Nama Kebiasaan
          </label>
          <input
            type="text"
            required
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Contoh: Minum Air / Belajar 30 Menit"
            className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
          />
        </div>

        {/* Habit Type */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink-secondary">Tipe Pelacakan</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setHabitType("BOOLEAN")}
              className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                habitType === "BOOLEAN"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink-secondary"
              }`}
            >
              Checklist Ya/Tidak
            </button>
            <button
              type="button"
              onClick={() => setHabitType("COUNTER")}
              className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                habitType === "COUNTER"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink-secondary"
              }`}
            >
              Target Angka
            </button>
          </div>
        </div>

        {habitType === "COUNTER" && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Target Harian
              </label>
              <input
                type="number"
                min={1}
                max={100}
                value={targetCount}
                onChange={(e) => setTargetCount(e.target.value)}
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink tabular-nums"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Satuan (opsional)
              </label>
              <input
                type="text"
                maxLength={20}
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="gelas / menit"
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
              />
            </div>
          </div>
        )}

        {/* Time of Day */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink-secondary">Waktu Rutinitas</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { value: "ANYTIME", label: "Kapan Saja" },
                { value: "MORNING", label: "Pagi" },
                { value: "EVENING", label: "Malam" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTimeOfDay(opt.value)}
                className={`min-h-[44px] rounded-xl border text-xs font-semibold cursor-pointer ${
                  timeOfDay === opt.value
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-edge bg-surface-container-low text-ink-secondary"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <input
          type="text"
          maxLength={200}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Catatan singkat (opsional)"
          className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
        />

        <button
          type="submit"
          disabled={isPending}
          className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Menyimpan..." : "Simpan Habit"}
        </button>
      </form>
    </div>
  );
}
