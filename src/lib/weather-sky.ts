import { getWibHour } from "@/lib/date-wib";

export type SkyPhase = "dawn" | "day" | "dusk" | "night";

export type WeatherGroup = "clear" | "cloudy" | "rain" | "storm" | "fog";

export interface WeatherLocationPreset {
  name: string;
  lat: number;
  lon: number;
}

export const WEATHER_LOCATION_PRESETS: readonly WeatherLocationPreset[] = [
  { name: "Yogyakarta", lat: -7.7956, lon: 110.3695 },
  { name: "Bantul", lat: -7.8881, lon: 110.3289 },
  { name: "Jakarta", lat: -6.2088, lon: 106.8456 },
  { name: "Bekasi", lat: -6.2383, lon: 106.9756 },
  { name: "Bandung", lat: -6.9175, lon: 107.6191 },
  { name: "Semarang", lat: -6.9667, lon: 110.4167 },
  { name: "Surabaya", lat: -7.2575, lon: 112.7521 },
  { name: "Malang", lat: -7.9797, lon: 112.6304 },
] as const;

export interface SkyPhaseInfo {
  phase: SkyPhase;
  label: string;
  hourWib: number;
  gradientClass: string;
}

export function getWibSkyPhase(date: Date = new Date()): SkyPhaseInfo {
  const hourWib = getWibHour(date);

  if (hourWib >= 5 && hourWib <= 10) {
    return {
      phase: "dawn",
      label: "Pagi Hangat",
      hourWib,
      gradientClass:
        "bg-gradient-to-br from-[#FDEBD3]/70 via-[#FFFBF4] to-[#F7DEC8]/55 dark:from-[#3B2E26]/85 dark:via-[#262B24] dark:to-[#2C3128]",
    };
  }

  if (hourWib >= 11 && hourWib <= 14) {
    return {
      phase: "day",
      label: "Siang Cerah",
      hourWib,
      gradientClass:
        "bg-gradient-to-br from-[#F6EFE2] via-[#FFFBF4] to-[#E8EFEA]/55 dark:from-[#262E2A] dark:via-[#262B24] dark:to-[#232A27]",
    };
  }

  if (hourWib >= 15 && hourWib <= 18) {
    return {
      phase: "dusk",
      label: "Senja Teduh",
      hourWib,
      gradientClass:
        "bg-gradient-to-br from-[#F9DFC7]/75 via-[#FFFBF4] to-[#EED1C5]/60 dark:from-[#3D2B24]/90 dark:via-[#262B24] dark:to-[#2B2527]",
    };
  }

  return {
    phase: "night",
    label: "Malam Tenang",
    hourWib,
    gradientClass:
      "bg-gradient-to-br from-[#EAE5DC]/90 via-[#FFFBF4] to-[#E4E1DB]/85 dark:from-[#1F2429] dark:via-[#252A26] dark:to-[#1C2126]",
  };
}

export interface WeatherCodeInfo {
  group: WeatherGroup;
  label: string;
  iconName: "sun" | "cloud" | "cloud-rain" | "cloud-lightning" | "cloud-fog";
  lumoReaction: string;
  suggestRainAudio: boolean;
}

/**
 * Maps Open-Meteo WMO weather interpretation codes to friendly Indonesian descriptors.
 */
export function mapWmoWeatherCode(code: number): WeatherCodeInfo {
  if (!Number.isFinite(code)) {
    return {
      group: "cloudy",
      label: "Berawan",
      iconName: "cloud",
      lumoReaction: "Cuaca lagi kalem, pas buat nyicil target pelan-pelan.",
      suggestRainAudio: false,
    };
  }

  if (code === 0 || code === 1) {
    return {
      group: "clear",
      label: code === 0 ? "Cerah" : "Cerah Berawan",
      iconName: "sun",
      lumoReaction: "Langit lagi cerah, semoga ritme harimu ikut ringan!",
      suggestRainAudio: false,
    };
  }

  if (code === 2 || code === 3) {
    return {
      group: "cloudy",
      label: code === 2 ? "Berawan Sebagian" : "Berawan",
      iconName: "cloud",
      lumoReaction: "Adem dan teduh, enak buat fokus sebentar.",
      suggestRainAudio: false,
    };
  }

  if (code === 45 || code === 48) {
    return {
      group: "fog",
      label: "Berkabut",
      iconName: "cloud-fog",
      lumoReaction: "Suasana berkabut tenang, jalanin harimu santai saja.",
      suggestRainAudio: false,
    };
  }

  if (
    (code >= 51 && code <= 67) ||
    (code >= 80 && code <= 82)
  ) {
    const isHeavy = code === 65 || code === 67 || code === 82;
    return {
      group: "rain",
      label: isHeavy ? "Hujan Deras" : code <= 57 ? "Gerimis" : "Hujan Ringan",
      iconName: "cloud-rain",
      lumoReaction: "Lagi hujan di luar—nyalain suara hujan fokus biar makin nyaman?",
      suggestRainAudio: true,
    };
  }

  if (code >= 95 && code <= 99) {
    return {
      group: "storm",
      label: "Badai Petir",
      iconName: "cloud-lightning",
      lumoReaction: "Ada petir di luar, stay aman di dalam ya sambil fokus tenang.",
      suggestRainAudio: true,
    };
  }

  return {
    group: "cloudy",
    label: "Berawan",
    iconName: "cloud",
    lumoReaction: "Cuaca lagi santai, yuk cek agenda penting hari ini.",
    suggestRainAudio: false,
  };
}

export interface WeatherApiPayload {
  ok: boolean;
  temperatureC?: number;
  weatherCode?: number;
  isDay?: boolean;
  fetchedAt?: string;
}
