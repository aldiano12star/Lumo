import { isBgmTrackId, type BgmTrackId } from "@/lib/bgm-tracks";
import { isTreeSpecies, type TreeSpecies } from "@/lib/lab-memories";
import {
  DEFAULT_LAB_RPG_STATE,
  normalizeLabRpgState,
  type LabRpgState,
} from "@/lib/lab-rpg";
import {
  DEFAULT_THEME_STUDIO_CONFIG,
  normalizeThemeStudioConfig,
  type ThemeStudioConfig,
} from "@/lib/lab-theme-studio";

export const LAB_STORAGE_KEY = "lumo:lab:v1";

export type LabFlagKey =
  | "weatherSky"
  | "telegramTwoWay"
  | "riveMascot"
  | "physicsJar"
  | "heatmap365"
  | "fsrsCards"
  | "commandPalette"
  | "formulaNotes"
  | "zenBreak"
  | "themeStudio";

export interface LabFlags {
  weatherSky: boolean;
  telegramTwoWay: boolean;
  riveMascot: boolean;
  physicsJar: boolean;
  heatmap365: boolean;
  fsrsCards: boolean;
  commandPalette: boolean;
  formulaNotes: boolean;
  zenBreak: boolean;
  themeStudio: boolean;
}

export interface LabAudioState {
  muted: boolean;
  bgmEnabled: boolean;
  bgmVolume: number;
  activeTrackId: BgmTrackId;
  sfxEnabled: boolean;
  sfxVolume: number;
}

export interface WeatherLocation {
  lat: number;
  lon: number;
  label: string;
}

export interface LabState {
  flags: LabFlags;
  audio: LabAudioState;
  weatherLocation: WeatherLocation | null;
  monthlySeeds: Record<string, TreeSpecies>;
  rpg: LabRpgState;
  themeStudio: ThemeStudioConfig;
}

export const DEFAULT_LAB_STATE: LabState = {
  flags: {
    weatherSky: true,
    telegramTwoWay: false,
    riveMascot: true,
    physicsJar: true,
    heatmap365: true,
    fsrsCards: true,
    commandPalette: true,
    formulaNotes: true,
    zenBreak: true,
    themeStudio: true,
  },
  audio: {
    muted: false,
    bgmEnabled: true,
    bgmVolume: 0.35,
    activeTrackId: "idle-1",
    sfxEnabled: true,
    sfxVolume: 0.62,
  },
  weatherLocation: null,
  monthlySeeds: {},
  rpg: { ...DEFAULT_LAB_RPG_STATE },
  themeStudio: { ...DEFAULT_THEME_STUDIO_CONFIG },
};

export interface LabRoadmapItem {
  key: string;
  title: string;
  wave: string;
  status: "ACTIVE" | "MAIN_APP";
  summary: string;
}

