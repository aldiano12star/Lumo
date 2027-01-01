"use client";

import { useState } from "react";
import {
  CloudRain,
  FlaskConical,
  Headphones,
  Music,
  Pause,
  Play,
  Sliders,
  Volume2,
  VolumeX,
  Wind,
  Waves,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import {
  AMBIENT_PRESETS,
  LAB_ROADMAP,
  type AmbientChannelKey,
} from "@/lib/lab-flags";

const CHANNEL_META: Array<{
  key: AmbientChannelKey;
  label: string;
  hint: string;
  icon: typeof CloudRain;
}> = [
  {
    key: "rain",
    label: "Hujan Rintik",
    hint: "Noise lembut + modulasi lambat",
    icon: CloudRain,
  },
  {
    key: "cozyPad",
    label: "Cozy Pad (Idle)",
    hint: "Akor hangat Cmaj9 gaya menu santai",
    icon: Music,
  },
  {
    key: "nightWind",
    label: "Angin Malam",
    hint: "Pink noise berayun pelan",
    icon: Wind,
  },
  {
    key: "brownNoise",
    label: "Brown Noise",
    hint: "Desis rendah untuk fokus dalam",
    icon: Waves,
  },
];

const STATUS_BADGE: Record<
  "ACTIVE" | "NEXT" | "SOON",
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "Aktif",
    className: "bg-success/15 text-success",
  },
  NEXT: {
    label: "Berikutnya",
    className: "bg-primary/10 text-primary",
  },
  SOON: {
    label: "Segera",
    className: "bg-surface-container text-ink-muted",
  },
};

