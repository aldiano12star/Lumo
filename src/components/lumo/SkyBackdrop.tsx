"use client";

import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  Moon,
  Sun,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import {
  getWibSkyPhase,
  mapWmoWeatherCode,
  type WeatherCodeInfo,
} from "@/lib/weather-sky";

function WeatherIcon({
  name,
}: {
  name: WeatherCodeInfo["iconName"] | "moon";
}) {
  switch (name) {
    case "sun":
      return <Sun className="h-3.5 w-3.5 text-accent-amber shrink-0" />;
    case "cloud-rain":
      return <CloudRain className="h-3.5 w-3.5 text-primary shrink-0" />;
    case "cloud-lightning":
      return <CloudLightning className="h-3.5 w-3.5 text-accent-amber shrink-0" />;
    case "cloud-fog":
      return <CloudFog className="h-3.5 w-3.5 text-ink-muted shrink-0" />;
    case "moon":
      return <Moon className="h-3.5 w-3.5 text-accent-amber shrink-0" />;
    default:
      return <Cloud className="h-3.5 w-3.5 text-ink-secondary shrink-0" />;
  }
}

export function SkyBackdropEffects() {
  const { state, isReady, weatherData } = useLab();
  if (!isReady || !state.flags.weatherSky) return null;

  const sky = getWibSkyPhase();
  const weatherInfo =
    weatherData?.ok && typeof weatherData.weatherCode === "number"
      ? mapWmoWeatherCode(weatherData.weatherCode)
      : null;

  const isRaining =
    weatherInfo?.group === "rain" || weatherInfo?.group === "storm";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl"
    >
      {/* Subtle warm radial light for dawn/dusk */}
      {(sky.phase === "dawn" || sky.phase === "dusk") && (
        <div
          className="absolute -top-10 -right-10 h-36 w-36 rounded-full opacity-35 dark:opacity-25"
          style={{
            background:
              "radial-gradient(circle, rgba(240, 168, 72, 0.55) 0%, rgba(229, 130, 103, 0) 70%)",
          }}
        />
      )}

      {/* Subtle twinkling night dots (honors prefers-reduced-motion) */}
      {sky.phase === "night" && !isRaining && (
        <>
          <span className="absolute top-5 right-10 h-1.5 w-1.5 rounded-full bg-accent-amber/40 dark:bg-[#FFE4A3]/55 motion-safe:animate-pulse" />
          <span
            className="absolute top-12 right-24 h-1 w-1 rounded-full bg-ink-muted/35 dark:bg-[#FFF8E1]/45 motion-safe:animate-pulse"
            style={{ animationDelay: "600ms" }}
          />
          <span
            className="absolute top-7 left-1/2 h-1 w-1 rounded-full bg-accent-amber/35 dark:bg-[#FFE4A3]/45 motion-safe:animate-pulse"
            style={{ animationDelay: "1200ms" }}
          />
        </>
      )}

      {/* Soft diagonal rain streaks when Open-Meteo reports rain/storm */}
      {isRaining && (
        <div className="absolute inset-0 opacity-25 dark:opacity-35">
          {[14, 30, 48, 66, 82].map((leftPct, idx) => (
            <span
              key={leftPct}
              className="absolute top-0 w-px h-7 bg-gradient-to-b from-transparent via-primary/70 to-transparent rotate-[14deg] motion-safe:animate-pulse"
              style={{
                left: `${leftPct}%`,
                top: `${(idx % 3) * 18}%`,
                animationDelay: `${idx * 240}ms`,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export function SkyWeatherPill() {
  const { state, isReady, weatherData, applyPreset, playSfx } = useLab();
  if (!isReady || !state.flags.weatherSky) return null;

  const sky = getWibSkyPhase();
  const weatherInfo =
    weatherData?.ok && typeof weatherData.weatherCode === "number"
      ? mapWmoWeatherCode(weatherData.weatherCode)
      : null;

  const isAmbientOn =
    state.flags.idleAmbient &&
    state.audio.ambientPlaying &&
    !state.audio.muted;

  const showRainButton =
    Boolean(weatherInfo?.suggestRainAudio) &&
    state.flags.idleAmbient &&
    !isAmbientOn;

  return (
    <div className="relative z-10 flex items-center justify-between gap-2 min-w-0">
      <div className="inline-flex items-center gap-1.5 min-w-0 px-2.5 py-1 rounded-full bg-card/75 dark:bg-surface-container-low/75 border border-edge/70 text-[11px] font-medium text-ink-secondary tabular-nums">
        <WeatherIcon
          name={
            weatherInfo
              ? weatherInfo.iconName
              : sky.phase === "night"
              ? "moon"
              : "sun"
          }
        />
        <span className="truncate">
          {weatherInfo && typeof weatherData?.temperatureC === "number"
            ? `${weatherData.temperatureC}°C · ${weatherInfo.label} · ${state.weatherLocation.name}`
            : `${sky.label} · ${state.weatherLocation.name}`}
        </span>
      </div>

      {showRainButton && (
        <button
          type="button"
          onClick={() => {
            applyPreset("rain_focus", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] -my-1.5 px-3 rounded-full bg-primary/12 hover:bg-primary/20 text-primary text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 whitespace-nowrap cursor-pointer transition-colors"
        >
          <CloudRain className="h-3.5 w-3.5 shrink-0" />
          <span>Putar Hujan</span>
        </button>
      )}
    </div>
  );
}
