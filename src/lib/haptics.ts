export type HapticStyle = "light" | "medium" | "success";

/**
 * Triggers subtle device vibration when supported and reduced-motion is off.
 * Safe to call in any environment (SSR, iOS Safari, desktop browsers).
 */
export function triggerHaptic(style: HapticStyle = "light"): void {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return;
  }
  if (typeof navigator.vibrate !== "function") {
    return;
  }
  try {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      return;
    }
    if (style === "success") {
      navigator.vibrate([12, 35, 18]);
    } else if (style === "medium") {
      navigator.vibrate(20);
    } else {
      navigator.vibrate(10);
    }
  } catch {
    // Ignore unsupported or blocked vibration calls
  }
}
