"use client";

export type CelebrationKind = "habit_all" | "level_up";

const LUMO_WARM_COLORS = [
  "#D86A4C", // Terracotta
  "#E58267", // Soft Terracotta
  "#F0A848", // Golden Honey
  "#F6B26B", // Warm Peach
  "#FFFBF4", // Warm Ivory
  "#52B788", // Soft Sage Success
];

/**
 * Dynamically imports canvas-confetti only when a celebration happens.
 * Safe in SSR, reduced-motion, and constrained browsers.
 */
export async function fireCelebration(kind: CelebrationKind): Promise<void> {
  if (typeof window === "undefined") return;

  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const confettiModule = await import("canvas-confetti");
    const confetti = confettiModule.default;

    if (kind === "level_up") {
      confetti({
        particleCount: 68,
        spread: 72,
        startVelocity: 32,
        origin: { y: 0.55 },
        colors: LUMO_WARM_COLORS,
        disableForReducedMotion: true,
        ticks: 160,
        scalar: 0.95,
      });
      return;
    }

    // habit_all — gentle twin warm burst
    confetti({
      particleCount: 46,
      spread: 58,
      startVelocity: 26,
      origin: { y: 0.65 },
      colors: LUMO_WARM_COLORS,
      disableForReducedMotion: true,
      ticks: 130,
      scalar: 0.85,
    });
  } catch {
    // Never interrupt user actions if confetti fails to load
  }
}
