"use client";

import { useMemo, useState, useTransition } from "react";
import { Calendar, MapPin, Pencil, Plus, Trash2, X } from "lucide-react";
import {
  deleteWeeklyScheduleAction,
  upsertWeeklyScheduleAction,
} from "@/server/actions/academic.actions";
import { toast } from "@/components/ui/Toast";
import type { SubjectChipItem } from "@/components/tasks/TaskMemoGrid";

export type ScheduleActivityType =
  | "LESSON"
  | "EXTRACURRICULAR"
  | "TUTORING"
  | "OTHER";

export interface WeeklyScheduleItem {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  title: string;
  activityType: ScheduleActivityType;
  location: string | null;
  subjectId: string | null;
}

export interface WeekDayStripItem {
  dayOfWeek: number;
  shortLabel: string;
  dateNumber: number;
  dateKey: string;
}

interface WeeklyScheduleStripProps {
  weekDays: WeekDayStripItem[];
  todayDayOfWeek: number;
  dueDateKeys: string[];
  schedules: WeeklyScheduleItem[];
  subjects: SubjectChipItem[];
}

const ACTIVITY_LABELS: Record<ScheduleActivityType, string> = {
  LESSON: "Pelajaran",
  EXTRACURRICULAR: "Ekskul",
  TUTORING: "Les",
  OTHER: "Lainnya",
};

const FULL_DAY_NAMES: Record<number, string> = {
  1: "Senin",
  2: "Selasa",
  3: "Rabu",
  4: "Kamis",
  5: "Jumat",
  6: "Sabtu",
  7: "Minggu",
};

