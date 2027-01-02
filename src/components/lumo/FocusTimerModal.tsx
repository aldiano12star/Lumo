"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import { Feather, Headphones, Play, Square, Sparkles, VolumeX } from "lucide-react";

const ZenBreakModal = dynamic(
  () => import("@/components/lab/ZenBreakModal"),
  { ssr: false }
);
import { useLab } from "@/components/lab/LabProvider";
import { CenterModal } from "@/components/ui/CenterModal";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import { completeFocusSessionAction } from "@/server/actions/habit.actions";
import { toast } from "@/components/ui/Toast";

export interface FocusOptionItem {
  id: string;
  title: string;
}

interface FocusTimerModalProps {
  isOpen: boolean;
  habits: FocusOptionItem[];
  tasks: FocusOptionItem[];
  initialHabitId?: string | null;
  initialTaskId?: string | null;
  onClose: () => void;
}

const DURATION_OPTIONS = [15, 25, 30, 45] as const;

function formatMmSs(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function FocusTimerModal({
  isOpen,
  habits,
  tasks,
  initialHabitId = null,
  initialTaskId = null,
  onClose,
}: FocusTimerModalProps) {
  const {
    state: labState,
    availableBgmTracks,
    activeBgmTrack,
    setBgmTrack,
    toggleMuted,
    playSfx,
  } = useLab();
  const focusTrack = availableBgmTracks.find((t) => t.id === "focus-1");
  const idleTrack = availableBgmTracks.find((t) => t.id === "idle-1");
  const isFocusSelected =
    Boolean(focusTrack?.available) &&
    activeBgmTrack?.id === "focus-1" &&
    !labState.audio.muted &&
    labState.audio.bgmEnabled;
  const isIdleSelected =
    Boolean(idleTrack?.available) &&
    activeBgmTrack?.id === "idle-1" &&
    !labState.audio.muted &&
    labState.audio.bgmEnabled;

  const [durationMinutes, setDurationMinutes] = useState<number>(25);
  const [selectedHabitId, setSelectedHabitId] = useState<string>(
    initialHabitId ?? ""
  );
  const [selectedTaskId, setSelectedTaskId] = useState<string>(
    initialTaskId ?? ""
  );
  const [status, setStatus] = useState<"IDLE" | "RUNNING" | "COMPLETED">(
    "IDLE"
  );
  const [secondsLeft, setSecondsLeft] = useState<number>(25 * 60);
  const [rewardMessage, setRewardMessage] = useState<string | null>(null);
  const [breakOpen, setBreakOpen] = useState(false);
  const [isPending, startTransition] = useTransition();

  const endTimeMsRef = useRef<number | null>(null);
  const startedAtIsoRef = useRef<string | null>(null);
  const completedFiredRef = useRef<boolean>(false);

  const finishSession = useCallback(() => {
    if (completedFiredRef.current) return;
    completedFiredRef.current = true;
    endTimeMsRef.current = null;
    setSecondsLeft(0);
    setStatus("COMPLETED");

    const nowMs = Date.now();
    const startedAt =
      startedAtIsoRef.current ??
      new Date(nowMs - durationMinutes * 60_000).toISOString();

    startTransition(async () => {
      const res = await completeFocusSessionAction({
        durationMinutes,
        completedMinutes: durationMinutes,
        habitId: selectedHabitId || null,
        taskId: selectedTaskId || null,
        startedAt,
      });

      if (res.success) {
        setRewardMessage(res.message);
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
    });
  }, [durationMinutes, selectedHabitId, selectedTaskId]);

  useEffect(() => {
    if (status !== "RUNNING") return;

    const syncClock = () => {
      if (!endTimeMsRef.current) return;
      const remaining = Math.max(
        0,
        Math.ceil((endTimeMsRef.current - Date.now()) / 1000)
      );
      setSecondsLeft(remaining);
      if (remaining === 0) {
        finishSession();
      }
    };

    const interval = setInterval(syncClock, 500);
    document.addEventListener("visibilitychange", syncClock);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", syncClock);
    };
  }, [status, finishSession]);

  if (!isOpen) return null;

  function handleSelectDuration(mins: number) {
    if (status === "RUNNING") return;
    setDurationMinutes(mins);
    setSecondsLeft(mins * 60);
    setStatus("IDLE");
    setRewardMessage(null);
  }

  function handleStart() {
    completedFiredRef.current = false;
    setRewardMessage(null);
    const now = Date.now();
    startedAtIsoRef.current = new Date(now).toISOString();
    endTimeMsRef.current = now + durationMinutes * 60_000;
    setSecondsLeft(durationMinutes * 60);
    setStatus("RUNNING");
  }

  function handleStop() {
    endTimeMsRef.current = null;
    setStatus("IDLE");
    setSecondsLeft(durationMinutes * 60);
  }

  return (
    <>
    <CenterModal
      isOpen={isOpen}
      title="Mode Fokus Bareng Lumo"
      onClose={() => {
        setBreakOpen(false);
        handleStop();
        onClose();
      }}
      closeLabel="Tutup Mode Fokus"
      bodyClassName="px-5 py-4 space-y-5 text-center"
    >
      <div className="space-y-1">
        <h3 className="text-base font-bold text-ink">
          {status === "COMPLETED"
            ? "Sesi Fokus Tuntas!"
            : status === "RUNNING"
            ? "Fokus Pelan-Pelan, Aku Temani"
            : "Pilih Durasi Belajar Tenang"}
        </h3>
      </div>

        <div className="flex justify-center">
          <LumoAvatar
            expression={
              status === "COMPLETED"
                ? "CHEER"
                : status === "RUNNING"
                ? "FOCUS"
                : "IDLE"
            }
            isFocusing={status === "RUNNING"}
            size={96}
          />
        </div>

        {/* Countdown Display */}
        <p className="text-5xl font-bold tracking-tight text-ink tabular-nums">
          {formatMmSs(secondsLeft)}
        </p>

        {/* Compact BGM Selector inside Focus Timer */}
        <div className="rounded-2xl border border-edge bg-surface-container-low p-2.5 space-y-2 text-left">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <Headphones className="h-4 w-4 text-primary shrink-0" />
              <span>Musik Fokus</span>
            </span>
            {labState.audio.muted && (
              <span className="text-[10px] font-medium text-ink-muted">
                Sedang bisu
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            <button
              type="button"
              data-sfx="custom"
              disabled={!focusTrack?.available}
              aria-pressed={isFocusSelected}
              onClick={() => {
                setBgmTrack("focus-1", true);
                playSfx("toggle");
              }}
              className={`min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold leading-tight transition-colors ${
                !focusTrack?.available
                  ? "border-edge/60 bg-card/50 text-ink-muted cursor-not-allowed opacity-70"
                  : isFocusSelected
                  ? "border-primary bg-primary text-primary-foreground cursor-pointer"
                  : "border-edge bg-card hover:bg-surface-container text-ink cursor-pointer"
              }`}
            >
              Fokus
            </button>
            <button
              type="button"
              data-sfx="custom"
              disabled={!idleTrack?.available}
              aria-pressed={isIdleSelected}
              onClick={() => {
                setBgmTrack("idle-1", true);
                playSfx("toggle");
              }}
              className={`min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold leading-tight transition-colors ${
                !idleTrack?.available
                  ? "border-edge/60 bg-card/50 text-ink-muted cursor-not-allowed opacity-70"
                  : isIdleSelected
                  ? "border-primary bg-primary text-primary-foreground cursor-pointer"
                  : "border-edge bg-card hover:bg-surface-container text-ink cursor-pointer"
              }`}
            >
              Idle 1
            </button>
            <button
              type="button"
              data-sfx="custom"
              aria-pressed={labState.audio.muted}
              onClick={() => {
                const willUnmute = labState.audio.muted;
                toggleMuted();
                if (willUnmute) playSfx("toggle");
              }}
              className={`min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold leading-tight flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                labState.audio.muted
                  ? "border-danger/40 bg-danger/10 text-danger"
                  : "border-edge bg-card hover:bg-surface-container text-ink-secondary"
              }`}
            >
              <VolumeX className="h-3.5 w-3.5 shrink-0" />
              <span>{labState.audio.muted ? "Bunyikan" : "Mute"}</span>
            </button>
          </div>
          {!focusTrack?.available && (
            <p className="text-[11px] text-ink-muted leading-snug">
              Slot <code>focus-1</code> belum diisi di <code>public/audio/</code>.
            </p>
          )}
        </div>

        {rewardMessage && (
          <div className="space-y-2">
            <div className="rounded-2xl border border-success/30 bg-success/10 text-success px-4 py-3 text-xs font-semibold flex items-center justify-center gap-1.5">
              <Sparkles className="h-4 w-4 shrink-0" />
              <span>{rewardMessage}</span>
            </div>

            {status === "COMPLETED" && labState.flags.zenBreak && (
              <button
                type="button"
                data-sfx="custom"
                onClick={() => {
                  playSfx("tap");
                  setBreakOpen(true);
                }}
                className="w-full min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
              >
                <Feather className="h-4 w-4 text-primary shrink-0" />
                <span>Rehat Sebentar: Anti-Stres</span>
              </button>
            )}
          </div>
        )}

        {/* Controls */}
        {status !== "RUNNING" ? (
          <div className="space-y-4 text-left">
            <div className="grid grid-cols-4 gap-2">
              {DURATION_OPTIONS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => handleSelectDuration(mins)}
                  className={`min-h-[44px] rounded-2xl border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
                    durationMinutes === mins
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>

            <div className="space-y-2">
              <select
                value={selectedHabitId}
                onChange={(e) => setSelectedHabitId(e.target.value)}
                aria-label="Tautkan ke Habit"
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-xs text-ink"
              >
                <option value="">Tautkan ke Habit (opsional)</option>
                {habits.map((h) => (
                  <option key={h.id} value={h.id}>
                    Habit: {h.title}
                  </option>
                ))}
              </select>

              <select
                value={selectedTaskId}
                onChange={(e) => setSelectedTaskId(e.target.value)}
                aria-label="Tautkan ke Tugas"
                className="w-full min-h-[44px] rounded-2xl border border-edge bg-surface-container-low px-3.5 text-xs text-ink"
              >
                <option value="">Tautkan ke Tugas (opsional)</option>
                {tasks.map((t) => (
                  <option key={t.id} value={t.id}>
                    Tugas: {t.title}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleStart}
              disabled={isPending}
              className="w-full min-h-[48px] rounded-full bg-primary text-primary-foreground hover:bg-primary-hover font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Play className="h-4 w-4 shrink-0" />
              <span>{status === "COMPLETED" ? "Fokus Lagi" : "Mulai Fokus"}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleStop}
            className="w-full min-h-[48px] rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-ink font-semibold text-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            <Square className="h-4 w-4 text-ink-secondary shrink-0" />
            <span>Hentikan Sesi</span>
          </button>
        )}
    </CenterModal>
    {breakOpen && (
      <ZenBreakModal
        isOpen={breakOpen}
        onClose={() => setBreakOpen(false)}
      />
    )}
    </>
  );
}
