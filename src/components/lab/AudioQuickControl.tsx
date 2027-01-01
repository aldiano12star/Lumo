"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Headphones,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { CenterModal } from "@/components/ui/CenterModal";
import { useLab } from "@/components/lab/LabProvider";
import { AMBIENT_PRESETS } from "@/lib/lab-flags";

export function AudioQuickControl() {
  const {
    state,
    setFlag,
    setMuted,
    setSfxVolume,
    setAmbientVolume,
    applyPreset,
    toggleAmbient,
    playSfx,
  } = useLab();
  const [open, setOpen] = useState(false);

  const isPlaying =
    state.flags.idleAmbient && state.audio.ambientPlaying && !state.audio.muted;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          playSfx("tap");
          setOpen(true);
        }}
        aria-label={
          isPlaying
            ? "Kontrol audio Lumo (soundscape aktif)"
            : "Kontrol audio Lumo"
        }
        className="relative min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors cursor-pointer"
      >
        {state.audio.muted ? (
          <VolumeX className="h-5 w-5" />
        ) : (
          <Headphones className="h-5 w-5" />
        )}
        {isPlaying && (
          <span
            className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-success"
            aria-hidden="true"
          />
        )}
      </button>

      <CenterModal
        isOpen={open}
        title="Audio & Soundscape"
        onClose={() => setOpen(false)}
        closeLabel="Tutup kontrol audio"
        maxWidthClass="max-w-sm"
        headerIcon={<Headphones className="h-5 w-5 text-primary shrink-0" />}
        footer={
          <Link
            href="/lab"
            onClick={() => {
              playSfx("tap");
              setOpen(false);
            }}
            className="w-full min-h-[44px] px-4 rounded-full bg-surface-container hover:bg-surface-container-low text-xs font-semibold text-primary flex items-center justify-center gap-1.5 transition-colors"
          >
            <span>Buka Lab Eksperimen</span>
            <ArrowRight className="h-4 w-4 shrink-0" />
          </Link>
        }
      >
        <div className="space-y-4">
          {/* Primary Play/Pause + Mute Row */}
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button
              type="button"
              disabled={!state.flags.idleAmbient}
              onClick={() => {
                toggleAmbient();
              }}
              className={`min-h-[48px] px-4 rounded-2xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 ${
                isPlaying
                  ? "bg-success text-primary-foreground"
                  : "bg-primary text-primary-foreground hover:bg-primary-hover"
              }`}
            >
              {isPlaying ? (
                <>
                  <Pause className="h-4 w-4 shrink-0" />
                  <span>Jeda Soundscape</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4 shrink-0" />
                  <span>Putar Soundscape</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setMuted(!state.audio.muted)}
              aria-pressed={state.audio.muted}
              aria-label={state.audio.muted ? "Bunyikan semua audio" : "Bisukan semua audio"}
              className={`min-h-[48px] min-w-[48px] px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center cursor-pointer transition-colors ${
                state.audio.muted
                  ? "border-danger/40 bg-danger/10 text-danger"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {state.audio.muted ? (
                <VolumeX className="h-4 w-4 shrink-0" />
              ) : (
                <Volume2 className="h-4 w-4 shrink-0" />
              )}
            </button>
          </div>

          {/* 3 Quick Presets */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink-secondary">
              Preset Suasana
            </p>
            <div className="grid grid-cols-3 gap-1.5">
              {AMBIENT_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  disabled={!state.flags.idleAmbient}
                  onClick={() => {
                    applyPreset(preset.id, true);
                    playSfx("toggle");
                  }}
                  className="min-h-[44px] px-2 rounded-xl border border-edge bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-ink cursor-pointer disabled:opacity-45 leading-tight"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Ambient Master Volume */}
          <label className="block space-y-1">
            <span className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-medium text-ink-secondary">
                Volume Soundscape
              </span>
              <span className="text-ink-muted font-semibold">
                {Math.round(state.audio.ambientVolume * 100)}%
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.audio.ambientVolume}
              onChange={(e) => setAmbientVolume(Number(e.target.value))}
              className="w-full accent-primary cursor-pointer"
            />
          </label>

          {/* UI SFX Toggle & Volume */}
          <div className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                Efek Suara Game (UI SFX)
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={state.flags.uiSfx}
                aria-label="Aktifkan efek suara UI"
                onClick={() => {
                  const next = !state.flags.uiSfx;
                  setFlag("uiSfx", next);
                  if (next) playSfx("toggle");
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-end cursor-pointer"
              >
                <span
                  className={`block w-11 h-6 rounded-full transition-colors ${
                    state.flags.uiSfx ? "bg-primary" : "bg-edge"
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                      state.flags.uiSfx ? "translate-x-5.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>
            </div>

            <label className="block space-y-1">
              <span className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-ink-muted">Volume SFX</span>
                <span className="text-ink-secondary font-semibold">
                  {Math.round(state.audio.sfxVolume * 100)}%
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={state.audio.sfxVolume}
                disabled={!state.flags.uiSfx}
                onChange={(e) => setSfxVolume(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer disabled:opacity-40"
              />
            </label>
          </div>
        </div>
      </CenterModal>
    </>
  );
}