export const LAB_ROADMAP: readonly LabRoadmapItem[] = [
  {
    key: "coreAudio",
    title: "Audio Latar & Efek Suara Game",
    wave: "1A",
    status: "MAIN_APP",
    summary:
      "BGM 3 slot offline (public/audio) dengan auto-resume + 8 efek suara Web Audio API.",
  },
  {
    key: "telegramTwoWay",
    title: "Telegram Bot 2-Arah",
    wave: "1B",
    status: "ACTIVE",
    summary: "Catat jajan/tugas kilat, +1 salat & cek status lewat chat Telegram.",
  },
  {
    key: "weatherSky",
    title: "Langit & Cuaca Lokasi Saat Ini",
    wave: "1B",
    status: "MAIN_APP",
    summary: "Dikelola langsung di /pengaturan & kartu Lumo Beranda (GPS lokal).",
  },
  {
    key: "riveMascot",
    title: "Maskot Lumo Interaktif (Rive-Ready)",
    wave: "2A",
    status: "ACTIVE",
    summary: "Canvas 2D HiDPI eye-tracking + siap swap otomatis ke lumo-mascot.riv.",
  },
  {
    key: "physicsJar",
    title: "Toples Bola Cahaya (Fisika)",
    wave: "2B",
    status: "ACTIVE",
    summary: "Simulasi 2D matter-js interaktif berisi bola cahaya dari habit nyatamu.",
  },
  {
    key: "holoCards",
    title: "Kartu Pencapaian 3D",
    wave: "2B",
    status: "MAIN_APP",
    summary: "Kini ada di /kamar?tab=kartu dengan 18 kartu berjenjang + 2 misterius.",
  },
  {
    key: "memoryForest",
    title: "Hutan Kenangan",
    wave: "2C",
    status: "MAIN_APP",
    summary: "Dinamis sejak Januari 2027 tanpa batas 12 bulan, tersedia di tab Habit.",
  },
  {
    key: "heatmap365",
    title: "Heatmap 365 Hari",
    wave: "2C",
    status: "ACTIVE",
    summary: "Kalender intensitas 53 minggu WIB untuk memantau konsistensi setahun.",
  },
  {
    key: "lumoWrapped",
    title: "Lumo Wrapped Bulanan",
    wave: "2C",
    status: "MAIN_APP",
    summary: "Kini menyatu di halaman /rapor#wrapped dengan ekspor PNG HD.",
  },
  {
    key: "lumoRoom",
    title: "Toko Koin & Kamar Lumo",
    wave: "2D",
    status: "MAIN_APP",
    summary: "Kini jadi halaman utama /kamar dengan 15 dekorasi & 4 tema suasana.",
  },
  {
    key: "fsrsCards",
    title: "Flashcard Pintar (FSRS)",
    wave: "3A",
    status: "ACTIVE",
    summary: "Kartu hafalan spaced repetition offline dengan 3 starter deck & ekspor JSON.",
  },
  {
    key: "commandPalette",
    title: "Command Palette (Ctrl+K)",
    wave: "3A",
    status: "ACTIVE",
    summary: "Lompat cepat ke halaman, Quick Capture OCR, audio preset & tema.",
  },
  {
    key: "formulaNotes",
    title: "Catatan Rumus & Diagram",
    wave: "3B",
    status: "ACTIVE",
    summary: "Editor KaTeX + Mermaid strict, Salin Prompt AI, cari & filter mapel offline.",
  },
  {
    key: "zenBreak",
    title: "Mini-Game Jeda Anti-Stres",
    wave: "3C",
    status: "ACTIVE",
    summary: "Gelembung Cahaya & Taman Pasir Zen tanpa timer di /lab dan Mode Fokus.",
  },
  {
    key: "themeStudio",
    title: "Live Theme Studio",
    wave: "3C",
    status: "MAIN_APP",
    summary: "Kini menyatu langsung di /pengaturan tepat di bawah Tema Tampilan.",
  },
  {
    key: "passkeyAuth",
    title: "Login Passkey / Sidik Jari",
    wave: "3C Final",
    status: "MAIN_APP",
    summary: "Dikelola di /pengaturan → Akun Pemilik (SimpleWebAuthn).",
  },
  {
    key: "receiptOcr",
    title: "OCR Struk Belanja",
    wave: "3C Final",
    status: "MAIN_APP",
    summary: "Kini ada di tab Scan Struk pada Quick Capture (lazy tesseract.js).",
  },
] as const;

export function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    return fallback;
  }
  return Math.max(0, Math.min(1, value));
}

function asBool(value: unknown, fallback: boolean): boolean {
  return typeof value === "boolean" ? value : fallback;
}

export function normalizeWeatherLocation(raw: unknown): WeatherLocation | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }
  const obj = raw as Record<string, unknown>;
  // Drop legacy preset-city entries that lacked the new `label` field
  if (typeof obj.label !== "string" || !obj.label.trim()) {
    return null;
  }
  if (
    typeof obj.lat !== "number" ||
    !Number.isFinite(obj.lat) ||
    typeof obj.lon !== "number" ||
    !Number.isFinite(obj.lon)
  ) {
    return null;
  }
  return {
    label: obj.label.trim().slice(0, 40),
    lat: Math.max(-90, Math.min(90, obj.lat)),
    lon: Math.max(-180, Math.min(180, obj.lon)),
  };
}

function normalizeMonthlySeeds(raw: unknown): Record<string, TreeSpecies> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {};
  }
  const obj = raw as Record<string, unknown>;
  const out: Record<string, TreeSpecies> = {};
  let count = 0;
  for (const [k, v] of Object.entries(obj)) {
    if (count >= 36) break;
    if (/^\d{4}-\d{2}$/.test(k) && isTreeSpecies(v)) {
      out[k] = v;
      count += 1;
    }
  }
  return out;
}

