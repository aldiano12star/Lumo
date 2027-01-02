import { describe, expect, it } from "vitest";
import { getHabitStepFrequency, PENTATONIC_SCALE_HZ } from "@/lib/audio-engine";
import { DEFAULT_LAB_STATE, normalizeLabState } from "@/lib/lab-flags";

describe("getHabitStepFrequency", () => {
  it("increases monotonically across steps 1..5 in C major pentatonic", () => {
    const freqs = [1, 2, 3, 4, 5].map((step) =>
      getHabitStepFrequency(step, 5)
    );

    for (let i = 1; i < freqs.length; i++) {
      expect(freqs[i]).toBeGreaterThan(freqs[i - 1]);
    }
    expect(freqs[0]).toBe(PENTATONIC_SCALE_HZ[0]);
    expect(freqs[freqs.length - 1]).toBe(
      PENTATONIC_SCALE_HZ[PENTATONIC_SCALE_HZ.length - 1]
    );
  });

  it("handles single-step habits and out-of-range inputs safely", () => {
    expect(getHabitStepFrequency(1, 1)).toBe(PENTATONIC_SCALE_HZ[2]);
    expect(getHabitStepFrequency(0, 0)).toBe(PENTATONIC_SCALE_HZ[2]);
    expect(getHabitStepFrequency(-5, 5)).toBe(PENTATONIC_SCALE_HZ[0]);
    expect(getHabitStepFrequency(99, 5)).toBe(
      PENTATONIC_SCALE_HZ[PENTATONIC_SCALE_HZ.length - 1]
    );
    expect(getHabitStepFrequency(Number.NaN, Number.NaN)).toBe(
      PENTATONIC_SCALE_HZ[2]
    );
  });
});

describe("normalizeLabState", () => {
  it("falls back to safe defaults on corrupt or missing input", () => {
    expect(normalizeLabState(null)).toEqual(DEFAULT_LAB_STATE);
    expect(normalizeLabState("corrupt-json")).toEqual(DEFAULT_LAB_STATE);
    expect(normalizeLabState([])).toEqual(DEFAULT_LAB_STATE);
  });

  it("clamps volume sliders to [0, 1] and forces ambientPlaying false on load", () => {
    const normalized = normalizeLabState({
      flags: {
        uiSfx: false,
        idleAmbient: true,
        weatherSky: true,
        fsrsCards: "invalid",
        themeStudio: "invalid",
        // Legacy removed / graduated flags in old localStorage must be safely ignored
        bossFight: true,
        mindmapCanvas: true,
        peakFocusAnalytics: true,
        offlineSync: true,
        breakMiniGame: true,
        passkeyAuth: true,
        receiptOcr: true,
        memoryForest: true,
        lumoWrapped: true,
        lumoRoom: true,
        holoCards: true,
      },
      audio: {
        muted: true,
        sfxVolume: 1.8,
        ambientPlaying: true,
        ambientVolume: -0.4,
        channels: {
          rain: 2,
          cozyPad: -1,
          nightWind: 0.42,
          brownNoise: "oops",
        },
      },
    });

    expect(normalized.flags.uiSfx).toBe(false);
    expect(normalized.flags.weatherSky).toBe(true);
    expect(normalized.flags.fsrsCards).toBe(true);
    expect(normalized.flags.themeStudio).toBe(true);
    expect(normalized.weatherLocation).toBeNull();
    expect("bossFight" in normalized.flags).toBe(false);
    expect("mindmapCanvas" in normalized.flags).toBe(false);
    expect("peakFocusAnalytics" in normalized.flags).toBe(false);
    expect("offlineSync" in normalized.flags).toBe(false);
    expect("breakMiniGame" in normalized.flags).toBe(false);
    expect("passkeyAuth" in normalized.flags).toBe(false);
    expect("receiptOcr" in normalized.flags).toBe(false);
    expect("memoryForest" in normalized.flags).toBe(false);
    expect("lumoWrapped" in normalized.flags).toBe(false);
    expect("lumoRoom" in normalized.flags).toBe(false);
    expect("holoCards" in normalized.flags).toBe(false);
    expect(normalized.audio.muted).toBe(true);
    expect(normalized.audio.sfxVolume).toBe(1);
    expect(normalized.audio.ambientPlaying).toBe(false);
    expect(normalized.audio.ambientVolume).toBe(0);
    expect(normalized.audio.channels).toEqual({
      rain: 1,
      cozyPad: 0,
      nightWind: 0.42,
      brownNoise: 0,
    });
  });
});
