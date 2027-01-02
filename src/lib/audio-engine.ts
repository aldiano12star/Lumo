export type SfxKind =
  | "tap"
  | "toggle"
  | "habitStep"
  | "habitUndo"
  | "complete"
  | "waterDrop"
  | "lumoPoke"
  | "questWin"
  | "levelUp"
  | "bubblePop"
  | "sandStone"
  | "notificationChime";

export interface SfxOptions {
  step?: number;
  total?: number;
  volume?: number;
}

// Warm C-major pentatonic scale (C5, D5, E5, G5, A5, C6)
export const PENTATONIC_SCALE_HZ = [
  523.25, 587.33, 659.25, 783.99, 880.0, 1046.5,
] as const;

/**
 * Maps habit counter progress (step/total) monotonically onto C-major pentatonic scale.
 */
export function getHabitStepFrequency(step = 1, total = 5): number {
  const safeTotal =
    typeof total === "number" && Number.isFinite(total) && total > 1
      ? Math.round(total)
      : 1;
  const safeStep =
    typeof step === "number" && Number.isFinite(step) ? step : 1;

  if (safeTotal <= 1) {
    return PENTATONIC_SCALE_HZ[2]; // E5 warm single chime
  }

  const clampedStep = Math.max(1, Math.min(safeTotal, safeStep));
  const ratio = (clampedStep - 1) / (safeTotal - 1);
  const idx = Math.min(
    PENTATONIC_SCALE_HZ.length - 1,
    Math.round(ratio * (PENTATONIC_SCALE_HZ.length - 1))
  );
  return PENTATONIC_SCALE_HZ[idx];
}

class LumoAudioEngine {
  private ctx: AudioContext | null = null;
  private lastSfxAtMs = 0;

