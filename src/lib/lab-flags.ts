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
  | "uiSfx"
  | "idleAmbient"
  | "weatherSky"
  | "telegramTwoWay"
  | "riveMascot"
  | "physicsJar"
  | "holoCards"
  | "memoryForest"
  | "heatmap365"
  | "lumoWrapped"
  | "lumoRoom"
  | "bossFight"
  | "fsrsCards"
  | "commandPalette"
  | "mindmapCanvas"
  | "formulaNotes"
  | "peakFocusAnalytics"
  | "offlineSync"
  | "breakMiniGame"
  | "themeStudio"
  | "passkeyAuth"
  | "receiptOcr";

export type AmbientChannelKey =
  | "rain"
  | "cozyPad"
  | "nightWind"
  | "brownNoise";

export type AmbientPresetId = "idle_cozy" | "rain_focus" | "night_calm";

export interface LabFlags {
  uiSfx: boolean;
  idleAmbient: boolean;
  weatherSky: boolean;
  telegramTwoWay: boolean;
  riveMascot: boolean;
  physicsJar: boolean;
  holoCards: boolean;
  memoryForest: boolean;
  heatmap365: boolean;
  lumoWrapped: boolean;
  lumoRoom: boolean;
  bossFight: boolean;
  fsrsCards: boolean;
  commandPalette: boolean;
  mindmapCanvas: boolean;
  formulaNotes: boolean;
  peakFocusAnalytics: boolean;
  offlineSync: boolean;
  breakMiniGame: boolean;
  themeStudio: boolean;
  passkeyAuth: boolean;
  receiptOcr: boolean;
}

export interface AmbientChannels {
  rain: number;
  cozyPad: number;
  nightWind: number;
  brownNoise: number;
}

export interface LabAudioState {
  muted: boolean;
  sfxVolume: number;
  ambientPlaying: boolean;
  ambientVolume: number;
  channels: AmbientChannels;
}

export interface WeatherLocation {
  name: string;
  lat: number;
  lon: number;
}

export interface LabState {
  flags: LabFlags;
  audio: LabAudioState;
  weatherLocation: WeatherLocation;
  monthlySeeds: Record<string, TreeSpecies>;
  rpg: LabRpgState;
  themeStudio: ThemeStudioConfig;
}

export const DEFAULT_WEATHER_LOCATION: WeatherLocation = {
  name: "Yogyakarta",
  lat: -7.7956,
  lon: 110.3695,
};

export const DEFAULT_LAB_STATE: LabState = {
  flags: {
    uiSfx: true,
    idleAmbient: true,
    weatherSky: true,
    telegramTwoWay: false,
    riveMascot: true,
    physicsJar: true,
    holoCards: true,
    memoryForest: true,
    heatmap365: true,
    lumoWrapped: true,
    lumoRoom: true,
    bossFight: true,
    fsrsCards: true,
    commandPalette: true,
    mindmapCanvas: true,
    formulaNotes: true,
    peakFocusAnalytics: true,
    offlineSync: true,
    breakMiniGame: true,
    themeStudio: true,
    passkeyAuth: true,
    receiptOcr: true,
  },
  audio: {
    muted: false,
    sfxVolume: 0.55,
    ambientPlaying: false,
    ambientVolume: 0.35,
    channels: {
      rain: 0.6,
      cozyPad: 0.45,
      nightWind: 0.0,
      brownNoise: 0.0,
    },
  },
  weatherLocation: { ...DEFAULT_WEATHER_LOCATION },
  monthlySeeds: {},
  rpg: { ...DEFAULT_LAB_RPG_STATE },
  themeStudio: { ...DEFAULT_THEME_STUDIO_CONFIG },
};

export interface AmbientPreset {
  id: AmbientPresetId;
  label: string;
  description: string;
  channels: AmbientChannels;
}

export const AMBIENT_PRESETS: readonly AmbientPreset[] = [
  {
    id: "idle_cozy",
    label: "Idle Santai",
    description: "Cozy Pad hangat + hujan tipis",
    channels: {
      rain: 0.35,
      cozyPad: 0.65,
      nightWind: 0.0,
      brownNoise: 0.0,
    },
  },
  {
    id: "rain_focus",
    label: "Hujan Fokus",
    description: "Hujan rintik + brown noise dalam",
    channels: {
      rain: 0.72,
      cozyPad: 0.0,
      nightWind: 0.0,
      brownNoise: 0.55,
    },
  },
  {
    id: "night_calm",
    label: "Malam Tenang",
    description: "Angin malam + pad lembut",
    channels: {
      rain: 0.0,
      cozyPad: 0.32,
      nightWind: 0.62,
      brownNoise: 0.0,
    },
  },
] as const;

