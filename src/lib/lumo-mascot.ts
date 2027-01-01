import type { LumoExpression } from "@/lib/lumo-dialogue";
import type { WeatherGroup } from "@/lib/weather-sky";

export type MascotMood =
  | "happy"
  | "calm"
  | "excited"
  | "sleepy"
  | "proud"
  | "focus";

export type MascotAccessory =
  | "none"
  | "glasses"
  | "umbrella"
  | "crown"
  | "sleepCap";

export const MASCOT_MOODS: readonly MascotMood[] = [
  "happy",
  "calm",
  "excited",
  "sleepy",
  "proud",
  "focus",
] as const;

export const MASCOT_ACCESSORIES: readonly MascotAccessory[] = [
  "none",
  "glasses",
  "umbrella",
  "crown",
  "sleepCap",
] as const;

export const RIVE_MASCOT_CONTRACT = {
  src: "/rive/lumo-mascot.riv",
  stateMachineName: "LumoStateMachine",
  inputs: {
    moodIndex: "moodIndex", // Number 0..5 matching MASCOT_MOODS order
    lookX: "lookX", // Number -1..1
    lookY: "lookY", // Number -1..1
    poke: "poke", // Trigger
    isRaining: "isRaining", // Boolean
    isFocusing: "isFocusing", // Boolean
  },
} as const;

export function getMoodIndex(mood: MascotMood): number {
  const idx = MASCOT_MOODS.indexOf(mood);
  return idx >= 0 ? idx : 1; // fallback "calm"
}

export function mapExpressionToMood(expression: LumoExpression): MascotMood {
  switch (expression) {
    case "HAPPY":
    case "WINK":
    case "BLUSH":
      return "happy";
    case "CHEER":
      return "excited";
    case "SLEEPY":
      return "sleepy";
    case "FOCUS":
    case "THINKING":
    case "LISTENING":
      return "focus";
    case "BRIEFING":
      return "proud";
    case "DIZZY":
      return "excited";
    case "IDLE":
    default:
      return "calm";
  }
}

export interface Point2D {
  x: number;
  y: number;
}

/**
 * Computes clamped eye pupil offset toward pointer position.
 * Guaranteed safe against NaN, Infinity, or non-positive maxRadius.
 */
export function computeEyeOffset(
  pointer: Point2D,
  center: Point2D,
  maxRadius: number
): Point2D {
  if (
    !Number.isFinite(maxRadius) ||
    maxRadius <= 0 ||
    !Number.isFinite(pointer.x) ||
    !Number.isFinite(pointer.y) ||
    !Number.isFinite(center.x) ||
    !Number.isFinite(center.y)
  ) {
    return { x: 0, y: 0 };
  }

  const dx = pointer.x - center.x;
  const dy = pointer.y - center.y;
  const dist = Math.hypot(dx, dy);

  if (!Number.isFinite(dist) || dist === 0) {
    return { x: 0, y: 0 };
  }

  // Smooth response curve: full reach around ~140px distance
  const normalizedScale = Math.min(1, dist / 140);
  const clampedDist = normalizedScale * maxRadius;
  const ratio = clampedDist / dist;

  return {
    x: dx * ratio,
    y: dy * ratio,
  };
}

export function resolveMascotAccessory(params: {
  mood: MascotMood;
  weatherGroup?: WeatherGroup | null;
  isFocusing?: boolean;
  override?: MascotAccessory | "auto" | null;
}): MascotAccessory {
  const { mood, weatherGroup = null, isFocusing = false, override = "auto" } =
    params;

  if (override && override !== "auto") {
    return override;
  }

  if (isFocusing || mood === "focus") {
    return "glasses";
  }

  if (weatherGroup === "rain" || weatherGroup === "storm") {
    return "umbrella";
  }

  if (mood === "sleepy") {
    return "sleepCap";
  }

  if (mood === "proud" || mood === "excited") {
    return "crown";
  }

  return "none";
}
