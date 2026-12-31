"use client";

import { useState, useTransition } from "react";
import { Minus, Plus } from "lucide-react";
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
  allowQuestModifier: boolean;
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
    Math.max(2, editingHabit?.targetCount && editingHabit.targetCount > 1 ? editingHabit.targetCount : 5)
  );
  const [unitLabel, setUnitLabel] = useState(
    editingHabit?.unitLabel ?? "kali"
  );
  const [timeOfDay, setTimeOfDay] = useState<HabitTimeOfDayValue>(
    editingHabit?.timeOfDay ?? "ANYTIME"
  );
  const [allowQuestModifier, setAllowQuestModifier] = useState(
    editingHabit?.allowQuestModifier ?? true
  );

  if (!isOpen) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) {
      toast.error("Judul habit wajib diisi.");
      return;
    }

    const parsedTarget =
      habitType === "BOOLEAN" ? 1 : Math.min(20, Math.max(2, targetCount));

    startTransition(async () => {
      const payload = {
        ...(editingHabit ? { id: editingHabit.id } : {}),
        title: title.trim(),
        description: description.trim() || null,
        habitType,
        targetCount: parsedTarget,
        unitLabel: habitType === "COUNTER" ? unitLabel.trim() || null : null,
        timeOfDay,
        allowQuestModifier,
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
            placeholder="Contoh: Salat 5 Waktu / Minum Air"
            className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
          />
        </div>

        {/* Format: Centang vs Hitung (+1) */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink-secondary">Format</p>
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
              Centang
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
              Hitung (+1)
            </button>
          </div>
        </div>

        {habitType === "COUNTER" && (
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary block">
                Target Harian (2–20)
              </label>
              <div className="flex items-center rounded-2xl border border-edge bg-surface-container-low overflow-hidden">
                <button
                  type="button"
                  onClick={() => setTargetCount((c) => Math.max(2, c - 1))}
                  disabled={targetCount <= 2}
                  aria-label="Kurangi target harian"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-secondary hover:text-ink disabled:opacity-40 cursor-pointer"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="flex-1 text-center text-sm font-bold text-ink tabular-nums">
                  {targetCount}
                </span>
                <button
                  type="button"
                  onClick={() => setTargetCount((c) => Math.min(20, c + 1))}
                  disabled={targetCount >= 20}
                  aria-label="Tambah target harian"
                  className="min-h-[44px] min-w-[44px] flex items-center justify-center text-primary disabled:opacity-40 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>
            </div>
            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary block">
                Satuan (opsional)
              </label>
              <input
                type="text"
                maxLength={20}
                value={unitLabel}
                onChange={(e) => setUnitLabel(e.target.value)}
                placeholder="kali / halaman / soal"
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
              />
            </div>
          </div>
        )}

        {/* Time of Day */}
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-ink-secondary">
            Waktu Rutinitas
          </p>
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

        {/* Allow Quest Modifier Switch */}
        <div className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-xs font-semibold text-ink">
              Ikut Event Harian
            </p>
            <p className="text-[11px] text-ink-muted leading-snug">
              Matikan untuk habit wajib/pribadi agar tidak diubah tantangannya.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={allowQuestModifier}
            aria-label="Ikut Event Harian"
            onClick={() => setAllowQuestModifier((v) => !v)}
            className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center shrink-0 cursor-pointer`}
          >
            <span
              className={`block w-11 h-6 rounded-full transition-colors ${
                allowQuestModifier ? "bg-primary" : "bg-edge"
              }`}
            >
              <span
                className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                  allowQuestModifier ? "translate-x-5.5" : "translate-x-0.5"
                }`}
              />
            </span>
          </button>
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