export function normalizeLabState(raw: unknown): LabState {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      flags: { ...DEFAULT_LAB_STATE.flags },
      audio: { ...DEFAULT_LAB_STATE.audio },
      weatherLocation: null,
      monthlySeeds: {},
      rpg: normalizeLabRpgState(null),
      themeStudio: { ...DEFAULT_THEME_STUDIO_CONFIG },
    };
  }

  const obj = raw as Record<string, unknown>;
  const rawFlags =
    obj.flags && typeof obj.flags === "object" && !Array.isArray(obj.flags)
      ? (obj.flags as Record<string, unknown>)
      : {};
  const rawAudio =
    obj.audio && typeof obj.audio === "object" && !Array.isArray(obj.audio)
      ? (obj.audio as Record<string, unknown>)
      : {};

  // Safely ignores legacy audio keys (channels, ambientPlaying, ambientVolume, uiSfx, idleAmbient)
  return {
    flags: {
      weatherSky: asBool(
        rawFlags.weatherSky,
        DEFAULT_LAB_STATE.flags.weatherSky
      ),
      telegramTwoWay: asBool(
        rawFlags.telegramTwoWay,
        DEFAULT_LAB_STATE.flags.telegramTwoWay
      ),
      riveMascot: asBool(
        rawFlags.riveMascot,
        DEFAULT_LAB_STATE.flags.riveMascot
      ),
      physicsJar: asBool(
        rawFlags.physicsJar,
        DEFAULT_LAB_STATE.flags.physicsJar
      ),
      heatmap365: asBool(
        rawFlags.heatmap365,
        DEFAULT_LAB_STATE.flags.heatmap365
      ),
      fsrsCards: asBool(rawFlags.fsrsCards, DEFAULT_LAB_STATE.flags.fsrsCards),
      commandPalette: asBool(
        rawFlags.commandPalette,
        DEFAULT_LAB_STATE.flags.commandPalette
      ),
      formulaNotes: asBool(
        rawFlags.formulaNotes,
        DEFAULT_LAB_STATE.flags.formulaNotes
      ),
      zenBreak: asBool(
        rawFlags.zenBreak,
        DEFAULT_LAB_STATE.flags.zenBreak
      ),
      themeStudio: asBool(
        rawFlags.themeStudio,
        DEFAULT_LAB_STATE.flags.themeStudio
      ),
    },
    audio: {
      muted: asBool(rawAudio.muted, DEFAULT_LAB_STATE.audio.muted),
      bgmEnabled: asBool(
        rawAudio.bgmEnabled,
        DEFAULT_LAB_STATE.audio.bgmEnabled
      ),
      bgmVolume: clampUnit(
        rawAudio.bgmVolume,
        DEFAULT_LAB_STATE.audio.bgmVolume
      ),
      activeTrackId: isBgmTrackId(rawAudio.activeTrackId)
        ? rawAudio.activeTrackId
        : DEFAULT_LAB_STATE.audio.activeTrackId,
      sfxEnabled: asBool(
        rawAudio.sfxEnabled,
        DEFAULT_LAB_STATE.audio.sfxEnabled
      ),
      sfxVolume: clampUnit(
        rawAudio.sfxVolume,
        DEFAULT_LAB_STATE.audio.sfxVolume
      ),
    },
    weatherLocation: normalizeWeatherLocation(obj.weatherLocation),
    monthlySeeds: normalizeMonthlySeeds(obj.monthlySeeds),
    rpg: normalizeLabRpgState(obj.rpg),
    themeStudio: normalizeThemeStudioConfig(obj.themeStudio),
  };
}

export function loadLabState(): LabState {
  if (typeof window === "undefined") {
    return normalizeLabState(null);
  }
  try {
    const raw = window.localStorage.getItem(LAB_STORAGE_KEY);
    if (!raw) return normalizeLabState(null);
    return normalizeLabState(JSON.parse(raw));
  } catch {
    return normalizeLabState(null);
  }
}

export function saveLabState(state: LabState): void {
  if (typeof window === "undefined") return;
  try {
    const toPersist: LabState = {
      flags: state.flags,
      audio: { ...state.audio },
      weatherLocation: state.weatherLocation,
      monthlySeeds: state.monthlySeeds,
      rpg: state.rpg,
      themeStudio: state.themeStudio,
    };
    window.localStorage.setItem(LAB_STORAGE_KEY, JSON.stringify(toPersist));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}
