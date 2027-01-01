"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import { useLab } from "@/components/lab/LabProvider";
import { LumoCanvasMascot } from "@/components/lumo/LumoCanvasMascot";
import type { LumoExpression } from "@/lib/lumo-dialogue";
import {
  mapExpressionToMood,
  resolveMascotAccessory,
  RIVE_MASCOT_CONTRACT,
  type MascotAccessory,
  type MascotMood,
} from "@/lib/lumo-mascot";
import type { WeatherGroup } from "@/lib/weather-sky";

const LumoRiveMascot = dynamic(
  () => import("@/components/lumo/LumoRiveMascot"),
  {
    ssr: false,
    loading: () => null,
  }
);

/**
 * Progressive Rive-ready Lumo Mascot adapter:
 * 1. If a local preview `.riv` URL is passed (from /lab Studio) OR
 *    `public/rive/lumo-mascot.riv` exists on the server (detected in DashboardLayout
 *    with zero 404 console noise), render with `@rive-app/react-canvas-lite`.
 * 2. Otherwise (or on load error), render the HiDPI Canvas 2D procedural engine.
 */
export interface LumoAvatarProps {
  expression?: LumoExpression;
  moodOverride?: MascotMood;
  accessoryOverride?: MascotAccessory | "auto";
  weatherGroup?: WeatherGroup | null;
  isFocusing?: boolean;
  customRivUrl?: string | null;
  size?: number;
  tapAnimationKey?: number;
  className?: string;
}

export function LumoAvatar({
  expression = "IDLE",
  moodOverride,
  accessoryOverride = "auto",
  weatherGroup = null,
  isFocusing = false,
  customRivUrl = null,
  size = 76,
  tapAnimationKey = 0,
  className = "",
}: LumoAvatarProps) {
  const { state: labState, hasBundledMascotRiv } = useLab();
  const [rivFailedUrl, setRivFailedUrl] = useState<string | null>(null);

  const mood: MascotMood = moodOverride ?? mapExpressionToMood(expression);
  const effectiveFocusing = isFocusing || expression === "FOCUS";
  const accessory = resolveMascotAccessory({
    mood,
    weatherGroup,
    isFocusing: effectiveFocusing,
    override: accessoryOverride,
  });

  const targetRivSrc =
    customRivUrl ??
    (labState.flags.riveMascot && hasBundledMascotRiv
      ? RIVE_MASCOT_CONTRACT.src
      : null);

  const shouldUseRive = Boolean(targetRivSrc) && rivFailedUrl !== targetRivSrc;

  if (shouldUseRive && targetRivSrc) {
    return (
      <LumoRiveMascot
        key={targetRivSrc}
        src={targetRivSrc}
        mood={mood}
        size={size}
        pokeCount={tapAnimationKey}
        isRaining={weatherGroup === "rain" || weatherGroup === "storm"}
        isFocusing={effectiveFocusing}
        className={className}
        ariaLabel={`Lumo ekspresi ${mood}`}
        onError={() => setRivFailedUrl(targetRivSrc)}
      />
    );
  }

  return (
    <LumoCanvasMascot
      mood={mood}
      accessory={accessory}
      size={size}
      pokeCount={tapAnimationKey}
      className={className}
      ariaLabel={`Lumo ekspresi ${mood}`}
    />
  );
}