export function LabHubClient() {
  const {
    state,
    setFlag,
    setMuted,
    setSfxVolume,
    setAmbientVolume,
    setChannelVolume,
    applyPreset,
    toggleAmbient,
    playSfx,
  } = useLab();

  const [demoStep, setDemoStep] = useState(0);

  const isPlaying =
    state.flags.idleAmbient && state.audio.ambientPlaying && !state.audio.muted;

  function handleHabitStepDemo() {
    const nextStep = demoStep >= 5 ? 1 : demoStep + 1;
    setDemoStep(nextStep);
    playSfx("habitStep", { step: nextStep, total: 5 });
  }

  return (
    <div className="space-y-4">
      {/* 1. Lumo Sound Studio */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Headphones className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-ink truncate">
                Lumo Sound Studio
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Web Audio API murni • 0 KB MP3 • 100% offline
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMuted(!state.audio.muted)}
            aria-pressed={state.audio.muted}
            aria-label={state.audio.muted ? "Bunyikan audio" : "Bisukan audio"}
            className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
              state.audio.muted
                ? "bg-danger/10 text-danger"
                : "bg-surface-container-low text-ink-secondary hover:text-ink"
            }`}
          >
            {state.audio.muted ? (
              <VolumeX className="h-4.5 w-4.5" />
            ) : (
              <Volume2 className="h-4.5 w-4.5" />
            )}
          </button>
        </div>

        {/* Play/Pause + Presets */}
        <div className="space-y-2.5">
          <button
            type="button"
            disabled={!state.flags.idleAmbient}
            onClick={toggleAmbient}
            className={`w-full min-h-[46px] px-4 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 ${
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

        {/* Master Ambient Volume */}
        <label className="block space-y-1">
          <span className="flex items-center justify-between text-xs tabular-nums">
            <span className="font-semibold text-ink">Volume Utama Ambient</span>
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
            disabled={!state.flags.idleAmbient}
            onChange={(e) => setAmbientVolume(Number(e.target.value))}
            className="w-full accent-primary cursor-pointer disabled:opacity-40"
          />
        </label>

        {/* 4 Channel Sliders */}
        <div className="space-y-2.5 pt-1 border-t border-edge/60">
          {CHANNEL_META.map(({ key, label, hint, icon: Icon }) => {
            const val = state.audio.channels[key];
            return (
              <label key={key} className="block space-y-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 min-w-0 flex-1">
                    <Icon className="h-4 w-4 text-primary shrink-0" />
                    <span className="min-w-0 flex-1">
                      <span className="text-xs font-semibold text-ink block truncate">
                        {label}
                      </span>
                      <span className="text-[11px] text-ink-muted block truncate">
                        {hint}
                      </span>
                    </span>
                  </span>
                  <span className="text-xs font-semibold text-ink-secondary tabular-nums shrink-0">
                    {Math.round(val * 100)}%
                  </span>
                </span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={val}
                  disabled={!state.flags.idleAmbient}
                  onChange={(e) => setChannelVolume(key, Number(e.target.value))}
                  className="w-full accent-primary cursor-pointer disabled:opacity-40"
                />
              </label>
            );
          })}
        </div>

        {/* SFX Test Board */}
        <div className="space-y-2.5 pt-2 border-t border-edge/60">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              Papan Uji SFX
            </h3>
            <span className="text-xs text-ink-secondary tabular-nums">
              Vol {Math.round(state.audio.sfxVolume * 100)}%
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            aria-label="Volume efek suara UI"
            value={state.audio.sfxVolume}
            disabled={!state.flags.uiSfx}
            onChange={(e) => setSfxVolume(Number(e.target.value))}
            className="w-full accent-primary cursor-pointer disabled:opacity-40"
          />

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => playSfx("tap")}
              className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
            >
              Tap
            </button>
            <button
              type="button"
              onClick={handleHabitStepDemo}
              className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer tabular-nums"
            >
              Habit {demoStep === 0 ? "1" : demoStep}/5
            </button>
            <button
              type="button"
              onClick={() => playSfx("complete")}
              className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
            >
              Selesai
            </button>
            <button
              type="button"
              onClick={() => playSfx("waterDrop")}
              className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
            >
              Tetes Air
            </button>
            <button
              type="button"
              onClick={() => playSfx("lumoPoke")}
              className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
            >
              Ketuk Lumo
            </button>
            <button
              type="button"
              onClick={() => playSfx("questWin")}
              className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary cursor-pointer"
            >
              Quest Selesai
            </button>
          </div>
        </div>
      </section>

      {/* 2. Saklar Fitur Aktif (Gelombang 1A) */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-5 w-5 text-primary shrink-0" />
          <h2 className="text-base font-bold text-ink">
            Saklar Fitur Aktif (Gelombang 1A)
          </h2>
        </div>

        <ul className="divide-y divide-edge/60">
          {(
            [
              {
                key: "uiSfx",
                title: "UI Sound Effect",
                desc: "Aktifkan bunyi hangat saat mengetuk tab, habit, Lumo & quest.",
              },
              {
                key: "idleAmbient",
                title: "Global Soundscape",
                desc: "Izinkan mixer suara latar tetap mengalir saat berpindah tab.",
              },
            ] as const
          ).map((item) => {
            const enabled = state.flags[item.key];
            return (
              <li
                key={item.key}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-ink-muted leading-snug">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.title}
                  onClick={() => {
                    const next = !enabled;
                    setFlag(item.key, next);
                    if (next) playSfx("toggle");
                  }}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-end cursor-pointer shrink-0"
                >
                  <span
                    className={`block w-11 h-6 rounded-full transition-colors ${
                      enabled ? "bg-primary" : "bg-edge"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                        enabled ? "translate-x-5.5" : "translate-x-0.5"
                      }`}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 3. Peta Eksperimen Mendatang (Gelombang 1B – 3) */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-accent-amber shrink-0" />
          <h2 className="text-base font-bold text-ink">
            Peta Eksperimen Lumo
          </h2>
        </div>

        <ul className="space-y-2">
          {LAB_ROADMAP.map((item) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <li
                key={item.key}
                className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-3 flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-ink">
                      {item.title}
                    </span>
                    <span className="text-[10px] font-medium text-ink-muted">
                      · Gel. {item.wave}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-secondary leading-snug">
                    {item.summary}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 ${badge.className}`}
                >
                  {badge.label}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
