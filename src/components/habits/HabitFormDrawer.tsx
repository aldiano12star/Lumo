"use client";

import { useState, useTransition } from "react";
import { CenterModal } from "@/components/ui/CenterModal";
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
    <CenterModal
      isOpen={isOpen}
      title={editingHabit ? "Edit Habit" : "Tambah Habit Baru"}
      onClose={onClose}
      closeLabel="Tutup form habit"
      footer={
        <button
          type="submit"
          form="habit-form-modal"
          disabled={isPending}
          className="w-full min-h-[46px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
        >
          {isPending ? "Menyimpan..." : "Simpan Habit"}
        </button>
      }
    >
      <form id="habit-form-modal" onSubmit={handleSubmit} className="space-y-3.5">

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

      </form>
    </CenterModal>
  );
}