export function WeeklyScheduleStrip({
  weekDays,
  todayDayOfWeek,
  dueDateKeys,
  schedules,
  subjects,
}: WeeklyScheduleStripProps) {
  const [selectedDay, setSelectedDay] = useState<number>(todayDayOfWeek);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingSlot, setEditingSlot] = useState<WeeklyScheduleItem | null>(
    null
  );
  const [isPending, startTransition] = useTransition();

  const [formDay, setFormDay] = useState<number>(todayDayOfWeek);
  const [startTime, setStartTime] = useState("07:15");
  const [endTime, setEndTime] = useState("08:45");
  const [title, setTitle] = useState("");
  const [activityType, setActivityType] =
    useState<ScheduleActivityType>("LESSON");
  const [location, setLocation] = useState("");
  const [subjectId, setSubjectId] = useState("");

  const dueKeySet = useMemo(() => new Set(dueDateKeys), [dueDateKeys]);

  const daySchedules = useMemo(
    () =>
      schedules
        .filter((s) => s.dayOfWeek === selectedDay)
        .slice()
        .sort((a, b) => a.startTime.localeCompare(b.startTime)),
    [schedules, selectedDay]
  );

  function openAddModal() {
    setEditingSlot(null);
    setFormDay(selectedDay);
    setStartTime("07:15");
    setEndTime("08:45");
    setTitle("");
    setActivityType("LESSON");
    setLocation("");
    setSubjectId("");
    setModalOpen(true);
  }

  function openEditModal(slot: WeeklyScheduleItem) {
    setEditingSlot(slot);
    setFormDay(slot.dayOfWeek);
    setStartTime(slot.startTime);
    setEndTime(slot.endTime);
    setTitle(slot.title);
    setActivityType(slot.activityType);
    setLocation(slot.location ?? "");
    setSubjectId(slot.subjectId ?? "");
    setModalOpen(true);
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await upsertWeeklyScheduleAction({
        ...(editingSlot ? { id: editingSlot.id } : {}),
        dayOfWeek: formDay,
        startTime,
        endTime,
        title: title.trim(),
        activityType,
        location: location.trim() || null,
        subjectId: subjectId || null,
      });

      if (res.success) {
        toast.success(res.message);
        setModalOpen(false);
      } else {
        toast.error(res.message);
      }
    });
  }

  function handleDelete(id: string) {
    startTransition(async () => {
      const res = await deleteWeeklyScheduleAction(id);
      if (res.success) toast.success(res.message);
      else toast.error(res.message);
    });
  }

  return (
    <section className="space-y-4">
      {/* 7-Day Strip */}
      <div className="rounded-3xl border border-edge bg-card p-3 shadow-xs">
        <div className="grid grid-cols-7 gap-1">
          {weekDays.map((day) => {
            const isSelected = day.dayOfWeek === selectedDay;
            const isToday = day.dayOfWeek === todayDayOfWeek;
            const hasDue = dueKeySet.has(day.dateKey);

            return (
              <button
                key={day.dayOfWeek}
                type="button"
                onClick={() => setSelectedDay(day.dayOfWeek)}
                className={`min-h-[56px] rounded-2xl flex flex-col items-center justify-center gap-1 transition-colors cursor-pointer ${
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : isToday
                    ? "bg-surface-container-low text-primary font-semibold"
                    : "text-ink-secondary hover:bg-surface-container-low"
                }`}
              >
                <span className="text-[11px] font-medium">
                  {day.shortLabel}
                </span>
                <span className="text-sm font-bold tabular-nums">
                  {day.dateNumber}
                </span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    hasDue
                      ? isSelected
                        ? "bg-primary-foreground"
                        : "bg-primary"
                      : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* Timeline Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Calendar className="h-5 w-5 text-primary shrink-0" />
          <h2 className="text-base font-bold text-ink truncate">
            Jadwal {FULL_DAY_NAMES[selectedDay] ?? ""}
          </h2>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Tambah Jadwal</span>
        </button>
      </div>

      {/* Timeline List */}
      {daySchedules.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-edge bg-card/60 p-8 text-center">
          <p className="text-sm text-ink-secondary">
            Belum ada jadwal rutin di hari ini.
          </p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {daySchedules.map((slot) => (
            <li
              key={slot.id}
              className="rounded-2xl border border-edge bg-card p-3.5 shadow-xs flex items-center justify-between gap-3"
            >
              <div className="min-w-0 flex-1 space-y-1">
                <p className="text-sm font-semibold text-ink truncate">
                  {slot.title}
                </p>
                <div className="min-w-0 flex-1 flex flex-row items-center gap-1.5 whitespace-nowrap truncate text-xs text-ink-secondary tabular-nums">
                  <span className="font-semibold text-primary shrink-0">
                    {slot.startTime}–{slot.endTime}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="truncate">
                    {ACTIVITY_LABELS[slot.activityType]}
                  </span>
                  {slot.location && (
                    <>
                      <span aria-hidden="true">•</span>
                      <span className="inline-flex items-center gap-0.5 truncate">
                        <MapPin className="h-3 w-3 shrink-0" />
                        <span className="truncate">{slot.location}</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              <div className="flex items-center shrink-0">
                <button
                  type="button"
                  onClick={() => openEditModal(slot)}
                  aria-label="Edit slot jadwal"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(slot.id)}
                  disabled={isPending}
                  aria-label="Hapus slot jadwal"
                  className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Modal Add/Edit Schedule */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 bg-ink/35 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Form Jadwal Mingguan"
        >
          <form
            onSubmit={handleSave}
            className="w-full sm:max-w-md max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-edge bg-card px-5 pt-5 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-xl space-y-4"
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-ink">
                {editingSlot ? "Edit Slot Jadwal" : "Tambah Slot Jadwal"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup form jadwal"
                className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-secondary">
                  Hari
                </label>
                <select
                  value={formDay}
                  onChange={(e) => setFormDay(Number(e.target.value))}
                  className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3 text-sm text-ink"
                >
                  {weekDays.map((d) => (
                    <option key={d.dayOfWeek} value={d.dayOfWeek}>
                      {FULL_DAY_NAMES[d.dayOfWeek] ?? d.shortLabel}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-secondary">
                  Jenis Kegiatan
                </label>
                <select
                  value={activityType}
                  onChange={(e) =>
                    setActivityType(e.target.value as ScheduleActivityType)
                  }
                  className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3 text-sm text-ink"
                >
                  <option value="LESSON">Pelajaran</option>
                  <option value="TUTORING">Les / Bimbel</option>
                  <option value="EXTRACURRICULAR">Ekstrakurikuler</option>
                  <option value="OTHER">Lainnya</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Nama Mapel / Kegiatan
              </label>
              <input
                type="text"
                required
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Contoh: Matematika Wajib / Les Kimia"
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-medium text-ink-secondary">
                Tautkan Mapel (untuk saran tenggat tugas)
              </label>
              <select
                value={subjectId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSubjectId(nextId);
                  if (!title.trim() && nextId) {
                    const matched = subjects.find((s) => s.id === nextId);
                    if (matched) setTitle(matched.name);
                  }
                }}
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
              >
                <option value="">Tidak ditautkan</option>
                {subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-secondary">
                  Jam Mulai
                </label>
                <input
                  type="time"
                  required
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3 text-sm text-ink tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-ink-secondary">
                  Jam Selesai
                </label>
                <input
                  type="time"
                  required
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3 text-sm text-ink tabular-nums"
                />
              </div>
            </div>

            <input
              type="text"
              maxLength={60}
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Lokasi / ruang (opsional)"
              className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-sm text-ink"
            />

            <button
              type="submit"
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm disabled:opacity-50 cursor-pointer"
            >
              {isPending ? "Menyimpan..." : "Simpan Jadwal"}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
