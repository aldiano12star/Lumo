"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import { Plus, RotateCcw, Sparkles, Vibrate } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import type { GravityMode } from "@/components/lab/LightJarPhysicsCanvas";
import type { LightJarOrbsSummary } from "@/lib/lab-visuals";

// Strict code-splitting: matter-js only downloads inside /lab
const LightJarPhysicsCanvas = dynamic(
  () => import("@/components/lab/LightJarPhysicsCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full max-w-[320px] aspect-[320/300] mx-auto rounded-2xl bg-surface-container-low/80 border border-edge/60 flex items-center justify-center">
        <span className="text-xs font-medium text-ink-muted">
          Memuat fisika toples...
        </span>
      </div>
    ),
  }
);

const GRAVITY_OPTIONS: Array<{ id: GravityMode; label: string }> = [
  { id: "earth", label: "Bumi" },
  { id: "moon", label: "Bulan" },
  { id: "zero", label: "Nol" },
];

export interface LightJarCardProps {
  summary: LightJarOrbsSummary;
}

export function LightJarCard({ summary }: LightJarCardProps) {
  const { state, setFlag, playSfx } = useLab();
  const [gravityMode, setGravityMode] = useState<GravityMode>("earth");
  const [dropToken, setDropToken] = useState(0);
  const [shakeToken, setShakeToken] = useState(0);
  const [resetToken, setResetToken] = useState(0);
  const [activeOrbCount, setActiveOrbCount] = useState(summary.orbs.length);
  const [testOrbCount, setTestOrbCount] = useState(0);
  const [prefersReduced, setPrefersReduced] = useState(false);
  const [forceMotion, setForceMotion] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    setPrefersReduced(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }, []);

  const handleBounceSfx = useCallback(() => {
    playSfx("tap", { volume: Math.min(0.28, state.audio.sfxVolume * 0.45) });
  }, [playSfx, state.audio.sfxVolume]);

  const handleCountChange = useCallback(
    (activeCount: number, testCount: number) => {
      setActiveOrbCount(activeCount);
      setTestOrbCount(testCount);
    },
    []
  );

  if (!state.flags.physicsJar) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Toples Bola Cahaya
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("physicsJar", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Sparkles className="h-5 w-5 text-accent-amber shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Toples Bola Cahaya
            </h2>
            <p className="text-xs text-ink-muted tabular-nums truncate">
              {activeOrbCount} bola di toples
              {summary.overflowCount > 0
                ? ` · +${summary.overflowCount} arsip`
                : ""}
              {testOrbCount > 0 ? ` · ${testOrbCount} uji` : ""}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 2B
        </span>
      </div>

      {/* Physics Jar Stage */}
      <div className="rounded-2xl border border-edge bg-surface-container-low/75 px-3 py-3 space-y-2">
        <LightJarPhysicsCanvas
          initialOrbs={summary.orbs}
          gravityMode={gravityMode}
          dropToken={dropToken}
          shakeToken={shakeToken}
          resetToken={resetToken}
          forceMotion={forceMotion}
          onBounceSfx={handleBounceSfx}
          onOrbCountChange={handleCountChange}
        />

        <p className="text-[11px] text-ink-muted text-center">
          Seret &amp; lempar bola di dalam toples dengan jari atau mouse.
        </p>

        {prefersReduced && !forceMotion && (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setForceMotion(true)}
              className="min-h-[44px] px-4 rounded-full border border-edge bg-card text-xs font-semibold text-ink cursor-pointer"
            >
              Jalankan Simulasi Fisika
            </button>
          </div>
        )}
      </div>

      {/* Gravity Mode Segmented Buttons */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-ink-secondary">
          Mode Gravitasi
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          {GRAVITY_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              aria-pressed={gravityMode === opt.id}
              onClick={() => {
                setGravityMode(opt.id);
                playSfx("toggle");
              }}
              className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                gravityMode === opt.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Action Controls */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <button
          type="button"
          onClick={() => {
            setDropToken((t) => t + 1);
            playSfx("habitStep", { step: (dropToken % 5) + 1, total: 5 });
          }}
          className="col-span-2 sm:col-span-1 min-h-[44px] px-3 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Jatuhkan Bola</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setShakeToken((t) => t + 1);
            playSfx("waterDrop");
          }}
          className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <Vibrate className="h-4 w-4 text-primary shrink-0" />
          <span>Goyang</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setResetToken((t) => t + 1);
            playSfx("tap");
          }}
          className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink-secondary hover:text-ink flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5 shrink-0" />
          <span>Reset</span>
        </button>
      </div>

      {/* Real Habit Color Legend */}
      {summary.categoryCounts.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pt-2 border-t border-edge/60">
          {summary.categoryCounts.map((cat) => (
            <div
              key={cat.key}
              className="flex items-center gap-1.5 text-[11px] text-ink-secondary tabular-nums"
            >
              <span
                className="inline-block h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: cat.color }}
                aria-hidden="true"
              />
              <span>
                {cat.label} ({cat.count})
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
