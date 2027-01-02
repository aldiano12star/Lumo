"use client";

import { useState } from "react";
import { Feather } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { BubblePopGame } from "@/components/lab/BubblePopGame";
import { ZenSandCanvas } from "@/components/lab/ZenSandCanvas";

export interface ZenBreakCardProps {
  embedded?: boolean;
}

type BreakMode = "bubbles" | "sand";

export default function ZenBreakCard({ embedded = false }: ZenBreakCardProps) {
  const { state, setFlag, playSfx } = useLab();
  const [mode, setMode] = useState<BreakMode>("bubbles");

  if (!embedded && !state.flags.zenBreak) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Jeda Anti-Stres
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          data-sfx="custom"
          onClick={() => {
            setFlag("zenBreak", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  const inner = (
    <div className="space-y-4">
      {!embedded && (
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Feather className="h-5 w-5 text-primary shrink-0" />
            <div className="min-w-0 flex-1">
              <h2 className="text-base font-bold text-ink truncate">
                Jeda Anti-Stres
              </h2>
              <p className="text-xs text-ink-muted truncate">
                Tanpa skor, tanpa timer • khusus menenangkan pikiran
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-primary/10 text-primary text-[10px] font-semibold whitespace-nowrap shrink-0">
            Relaksasi
          </span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-sfx="custom"
          aria-pressed={mode === "bubbles"}
          onClick={() => {
            setMode("bubbles");
            playSfx("toggle");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
            mode === "bubbles"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
          }`}
        >
          Gelembung Cahaya
        </button>

        <button
          type="button"
          data-sfx="custom"
          aria-pressed={mode === "sand"}
          onClick={() => {
            setMode("sand");
            playSfx("toggle");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
            mode === "sand"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
          }`}
        >
          Taman Pasir Zen
        </button>
      </div>

      {mode === "bubbles" ? <BubblePopGame /> : <ZenSandCanvas />}
    </div>
  );

  if (embedded) {
    return inner;
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs">
      {inner}
    </section>
  );
}
