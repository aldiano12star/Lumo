/**
 * Pure helpers for Quick Capture voice UX (0 browser/DOM dependencies).
 */

const SYMMETRIC_PROFILE_7 = [0.34, 0.56, 0.82, 1.0, 0.82, 0.56, 0.34] as const;

/**
 * Generates normalized bar heights [0.22..1] symmetrical from center outward.
 * Ensures voice waveforms never bias to the left on mobile speech capture.
 */
export function computeSymmetricWaveHeights(params: {
  barCount?: number;
  phase: number;
  isSpeaking: boolean;
  isReducedMotion?: boolean;
}): number[] {
  const count = Math.max(3, Math.round(params.barCount ?? 7));
  const center = (count - 1) / 2;

  return Array.from({ length: count }, (_, idx) => {
    const distNorm = center > 0 ? Math.abs(idx - center) / center : 0;
    const base =
      count === 7
        ? SYMMETRIC_PROFILE_7[idx]
        : Math.max(0.32, 1 - distNorm * 0.66);

    if (params.isReducedMotion) {
      return Math.round(base * (params.isSpeaking ? 0.78 : 0.45) * 100) / 100;
    }

    const wave = 0.5 + 0.5 * Math.sin(params.phase - distNorm * 1.9);
    const amp = params.isSpeaking
      ? 0.42 + wave * 0.58
      : 0.28 + wave * 0.26;
    const clamped = Math.max(0.22, Math.min(1, base * amp));
    return Math.round(clamped * 100) / 100;
  });
}

/**
 * Appends a finalized SpeechRecognition chunk cleanly without duplicate trailing phrases
 * or redundant spaces (common on Chrome Android continuous mode restarts).
 */
export function mergeSpeechTranscript(
  existingText: string,
  newFinalChunk: string,
  maxLength = 1000
): string {
  const base = existingText.trim().replace(/\s+/g, " ");
  const chunk = newFinalChunk.trim().replace(/\s+/g, " ");
  if (!chunk) return base.slice(0, maxLength);
  if (!base) return chunk.slice(0, maxLength);

  const baseLower = base.toLowerCase();
  const chunkLower = chunk.toLowerCase();

  // Android Chrome may re-emit the exact trailing phrase on commit
  if (baseLower === chunkLower || baseLower.endsWith(` ${chunkLower}`)) {
    return base.slice(0, maxLength);
  }
  if (chunkLower.startsWith(`${baseLower} `)) {
    return chunk.slice(0, maxLength);
  }

  return `${base} ${chunk}`.slice(0, maxLength);
}
