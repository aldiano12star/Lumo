import type { AmbientChannelKey, AmbientChannels } from "@/lib/lab-flags";

export type SfxKind =
  | "tap"
  | "toggle"
  | "habitStep"
  | "complete"
  | "waterDrop"
  | "lumoPoke"
  | "questWin"
  | "levelUp";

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

interface AmbientRig {
  masterGain: GainNode;
  channelGains: Record<AmbientChannelKey, GainNode>;
  sources: AudioScheduledSourceNode[];
  lfoNodes: OscillatorNode[];
  allNodes: AudioNode[];
}

class LumoAudioEngine {
  private ctx: AudioContext | null = null;
  private ambientRig: AmbientRig | null = null;
  private isAmbientActive = false;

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

  private createNoiseBuffer(
    ctx: AudioContext,
    kind: "white" | "pink" | "brown",
    seconds = 3
  ): AudioBuffer {
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    if (kind === "white") {
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    } else if (kind === "pink") {
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.95 * b2 + white * 0.048;
        data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.12) * 1.4));
      }
    } else {
      let lastOut = 0;
      for (let i = 0; i < length; i++) {
        const white = Math.random() * 2 - 1;
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = Math.max(-1, Math.min(1, lastOut * 3.1));
      }
    }

    return buffer;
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
    filter.frequency.setValueAtTime(params.cutoffHz ?? 2200, now);

    const safePeak = Math.max(0.0001, params.peakGain);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(safePeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + params.duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + params.duration + 0.02);
  }

  public playSfx(kind: SfxKind, options: SfxOptions = {}): void {
    const volume = Math.max(0, Math.min(1, options.volume ?? 0.55));
    if (volume <= 0) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    const v = volume * 0.24;

    switch (kind) {
      case "tap": {
        this.playWarmTone(ctx, {
          freq: 280,
          endFreq: 165,
          type: "triangle",
          duration: 0.048,
          peakGain: v * 0.72,
          cutoffHz: 1100,
        });
        break;
      }

      case "toggle": {
        this.playWarmTone(ctx, {
          freq: 380,
          type: "sine",
          duration: 0.036,
          peakGain: v * 0.55,
          cutoffHz: 1400,
        });
        this.playWarmTone(ctx, {
          freq: 540,
          type: "sine",
          startOffset: 0.024,
          duration: 0.042,
          peakGain: v * 0.55,
          cutoffHz: 1600,
        });
        break;
      }

      case "habitStep": {
        const freq = getHabitStepFrequency(options.step, options.total);
        this.playWarmTone(ctx, {
          freq,
          type: "triangle",
          duration: 0.16,
          peakGain: v * 0.85,
          cutoffHz: 2000,
        });
        this.playWarmTone(ctx, {
          freq: freq * 2,
          type: "sine",
          duration: 0.09,
          peakGain: v * 0.18,
          cutoffHz: 2600,
        });
        break;
      }

      case "complete": {
        // Warm marimba chime chord (C5 -> E5 -> G5)
        const notes = [523.25, 659.25, 783.99];
        notes.forEach((freq, idx) => {
          this.playWarmTone(ctx, {
            freq,
            type: "triangle",
            startOffset: idx * 0.065,
            duration: 0.24,
            peakGain: v * 0.75,
            cutoffHz: 1900,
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

  private buildAmbientRig(ctx: AudioContext): AmbientRig {
    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.0001, ctx.currentTime);
    masterGain.connect(ctx.destination);

    const sources: AudioScheduledSourceNode[] = [];
    const lfoNodes: OscillatorNode[] = [];
    const allNodes: AudioNode[] = [masterGain];

    const makeChannelGain = () => {
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.connect(masterGain);
      allNodes.push(g);
      return g;
    };

    // 1. Rain (gentle bandpass/lowpass white noise with slow LFO swell)
    const rainGain = makeChannelGain();
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this.createNoiseBuffer(ctx, "white", 3.5);
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = "bandpass";
    rainFilter.frequency.setValueAtTime(1150, ctx.currentTime);
    rainFilter.Q.setValueAtTime(0.65, ctx.currentTime);
    const rainLfo = ctx.createOscillator();
    const rainLfoGain = ctx.createGain();
    rainLfo.type = "sine";
    rainLfo.frequency.setValueAtTime(0.11, ctx.currentTime);
    rainLfoGain.gain.setValueAtTime(220, ctx.currentTime);
    rainLfo.connect(rainLfoGain);
    rainLfoGain.connect(rainFilter.frequency);
    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainSrc.start();
    rainLfo.start();
    sources.push(rainSrc);
    lfoNodes.push(rainLfo);
    allNodes.push(rainFilter, rainLfoGain);

    // 2. Cozy Pad (warm detuned Cmaj9 chord -> 600Hz lowpass + breathing LFO)
    const cozyPadGain = makeChannelGain();
    const padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.setValueAtTime(560, ctx.currentTime);
    padFilter.Q.setValueAtTime(0.8, ctx.currentTime);
    const padLfo = ctx.createOscillator();
    const padLfoGain = ctx.createGain();
    padLfo.type = "sine";
    padLfo.frequency.setValueAtTime(0.08, ctx.currentTime);
    padLfoGain.gain.setValueAtTime(140, ctx.currentTime);
    padLfo.connect(padLfoGain);
    padLfoGain.connect(padFilter.frequency);
    padFilter.connect(cozyPadGain);
    padLfo.start();
    lfoNodes.push(padLfo);
    allNodes.push(padFilter, padLfoGain);

    // C3, G3, B3, D4, E4 (Cmaj9 cozy menu chord)
    const padVoices: Array<{ freq: number; type: OscillatorType; detune: number; level: number }> = [
      { freq: 130.81, type: "sine", detune: -3, level: 0.22 },
      { freq: 196.0, type: "triangle", detune: 4, level: 0.14 },
      { freq: 246.94, type: "sine", detune: -4, level: 0.12 },
      { freq: 293.66, type: "sine", detune: 3, level: 0.1 },
      { freq: 329.63, type: "triangle", detune: -2, level: 0.08 },
    ];
    for (const v of padVoices) {
      const osc = ctx.createOscillator();
      const vg = ctx.createGain();
      osc.type = v.type;
      osc.frequency.setValueAtTime(v.freq, ctx.currentTime);
      osc.detune.setValueAtTime(v.detune, ctx.currentTime);
      vg.gain.setValueAtTime(v.level, ctx.currentTime);
      osc.connect(vg);
      vg.connect(padFilter);
      osc.start();
      sources.push(osc);
      allNodes.push(vg);
    }

    // 3. Night Wind (pink noise sweeping smoothly)
    const nightWindGain = makeChannelGain();
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this.createNoiseBuffer(ctx, "pink", 4.0);
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.setValueAtTime(380, ctx.currentTime);
    windFilter.Q.setValueAtTime(1.4, ctx.currentTime);
    const windLfo = ctx.createOscillator();
    const windLfoGain = ctx.createGain();
    windLfo.type = "sine";
    windLfo.frequency.setValueAtTime(0.06, ctx.currentTime);
    windLfoGain.gain.setValueAtTime(180, ctx.currentTime);
    windLfo.connect(windLfoGain);
    windLfoGain.connect(windFilter.frequency);
    windSrc.connect(windFilter);
    windFilter.connect(nightWindGain);
    windSrc.start();
    windLfo.start();
    sources.push(windSrc);
    lfoNodes.push(windLfo);
    allNodes.push(windFilter, windLfoGain);

    // 4. Brown Noise (deep calming focus floor)
    const brownNoiseGain = makeChannelGain();
    const brownSrc = ctx.createBufferSource();
    brownSrc.buffer = this.createNoiseBuffer(ctx, "brown", 4.0);
    brownSrc.loop = true;
    const brownFilter = ctx.createBiquadFilter();
    brownFilter.type = "lowpass";
    brownFilter.frequency.setValueAtTime(260, ctx.currentTime);
    brownSrc.connect(brownFilter);
    brownFilter.connect(brownNoiseGain);
    brownSrc.start();
    sources.push(brownSrc);
    allNodes.push(brownFilter);

    return {
      masterGain,
      channelGains: {
        rain: rainGain,
        cozyPad: cozyPadGain,
        nightWind: nightWindGain,
        brownNoise: brownNoiseGain,
      },
      sources,
      lfoNodes,
      allNodes,
    };
  }

  public startOrUpdateAmbient(params: {
    playing: boolean;
    muted: boolean;
    ambientVolume: number;
    channels: AmbientChannels;
  }): void {
    const { playing, muted, ambientVolume, channels } = params;

    if (!playing || muted) {
      this.fadeOutAndStopAmbient();
      return;
    }

    const ctx = this.ensureContext();
    if (!ctx) return;

    if (!this.ambientRig) {
      this.ambientRig = this.buildAmbientRig(ctx);
    }

    this.isAmbientActive = true;
    const now = ctx.currentTime;
    const safeMaster = Math.max(0.0001, Math.min(1, ambientVolume) * 0.45);
    this.ambientRig.masterGain.gain.cancelScheduledValues(now);
    this.ambientRig.masterGain.gain.setValueAtTime(
      Math.max(0.0001, this.ambientRig.masterGain.gain.value),
      now
    );
    this.ambientRig.masterGain.gain.linearRampToValueAtTime(
      safeMaster,
      now + 0.16
    );

    const channelScale: Record<AmbientChannelKey, number> = {
      rain: 0.28,
      cozyPad: 0.55,
      nightWind: 0.32,
      brownNoise: 0.48,
    };

    (Object.keys(channelScale) as AmbientChannelKey[]).forEach((key) => {
      if (!this.ambientRig) return;
      const node = this.ambientRig.channelGains[key];
      const target = Math.max(
        0.0001,
        Math.max(0, Math.min(1, channels[key])) * channelScale[key]
      );
      node.gain.cancelScheduledValues(now);
      node.gain.setValueAtTime(Math.max(0.0001, node.gain.value), now);
      node.gain.linearRampToValueAtTime(target, now + 0.12);
    });
  }

  public fadeOutAndStopAmbient(): void {
    if (!this.ambientRig || !this.ctx) {
      this.isAmbientActive = false;
      return;
    }

    const rig = this.ambientRig;
    const ctx = this.ctx;
    this.ambientRig = null;
    this.isAmbientActive = false;

    const now = ctx.currentTime;
    try {
      rig.masterGain.gain.cancelScheduledValues(now);
      rig.masterGain.gain.setValueAtTime(
        Math.max(0.0001, rig.masterGain.gain.value),
        now
      );
      rig.masterGain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
    } catch {
      // Ignore gain scheduling errors during teardown
    }

    setTimeout(() => {
      for (const s of rig.sources) {
        try {
          s.stop();
        } catch {
          // Ignore already-stopped sources
        }
      }
      for (const lfo of rig.lfoNodes) {
        try {
          lfo.stop();
        } catch {
          // Ignore already-stopped oscillators
        }
      }
      for (const node of rig.allNodes) {
        try {
          node.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      }
    }, 180);
  }

  public getIsAmbientPlaying(): boolean {
    return this.isAmbientActive;
  }

  public dispose(): void {
    this.fadeOutAndStopAmbient();
    if (this.ctx) {
      const ctx = this.ctx;
      this.ctx = null;
      setTimeout(() => {
        void ctx.close().catch(() => {
          // Ignore close errors
        });
      }, 220);
    }
  }
}

export const audioEngine = new LumoAudioEngine();
