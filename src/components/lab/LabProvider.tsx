"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AMBIENT_PRESETS,
  DEFAULT_LAB_STATE,
  loadLabState,
  saveLabState,
  type AmbientChannelKey,
  type AmbientPresetId,
  type LabFlagKey,
  type LabState,
  type WeatherLocation,
} from "@/lib/lab-flags";
import type { WeatherApiPayload } from "@/lib/weather-sky";
import type { TreeSpecies } from "@/lib/lab-memories";
import { audioEngine, type SfxKind, type SfxOptions } from "@/lib/audio-engine";

const WEATHER_CACHE_KEY = "lumo:weather:v1";
const WEATHER_TTL_MS = 20 * 60 * 1000;

interface CachedWeatherRecord {
  key: string;
  ts: number;
  data: WeatherApiPayload;
}

interface LabContextValue {
  state: LabState;
  isReady: boolean;
  hasBundledMascotRiv: boolean;
  weatherData: WeatherApiPayload | null;
  weatherLoading: boolean;
  setFlag: (key: LabFlagKey, value: boolean) => void;
  setMuted: (muted: boolean) => void;
  setSfxVolume: (volume: number) => void;
  setAmbientVolume: (volume: number) => void;
  setChannelVolume: (channel: AmbientChannelKey, volume: number) => void;
  setWeatherLocation: (location: WeatherLocation) => void;
  setMonthlySeed: (monthKey: string, species: TreeSpecies) => void;
  refreshWeather: (force?: boolean) => Promise<void>;
  applyPreset: (presetId: AmbientPresetId, autoPlay?: boolean) => void;
  toggleAmbient: () => void;
  playSfx: (kind: SfxKind, options?: SfxOptions) => void;
}

const noop = () => {};
const noopAsync = async () => {};

const LabContext = createContext<LabContextValue>({
  state: DEFAULT_LAB_STATE,
  isReady: false,
  hasBundledMascotRiv: false,
  weatherData: null,
  weatherLoading: false,
  setFlag: noop,
  setMuted: noop,
  setSfxVolume: noop,
  setAmbientVolume: noop,
  setChannelVolume: noop,
  setWeatherLocation: noop,
  setMonthlySeed: noop,
  refreshWeather: noopAsync,
  applyPreset: noop,
  toggleAmbient: noop,
  playSfx: noop,
});

