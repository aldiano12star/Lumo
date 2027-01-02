import { describe, expect, it } from "vitest";
import { getHabitStepFrequency, PENTATONIC_SCALE_HZ } from "@/lib/audio-engine";
import {
  buildAvailableBgmTracks,
  getNextAvailableBgmTrack,
  resolveActiveBgmTrack,
} from "@/lib/bgm-tracks";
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

describe("bgm-tracks helpers", () => {
  it("detects .mp3/.ogg candidates per slot without missing-file errors", () => {
    const tracks = buildAvailableBgmTracks(
      (filename) => filename === "idle-1.mp3" || filename === "focus-1.ogg"
    );
    expect(tracks).toHaveLength(3);
    expect(tracks[0]).toMatchObject({
      id: "idle-1",
      available: true,
      src: "/audio/idle-1.mp3",
    });
    expect(tracks[1]).toMatchObject({
      id: "idle-2",
      available: false,
      src: null,
    });
    expect(tracks[2]).toMatchObject({
      id: "focus-1",
      available: true,
      src: "/audio/focus-1.ogg",
    });
  });

  it("resolves preferred track with fallback and handles all-empty slots", () => {
    const partial = buildAvailableBgmTracks(
      (filename) => filename === "idle-1.mp3" || filename === "focus-1.ogg"
    );
    expect(resolveActiveBgmTrack("focus-1", partial)?.id).toBe("focus-1");
    expect(resolveActiveBgmTrack("idle-2", partial)?.id).toBe("idle-1");

    const empty = buildAvailableBgmTracks(() => false);
    expect(resolveActiveBgmTrack("idle-1", empty)).toBeNull();
  });

  it("cycles cleanly across available tracks only", () => {
    const twoTracks = buildAvailableBgmTracks(
      (filename) => filename === "idle-1.mp3" || filename === "focus-1.mp3"
    );
    expect(getNextAvailableBgmTrack("idle-1", twoTracks)?.id).toBe("focus-1");
    expect(getNextAvailableBgmTrack("focus-1", twoTracks)?.id).toBe("idle-1");
    expect(getNextAvailableBgmTrack("idle-2", twoTracks)?.id).toBe("idle-1");

    const singleTrack = buildAvailableBgmTracks(
      (filename) => filename === "idle-2.ogg"
    );
    expect(getNextAvailableBgmTrack("idle-2", singleTrack)?.id).toBe("idle-2");

    const empty = buildAvailableBgmTracks(() => false);
    expect(getNextAvailableBgmTrack("idle-1", empty)).toBeNull();
  });
});

describe("normalizeLabState", () => {
  it("falls back to safe defaults with balanced internal audio levels on corrupt or missing input", () => {
    expect(DEFAULT_LAB_STATE.audio).toEqual({
      muted: false,
      bgmEnabled: true,
      bgmVolume: 0.35,
      activeTrackId: "idle-1",
      sfxEnabled: true,
      sfxVolume: 0.62,
    });
    expect(normalizeLabState(null)).toEqual(DEFAULT_LAB_STATE);
    expect(normalizeLabState("corrupt-json")).toEqual(DEFAULT_LAB_STATE);
    expect(normalizeLabState([])).toEqual(DEFAULT_LAB_STATE);
  });

  it("ignores legacy audio keys, preserves muted/sfxVolume, and clamps volumes to [0, 1]", () => {
    const normalized = normalizeLabState({
      flags: {
        uiSfx: false,
        idleAmbient: true,
        weatherSky: true,
        fsrsCards: "invalid",
        themeStudio: "invalid",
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
        bgmVolume: -0.4,
        bgmEnabled: false,
        sfxEnabled: "invalid",
        activeTrackId: "unknown-track",
        // Legacy procedural mixer keys must be safely ignored
        ambientPlaying: true,
        ambientVolume: 0.9,
        channels: {
          rain: 2,
          cozyPad: -1,
          nightWind: 0.42,
          brownNoise: "oops",
        },
      },
    });

    expect("uiSfx" in normalized.flags).toBe(false);
    expect("idleAmbient" in normalized.flags).toBe(false);
    expect(normalized.flags.weatherSky).toBe(true);
    expect(normalized.flags.fsrsCards).toBe(true);
    expect(normalized.flags.zenBreak).toBe(true);
    expect(normalized.flags.themeStudio).toBe(true);
    expect(normalized.weatherLocation).toBeNull();
    expect("bossFight" in normalized.flags).toBe(false);
    expect("lumoRoom" in normalized.flags).toBe(false);
    expect("holoCards" in normalized.flags).toBe(false);

    expect(normalized.audio).toEqual({
      muted: true,
      bgmEnabled: false,
      bgmVolume: 0,
      activeTrackId: "idle-1",
      sfxEnabled: true,
      sfxVolume: 1,
    });
    expect("ambientPlaying" in normalized.audio).toBe(false);
    expect("ambientVolume" in normalized.audio).toBe(false);
    expect("channels" in normalized.audio).toBe(false);
  });
});