export interface LabRoadmapItem {
  key: LabFlagKey | "lumoMascotRive";
  title: string;
  wave: string;
  status: "ACTIVE" | "NEXT" | "SOON";
  summary: string;
}

export const LAB_ROADMAP: readonly LabRoadmapItem[] = [
  {
    key: "uiSfx",
    title: "UI Sound Effect (Cozy SFX)",
    wave: "1A",
    status: "ACTIVE",
    summary: "Suara tap, pentatonik habit +1, tetes air, poke Lumo & selebrasi quest.",
  },
  {
    key: "idleAmbient",
    title: "Global Ambient Soundscape",
    wave: "1A",
    status: "ACTIVE",
    summary: "Mixer 4 kanal prosedural (Hujan, Cozy Pad, Angin Malam, Brown Noise).",
  },
  {
    key: "weatherSky",
    title: "Langit & Cuaca Real-Time WIB",
    wave: "1B",
    status: "ACTIVE",
    summary: "Atmosfer halus di Beranda mengikuti jam WIB dan cuaca Open-Meteo.",
  },
  {
    key: "telegramTwoWay",
    title: "Telegram Bot 2-Arah",
    wave: "1B",
    status: "ACTIVE",
    summary: "Catat jajan/tugas kilat, +1 salat & cek status lewat chat Telegram.",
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
    title: "Kartu 3D Holografik",
    wave: "2B",
    status: "ACTIVE",
    summary: "Koleksi kartu pencapaian dengan kilau pelangi miring & flip 3D 180°.",
  },
  {
    key: "memoryForest",
    title: "Hutan Kenangan (12 Bulan)",
    wave: "2C",
    status: "ACTIVE",
    summary: "Galeri 12 pohon musiman dengan 4 spesies bibit yang bisa dipilih.",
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
    status: "ACTIVE",
    summary: "Ringkasan bulanan & ekspor poster HD 1080×1350 PNG offline.",
  },
  {
    key: "lumoRoom",
    title: "Toko Koin & Kamar Lumo",
    wave: "2D",
    status: "ACTIVE",
    summary: "Kamar Canvas 2D interaktif dengan 8 dekorasi, 3 suasana & jendela WIB.",
  },
  {
    key: "bossFight",
    title: "Boss Fight Ulangan (RPG)",
    wave: "2D",
    status: "ACTIVE",
    summary: "Ubah tugas, habit & sesi fokus jadi serangan mengalahkan Boss ujian.",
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
    summary: "Lompat cepat ke halaman, modul /lab, audio preset, dan tema lewat 1 pintasan.",
  },
  {
    key: "mindmapCanvas",
    title: "Kanvas Mindmap Materi",
    wave: "3B",
    status: "ACTIVE",
    summary: "Peta konsep interaktif (@xyflow/react) dengan Auto-Tata & ekspor JSON.",
  },
  {
    key: "formulaNotes",
    title: "Catatan Rumus & Diagram",
    wave: "3B",
    status: "ACTIVE",
    summary: "Editor catatan KaTeX + Mermaid strict bebas XSS & 100% offline.",
  },
  {
    key: "peakFocusAnalytics",
    title: "Analitik Peak Focus Hours",
    wave: "3B",
    status: "ACTIVE",
    summary: "Peta distribusi 24 jam WIB & jam emas fokus dari Mode Fokus.",
  },
  {
    key: "offlineSync",
    title: "Offline-First Sync (Dexie.js)",
    wave: "3C",
    status: "ACTIVE",
    summary: "Catat tugas & jajan saat offline di IndexedDB lalu sinkronkan otomatis.",
  },
  {
    key: "breakMiniGame",
    title: "Mini-Game Jeda Fokus",
    wave: "3C",
    status: "ACTIVE",
    summary: "Kuis 60 detik English, B. Jawa & Rumus sebagai hadiah jeda fokus.",
  },
  {
    key: "themeStudio",
    title: "Live Theme Studio",
    wave: "3C",
    status: "ACTIVE",
    summary: "Preset warna WCAG otomatis, sudut kartu, teks, grain & efek kaca.",
  },
  {
    key: "passkeyAuth",
    title: "Login Passkey / Sidik Jari",
    wave: "3C Final",
    status: "ACTIVE",
    summary: "Login biometrik WebAuthn (SimpleWebAuthn) terhubung ke sesi Auth.js.",
  },
  {
    key: "receiptOcr",
    title: "OCR Struk Belanja",
    wave: "3C Final",
    status: "ACTIVE",
    summary: "Pindai foto struk lokal (tesseract.js lazy) langsung ke Keuangan.",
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

function normalizeWeatherLocation(raw: unknown): WeatherLocation {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_WEATHER_LOCATION };
  }
  const obj = raw as Record<string, unknown>;
  const name =
    typeof obj.name === "string" && obj.name.trim()
      ? obj.name.trim().slice(0, 40)
      : DEFAULT_WEATHER_LOCATION.name;
  const lat =
    typeof obj.lat === "number" && Number.isFinite(obj.lat)
      ? Math.max(-90, Math.min(90, obj.lat))
      : DEFAULT_WEATHER_LOCATION.lat;
  const lon =
    typeof obj.lon === "number" && Number.isFinite(obj.lon)
      ? Math.max(-180, Math.min(180, obj.lon))
      : DEFAULT_WEATHER_LOCATION.lon;
  return { name, lat, lon };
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
      audio: {
        ...DEFAULT_LAB_STATE.audio,
        channels: { ...DEFAULT_LAB_STATE.audio.channels },
      },
      weatherLocation: { ...DEFAULT_WEATHER_LOCATION },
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
  const rawChannels =
    rawAudio.channels &&
    typeof rawAudio.channels === "object" &&
    !Array.isArray(rawAudio.channels)
      ? (rawAudio.channels as Record<string, unknown>)
      : {};

  return {
    flags: {
      uiSfx: asBool(rawFlags.uiSfx, DEFAULT_LAB_STATE.flags.uiSfx),
      idleAmbient: asBool(
        rawFlags.idleAmbient,
        DEFAULT_LAB_STATE.flags.idleAmbient
      ),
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
      holoCards: asBool(rawFlags.holoCards, DEFAULT_LAB_STATE.flags.holoCards),
      memoryForest: asBool(
        rawFlags.memoryForest,
        DEFAULT_LAB_STATE.flags.memoryForest
      ),
      heatmap365: asBool(
        rawFlags.heatmap365,
        DEFAULT_LAB_STATE.flags.heatmap365
      ),
      lumoWrapped: asBool(
        rawFlags.lumoWrapped,
        DEFAULT_LAB_STATE.flags.lumoWrapped
      ),
      lumoRoom: asBool(rawFlags.lumoRoom, DEFAULT_LAB_STATE.flags.lumoRoom),
      bossFight: asBool(rawFlags.bossFight, DEFAULT_LAB_STATE.flags.bossFight),
      fsrsCards: asBool(rawFlags.fsrsCards, DEFAULT_LAB_STATE.flags.fsrsCards),
      commandPalette: asBool(
        rawFlags.commandPalette,
        DEFAULT_LAB_STATE.flags.commandPalette
      ),
      mindmapCanvas: asBool(
        rawFlags.mindmapCanvas,
        DEFAULT_LAB_STATE.flags.mindmapCanvas
      ),
      formulaNotes: asBool(
        rawFlags.formulaNotes,
        DEFAULT_LAB_STATE.flags.formulaNotes
      ),
      peakFocusAnalytics: asBool(
        rawFlags.peakFocusAnalytics,
        DEFAULT_LAB_STATE.flags.peakFocusAnalytics
      ),
      offlineSync: asBool(
        rawFlags.offlineSync,
        DEFAULT_LAB_STATE.flags.offlineSync
      ),
      breakMiniGame: asBool(
        rawFlags.breakMiniGame,
        DEFAULT_LAB_STATE.flags.breakMiniGame
      ),
      themeStudio: asBool(
        rawFlags.themeStudio,
        DEFAULT_LAB_STATE.flags.themeStudio
      ),
      passkeyAuth: asBool(
        rawFlags.passkeyAuth,
        DEFAULT_LAB_STATE.flags.passkeyAuth
      ),
      receiptOcr: asBool(
        rawFlags.receiptOcr,
        DEFAULT_LAB_STATE.flags.receiptOcr
      ),
    },
    audio: {
      muted: asBool(rawAudio.muted, DEFAULT_LAB_STATE.audio.muted),
      sfxVolume: clampUnit(
        rawAudio.sfxVolume,
        DEFAULT_LAB_STATE.audio.sfxVolume
      ),
      // Never auto-start ambient sound on page reload without an explicit user tap
      ambientPlaying: false,
      ambientVolume: clampUnit(
        rawAudio.ambientVolume,
        DEFAULT_LAB_STATE.audio.ambientVolume
      ),
      channels: {
        rain: clampUnit(
          rawChannels.rain,
          DEFAULT_LAB_STATE.audio.channels.rain
        ),
        cozyPad: clampUnit(
          rawChannels.cozyPad,
          DEFAULT_LAB_STATE.audio.channels.cozyPad
        ),
        nightWind: clampUnit(
          rawChannels.nightWind,
          DEFAULT_LAB_STATE.audio.channels.nightWind
        ),
        brownNoise: clampUnit(
          rawChannels.brownNoise,
          DEFAULT_LAB_STATE.audio.channels.brownNoise
        ),
      },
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
      audio: {
        ...state.audio,
        ambientPlaying: false,
      },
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
