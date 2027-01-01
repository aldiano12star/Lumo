"use client";

import { useEffect, useMemo, useState } from "react";
import { Clock, Plus, RotateCcw, Sparkles } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { CenterModal } from "@/components/ui/CenterModal";
import { toast } from "@/components/ui/Toast";
import {
  appendFocusSession,
  clearFocusSessions,
  computePeakFocusAnalytics,
  loadFocusSessions,
  type FocusSessionLog,
} from "@/lib/lab-focus-analytics";

export function PeakFocusCard() {
  const { state, setFlag, playSfx } = useLab();
  const [sessions, setSessions] = useState<FocusSessionLog[]>([]);
  const [selectedHour, setSelectedHour] = useState<number | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  // Manual log modal
  const [manualOpen, setManualOpen] = useState(false);
  const [manualHour, setManualHour] = useState(19);
  const [manualMins, setManualMins] = useState(25);
  const [manualLabel, setManualLabel] = useState("");

  useEffect(() => {
    const sync = () => setSessions(loadFocusSessions());
    sync();
    window.addEventListener("lumo:focus-session-logged", sync);
    return () => window.removeEventListener("lumo:focus-session-logged", sync);
  }, []);

  const analytics = useMemo(
    () => computePeakFocusAnalytics(sessions),
    [sessions]
  );

  if (!state.flags.peakFocusAnalytics) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Analitik Peak Focus Hours
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("peakFocusAnalytics", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  const maxMinutes = Math.max(
    15,
    ...analytics.hours.map((h) => h.totalMinutes)
  );
  const inspectedHour =
    selectedHour !== null
      ? analytics.hours[selectedHour]
      : analytics.goldenHour ?? null;

  function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    const now = new Date();
    const entry: FocusSessionLog = {
      id: `manual-${Date.now()}`,
      startedAtIso: now.toISOString(),
      endedAtIso: now.toISOString(),
      wibHour: Math.max(0, Math.min(23, manualHour)),
      durationMinutes: Math.max(5, Math.min(180, manualMins)),
      plannedMinutes: Math.max(5, Math.min(180, manualMins)),
      status: "completed",
      label: manualLabel.trim() || "Sesi Belajar Manual",
    };
    const next = appendFocusSession(entry);
    setSessions(next);
    setSelectedHour(entry.wibHour);
    setManualLabel("");
    setManualOpen(false);
    playSfx("complete");
    toast.success(`Sesi fokus ${entry.durationMinutes} menit dicatat!`);
  }

  function handleConfirmReset() {
    clearFocusSessions();
    setSessions([]);
    setSelectedHour(null);
    setConfirmReset(false);
    playSfx("tap");
    toast.info("Data analitik fokus direset.");
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Clock className="h-5 w-5 text-accent-amber shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Analitik Peak Focus Hours
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Temukan jam emas fokusmu (24 jam WIB)
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 3B
        </span>
      </div>

      {/* Golden Hour Highlight Banner */}
      <div className="rounded-2xl border border-primary/25 bg-primary/10 px-4 py-3 space-y-1.5">
        <div className="flex items-center gap-1.5 text-xs font-bold text-primary">
          <Sparkles className="h-4 w-4 shrink-0" />
          <span>Jam Emas Belajarmu</span>
        </div>
        <p className="text-xs text-ink leading-relaxed">
          {analytics.insightText}
        </p>
        <div className="flex flex-wrap gap-3 text-[11px] font-semibold text-ink-secondary tabular-nums pt-0.5">
          <span>{analytics.totalCompletedSessions} selesai</span>
          <span>·</span>
          <span>{analytics.totalFocusMinutes} menit total</span>
          <span>·</span>
          <span>{analytics.overallCompletionRate}% tuntas</span>
        </div>
      </div>

      {/* 24-Hour Pure CSS Distribution Bar Chart */}
      <div className="rounded-2xl border border-edge bg-surface-container-low/75 p-3 space-y-2.5">
        <div className="h-28 flex items-end gap-[2px] overflow-x-auto no-scrollbar">
          {analytics.hours.map((h) => {
            const barPct =
              h.totalMinutes > 0
                ? Math.max(12, Math.round((h.totalMinutes / maxMinutes) * 100))
                : h.abortedCount > 0
                ? 8
                : 0;
            const isSelected = inspectedHour?.hour === h.hour;
            const isGolden = analytics.goldenHour?.hour === h.hour;

            return (
              <button
                key={h.hour}
                type="button"
                onClick={() => {
                  setSelectedHour(h.hour);
                  playSfx("tap");
                }}
                aria-label={`Pukul ${h.label} WIB: ${h.totalMinutes} menit fokus, ${h.completedCount} selesai, ${h.abortedCount} batal`}
                className={`flex-1 min-w-[10px] h-full flex flex-col justify-end items-center rounded-sm cursor-pointer transition-colors ${
                  isSelected ? "bg-primary/10" : "hover:bg-surface-container/60"
                }`}
              >
                <span
                  className={`w-full rounded-t-sm transition-all ${
                    isGolden
                      ? "bg-accent-amber"
                      : h.totalMinutes > 0
                      ? "bg-primary"
                      : h.abortedCount > 0
                      ? "bg-danger/45"
                      : "bg-edge/40"
                  }`}
                  style={{ height: `${Math.max(4, barPct)}%` }}
                />
              </button>
            );
          })}
        </div>

        <div className="flex justify-between text-[9px] font-semibold text-ink-muted tabular-nums">
          <span>00</span>
          <span>06</span>
          <span>12</span>
          <span>18</span>
          <span>23 WIB</span>
        </div>

        <div className="rounded-xl bg-card border border-edge/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          {inspectedHour ? (
            <>
              <span className="font-bold text-ink tabular-nums">
                Pukul {inspectedHour.label} WIB
              </span>
              <span className="text-ink-secondary tabular-nums">
                {inspectedHour.totalMinutes} mnt · {inspectedHour.completedCount}{" "}
                selesai · {inspectedHour.abortedCount} batal
              </span>
            </>
          ) : (
            <span className="text-ink-muted">
              Ketuk salah satu batang jam untuk melihat detail fokus.
            </span>
          )}
        </div>
      </div>

      {/* 4 Time Blocks Summary */}
      <div className="grid grid-cols-2 gap-2">
        {analytics.blocks.map((b) => (
          <div
            key={b.id}
            className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5 space-y-1.5"
          >
            <div className="flex items-center justify-between gap-1 text-xs">
              <span className="font-bold text-ink">{b.label}</span>
              <span className="text-[10px] text-ink-muted tabular-nums">
                {b.totalMinutes} mnt
              </span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
              <div
                className={`h-full rounded-full ${
                  analytics.goldenBlock?.id === b.id
                    ? "bg-accent-amber"
                    : "bg-primary"
                }`}
                style={{ width: `${b.sharePct}%` }}
              />
            </div>
            <p className="text-[10px] text-ink-muted tabular-nums">
              {b.rangeLabel} · {b.sharePct}%
            </p>
          </div>
        ))}
      </div>

      {/* Actions */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setManualOpen(true)}
          className="flex-1 min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Catat Sesi Manual</span>
        </button>

        {sessions.length > 0 && (
          <button
            type="button"
            onClick={() => setConfirmReset((v) => !v)}
            className="min-h-[44px] px-3.5 rounded-full border border-edge bg-surface-container-low text-xs font-semibold text-ink-secondary hover:text-danger flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {confirmReset && (
        <div className="rounded-xl border border-danger/30 bg-danger/10 p-3 flex items-center justify-between gap-2">
          <span className="text-xs text-ink">
            Hapus semua riwayat analitik fokus lokal?
          </span>
          <button
            type="button"
            onClick={handleConfirmReset}
            className="min-h-[44px] px-3 rounded-lg bg-danger text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
          >
            Ya, Hapus
          </button>
        </div>
      )}

      {/* Manual Focus Session Modal */}
      <CenterModal
        isOpen={manualOpen}
        title="Catat Sesi Fokus Manual"
        onClose={() => setManualOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveManual} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Jam Mulai (WIB 0–23)
            </span>
            <input
              type="number"
              min={0}
              max={23}
              value={manualHour}
              onChange={(e) => setManualHour(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm text-ink tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Durasi (Menit)
            </span>
            <input
              type="number"
              min={5}
              max={180}
              value={manualMins}
              onChange={(e) => setManualMins(Number(e.target.value))}
              className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm text-ink tabular-nums"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Topik / Label (Opsional)
            </span>
            <input
              type="text"
              maxLength={80}
              value={manualLabel}
              onChange={(e) => setManualLabel(e.target.value)}
              placeholder="Mis. Latihan soal vektor di buku..."
              className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm text-ink"
            />
          </label>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-sm font-semibold cursor-pointer"
          >
            Simpan Sesi
          </button>
        </form>
      </CenterModal>
    </section>
  );
}