  public getLastSfxAt(): number {
    return this.lastSfxAtMs;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {
        // Ignore resume rejection if browser requires gesture
      });
    }

    return this.ctx;
  }

  private playWarmTone(
    ctx: AudioContext,
    params: {
      freq: number;
      endFreq?: number;
      type?: "sine" | "triangle";
      startOffset?: number;
      duration: number;
      peakGain: number;
      cutoffHz?: number;
      attackSec?: number;
    }
  ): void {
    const now = ctx.currentTime + (params.startOffset ?? 0);
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = params.type ?? "sine";
    osc.frequency.setValueAtTime(params.freq, now);
    if (params.endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, params.endFreq),
        now + params.duration
      );
    }

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(params.cutoffHz ?? 3400, now);

    const safePeak = Math.min(0.45, Math.max(0.0001, params.peakGain));
    const attack = Math.max(0.003, Math.min(0.02, params.attackSec ?? 0.005));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safePeak, now + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + params.duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + params.duration + 0.02);
  }

  public playSfx(kind: SfxKind, options: SfxOptions = {}): void {
    const volume = Math.max(0, Math.min(1, options.volume ?? 0.62));
    if (volume <= 0) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (typeof performance !== "undefined") {
      this.lastSfxAtMs = performance.now();
    }

    // Tuned for clarity on small mobile speakers without harshness or clipping
    const v = volume * 0.34;

    switch (kind) {
      case "tap": {
        // Crisp warm wood-pop audible on phone speakers (680Hz -> 920Hz + subtle overtone)
        this.playWarmTone(ctx, {
          freq: 680,
          endFreq: 920,
          type: "triangle",
          duration: 0.055,
          peakGain: v * 0.85,
          cutoffHz: 3200,
          attackSec: 0.004,
        });
        this.playWarmTone(ctx, {
          freq: 1360,
          endFreq: 1640,
          type: "sine",
          duration: 0.036,
          peakGain: v * 0.24,
          cutoffHz: 4200,
          attackSec: 0.004,
        });
        break;
      }

      case "toggle": {
        // Crisp micro two-note chime (740Hz -> 1046.5Hz)
        this.playWarmTone(ctx, {
          freq: 740,
          type: "triangle",
          duration: 0.048,
          peakGain: v * 0.72,
          cutoffHz: 3400,
          attackSec: 0.004,
        });
        this.playWarmTone(ctx, {
          freq: 1046.5,
          type: "sine",
          startOffset: 0.032,
          duration: 0.068,
          peakGain: v * 0.66,
          cutoffHz: 3800,
          attackSec: 0.004,
        });
        break;
      }

      case "habitStep": {
        const freq = getHabitStepFrequency(options.step, options.total);
        this.playWarmTone(ctx, {
          freq,
          type: "triangle",
          duration: 0.16,
          peakGain: v * 0.88,
          cutoffHz: 3200,
          attackSec: 0.005,
        });
        this.playWarmTone(ctx, {
          freq: freq * 2,
          type: "sine",
          duration: 0.1,
          peakGain: v * 0.26,
          cutoffHz: 4200,
          attackSec: 0.004,
        });
        break;
      }

      case "habitUndo": {
        // Soft descending marimba cue (587Hz -> 440Hz + light overtone)
        this.playWarmTone(ctx, {
          freq: 587.33,
          endFreq: 493.88,
          type: "triangle",
          duration: 0.09,
          peakGain: v * 0.68,
          cutoffHz: 2600,
          attackSec: 0.005,
        });
        this.playWarmTone(ctx, {
          freq: 493.88,
          endFreq: 440,
          type: "sine",
          startOffset: 0.038,
          duration: 0.095,
          peakGain: v * 0.5,
          cutoffHz: 2400,
          attackSec: 0.005,
        });
        break;
      }

      case "complete": {
        // Warm bright marimba triad (C5 -> E5 -> G5 + subtle shimmer overtone)
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          this.playWarmTone(ctx, {
            freq,
            type: "triangle",
            startOffset: idx * 0.06,
            duration: 0.22,
            peakGain: v * 0.82,
            cutoffHz: 3200,
            attackSec: 0.005,
          });
          this.playWarmTone(ctx, {
            freq: freq * 2,
            type: "sine",
            startOffset: idx * 0.06,
            duration: 0.12,
            peakGain: v * 0.18,
            cutoffHz: 4200,
            attackSec: 0.004,
          });
        });
        break;
      }

      case "waterDrop": {
        // Soft rising droplet pitch sweep
        this.playWarmTone(ctx, {
          freq: 340,
          endFreq: 920,
          type: "sine",
          duration: 0.14,
          peakGain: v * 0.65,
          cutoffHz: 2200,
        });
        this.playWarmTone(ctx, {
          freq: 560,
          endFreq: 1180,
          type: "sine",
          startOffset: 0.075,
          duration: 0.11,
          peakGain: v * 0.4,
          cutoffHz: 2400,
        });
        break;
      }

      case "lumoPoke": {
        // Cute rounded bloop
        this.playWarmTone(ctx, {
          freq: 290,
          endFreq: 520,
          type: "sine",
          duration: 0.095,
          peakGain: v * 0.75,
          cutoffHz: 1500,
        });
        this.playWarmTone(ctx, {
          freq: 520,
          endFreq: 420,
          type: "triangle",
          startOffset: 0.075,
          duration: 0.09,
          peakGain: v * 0.32,
          cutoffHz: 1400,
        });
        break;
      }

      case "bubblePop": {
        const rawStep =
          typeof options.step === "number" && Number.isFinite(options.step)
            ? Math.abs(Math.round(options.step))
            : 1;
        const baseFreq = PENTATONIC_SCALE_HZ[rawStep % PENTATONIC_SCALE_HZ.length];
        this.playWarmTone(ctx, {
          freq: baseFreq * 0.62,
          endFreq: baseFreq * 1.18,
          type: "sine",
          duration: 0.075,
          peakGain: v * 0.68,
          cutoffHz: 1850,
        });
        break;
      }

      case "sandStone": {
        this.playWarmTone(ctx, {
          freq: 165,
          endFreq: 86,
          type: "triangle",
          duration: 0.075,
          peakGain: v * 0.85,
          cutoffHz: 680,
        });
        this.playWarmTone(ctx, {
          freq: 315,
          endFreq: 185,
          type: "sine",
          startOffset: 0.012,
          duration: 0.055,
          peakGain: v * 0.34,
          cutoffHz: 950,
        });
        break;
      }

      case "notificationChime": {
        this.playWarmTone(ctx, {
          freq: 880,
          type: "sine",
          duration: 0.24,
          peakGain: v * 0.72,
          cutoffHz: 3200,
        });
        this.playWarmTone(ctx, {
          freq: 1318.51,
          type: "sine",
          startOffset: 0.11,
          duration: 0.34,
          peakGain: v * 0.62,
          cutoffHz: 3600,
        });
        break;
      }

      case "questWin":
      case "levelUp": {
        // Cozy RPG arpeggio (C5, E5, G5, B5, C6)
        const arp =
          kind === "levelUp"
            ? [523.25, 659.25, 783.99, 987.77, 1046.5]
            : [523.25, 659.25, 783.99, 1046.5];
        arp.forEach((freq, idx) => {
          this.playWarmTone(ctx, {
            freq,
            type: idx === arp.length - 1 ? "sine" : "triangle",
            startOffset: idx * 0.078,
            duration: idx === arp.length - 1 ? 0.36 : 0.2,
            peakGain: v * (idx === arp.length - 1 ? 0.85 : 0.65),
            cutoffHz: 2200,
          });
        });
        break;
      }
    }
  }

  public dispose(): void {
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      void ctx.close().catch(() => {
        // Ignore close errors
      });
    }
  }
}

export const audioEngine = new LumoAudioEngine();
