import { describe, expect, it } from "vitest";
import {
  computeSymmetricWaveHeights,
  mergeSpeechTranscript,
} from "@/lib/quick-capture-voice";

describe("computeSymmetricWaveHeights", () => {
  it("produces 7 symmetrical bars with center tallest and tapering outward", () => {
    const heights = computeSymmetricWaveHeights({
      barCount: 7,
      phase: 0,
      isSpeaking: true,
      isReducedMotion: true,
    });
    expect(heights).toHaveLength(7);
    expect(heights[0]).toBe(heights[6]);
    expect(heights[1]).toBe(heights[5]);
    expect(heights[2]).toBe(heights[4]);
    expect(heights[3]).toBeGreaterThan(heights[2]);
    expect(heights[2]).toBeGreaterThan(heights[1]);
    expect(heights[1]).toBeGreaterThan(heights[0]);
  });

  it("keeps animated heights strictly within [0.22, 1] and louder while speaking", () => {
    const quiet = computeSymmetricWaveHeights({
      barCount: 7,
      phase: 1.2,
      isSpeaking: false,
    });
    const speaking = computeSymmetricWaveHeights({
      barCount: 7,
      phase: 1.2,
      isSpeaking: true,
    });

    for (let i = 0; i < 7; i++) {
      expect(quiet[i]).toBeGreaterThanOrEqual(0.22);
      expect(quiet[i]).toBeLessThanOrEqual(1);
      expect(speaking[i]).toBeGreaterThanOrEqual(0.22);
      expect(speaking[i]).toBeLessThanOrEqual(1);
    }
    expect(speaking[3]).toBeGreaterThan(quiet[3]);
  });
});

describe("mergeSpeechTranscript", () => {
  it("merges chunks cleanly without duplicating trailing phrases or extra whitespace", () => {
    expect(mergeSpeechTranscript("", "  beli es teh 5rb  ")).toBe(
      "beli es teh 5rb"
    );
    expect(mergeSpeechTranscript("beli es teh", "es teh")).toBe("beli es teh");
    expect(mergeSpeechTranscript("beli es", "beli es teh 5rb")).toBe(
      "beli es teh 5rb"
    );
    expect(mergeSpeechTranscript("beli es teh", "tunai")).toBe(
      "beli es teh tunai"
    );
  });
});