function readWeatherCache(locKey: string): WeatherApiPayload | null {
  try {
    const raw = sessionStorage.getItem(WEATHER_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedWeatherRecord;
    if (parsed.key !== locKey) return null;
    if (Date.now() - parsed.ts > WEATHER_TTL_MS) return null;
    return parsed.data;
  } catch {
    return null;
  }
}

function writeWeatherCache(locKey: string, data: WeatherApiPayload): void {
  try {
    const rec: CachedWeatherRecord = { key: locKey, ts: Date.now(), data };
    sessionStorage.setItem(WEATHER_CACHE_KEY, JSON.stringify(rec));
  } catch {
    // Ignore storage errors
  }
}

export function LabProvider({
  children,
  hasBundledMascotRiv = false,
}: {
  children: React.ReactNode;
  hasBundledMascotRiv?: boolean;
}) {
  const [state, setState] = useState<LabState>(DEFAULT_LAB_STATE);
  const [isReady, setIsReady] = useState(false);
  const [weatherData, setWeatherData] = useState<WeatherApiPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const inFlightRef = useRef<AbortController | null>(null);

  // Hydrate safely from localStorage on client mount (prevents SSR mismatch)
  useEffect(() => {
    setState(loadLabState());
    setIsReady(true);

    return () => {
      audioEngine.fadeOutAndStopAmbient();
      inFlightRef.current?.abort();
    };
  }, []);

  // Persist user preferences (excluding ambientPlaying)
  useEffect(() => {
    if (!isReady) return;
    saveLabState(state);
  }, [state, isReady]);

  // Synchronize ambient audio mixer smoothly whenever state changes
  useEffect(() => {
    if (!isReady) return;
    audioEngine.startOrUpdateAmbient({
      playing: state.audio.ambientPlaying && state.flags.idleAmbient,
      muted: state.audio.muted,
      ambientVolume: state.audio.ambientVolume,
      channels: state.audio.channels,
    });
  }, [
    isReady,
    state.flags.idleAmbient,
    state.audio.ambientPlaying,
    state.audio.muted,
    state.audio.ambientVolume,
    state.audio.channels,
  ]);

  const locKey = `${state.weatherLocation.lat.toFixed(3)},${state.weatherLocation.lon.toFixed(3)}`;

  const refreshWeather = useCallback(
    async (force = false) => {
      if (!state.flags.weatherSky) return;

      if (!force) {
        const cached = readWeatherCache(locKey);
        if (cached) {
          setWeatherData(cached);
          return;
        }
      }

      inFlightRef.current?.abort();
      const controller = new AbortController();
      inFlightRef.current = controller;
      setWeatherLoading(true);

      try {
        const qs = new URLSearchParams({
          lat: String(state.weatherLocation.lat),
          lon: String(state.weatherLocation.lon),
        });
        const res = await fetch(`/api/weather?${qs.toString()}`, {
          signal: controller.signal,
        });
        if (!res.ok) return;
        const json = (await res.json()) as WeatherApiPayload;
        if (json.ok) {
          setWeatherData(json);
          writeWeatherCache(locKey, json);
        }
      } catch {
        // Silent graceful fallback to WIB clock sky
      } finally {
        if (inFlightRef.current === controller) {
          inFlightRef.current = null;
          setWeatherLoading(false);
        }
      }
    },
    [state.flags.weatherSky, state.weatherLocation.lat, state.weatherLocation.lon, locKey]
  );

  // Auto-load weather when ready & weatherSky enabled or location changes
  useEffect(() => {
    if (!isReady || !state.flags.weatherSky) return;
    void refreshWeather(false);
  }, [isReady, state.flags.weatherSky, locKey, refreshWeather]);

  const setFlag = useCallback((key: LabFlagKey, value: boolean) => {
    setState((prev) => ({
      ...prev,
      flags: { ...prev.flags, [key]: value },
      audio:
        key === "idleAmbient" && !value
          ? { ...prev.audio, ambientPlaying: false }
          : prev.audio,
    }));
  }, []);

  const setMuted = useCallback((muted: boolean) => {
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, muted },
    }));
  }, []);

  const setSfxVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, sfxVolume: clamped },
    }));
  }, []);

  const setAmbientVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, ambientVolume: clamped },
    }));
  }, []);

  const setChannelVolume = useCallback(
    (channel: AmbientChannelKey, volume: number) => {
      const clamped = Math.max(0, Math.min(1, volume));
      setState((prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          channels: {
            ...prev.audio.channels,
            [channel]: clamped,
          },
        },
      }));
    },
    []
  );

  const setWeatherLocation = useCallback((location: WeatherLocation) => {
    const sanitized: WeatherLocation = {
      name: location.name.trim().slice(0, 40) || "Lokasi",
      lat: Math.max(-90, Math.min(90, location.lat)),
      lon: Math.max(-180, Math.min(180, location.lon)),
    };
    setState((prev) => ({
      ...prev,
      weatherLocation: sanitized,
    }));
  }, []);

  const setMonthlySeed = useCallback(
    (monthKey: string, species: TreeSpecies) => {
      if (!/^\d{4}-\d{2}$/.test(monthKey)) return;
      setState((prev) => ({
        ...prev,
        monthlySeeds: {
          ...prev.monthlySeeds,
          [monthKey]: species,
        },
      }));
    },
    []
  );

  const applyPreset = useCallback(
    (presetId: AmbientPresetId, autoPlay = false) => {
      const preset = AMBIENT_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      setState((prev) => ({
        ...prev,
        audio: {
          ...prev.audio,
          channels: { ...preset.channels },
          ambientPlaying:
            autoPlay && prev.flags.idleAmbient
              ? true
              : prev.audio.ambientPlaying,
        },
      }));
    },
    []
  );

  const toggleAmbient = useCallback(() => {
    setState((prev) => {
      if (!prev.flags.idleAmbient) return prev;
      return {
        ...prev,
        audio: {
          ...prev.audio,
          muted: !prev.audio.ambientPlaying ? false : prev.audio.muted,
          ambientPlaying: !prev.audio.ambientPlaying,
        },
      };
    });
  }, []);

  const playSfx = useCallback(
    (kind: SfxKind, options?: SfxOptions) => {
      if (!state.flags.uiSfx || state.audio.muted) return;
      audioEngine.playSfx(kind, {
        ...options,
        volume: options?.volume ?? state.audio.sfxVolume,
      });
    },
    [state.flags.uiSfx, state.audio.muted, state.audio.sfxVolume]
  );

  const value = useMemo<LabContextValue>(
    () => ({
      state,
      isReady,
      hasBundledMascotRiv,
      weatherData,
      weatherLoading,
      setFlag,
      setMuted,
      setSfxVolume,
      setAmbientVolume,
      setChannelVolume,
      setWeatherLocation,
      setMonthlySeed,
      refreshWeather,
      applyPreset,
      toggleAmbient,
      playSfx,
    }),
    [
      state,
      isReady,
      hasBundledMascotRiv,
      weatherData,
      weatherLoading,
      setFlag,
      setMuted,
      setSfxVolume,
      setAmbientVolume,
      setChannelVolume,
      setWeatherLocation,
      setMonthlySeed,
      refreshWeather,
      applyPreset,
      toggleAmbient,
      playSfx,
    ]
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

export function useLab(): LabContextValue {
  return useContext(LabContext);
}
