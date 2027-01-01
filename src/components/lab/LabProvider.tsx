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
import {
  applyBossAttack,
  claimBossVictory,
  computeCoinWallet,
  createActiveBoss,
  purchaseOrSelectRoomTheme,
  purchaseRoomItem,
  toggleEquipRoomItem,
  type BossArchetype,
  type BossAttackId,
  type BossDifficultyId,
  type BossProgressBaseline,
  type RoomItemId,
  type RoomThemeId,
} from "@/lib/lab-rpg";
import { audioEngine, type SfxKind, type SfxOptions } from "@/lib/audio-engine";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  applyThemeStudioToDom,
  clearThemeStudioFromDom,
  DEFAULT_THEME_STUDIO_CONFIG,
  type ThemeStudioConfig,
} from "@/lib/lab-theme-studio";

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
  isCommandPaletteOpen: boolean;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;
  weatherData: WeatherApiPayload | null;
  weatherLoading: boolean;
  setFlag: (key: LabFlagKey, value: boolean) => void;
  setMuted: (muted: boolean) => void;
  setSfxVolume: (volume: number) => void;
  setAmbientVolume: (volume: number) => void;
  setChannelVolume: (channel: AmbientChannelKey, volume: number) => void;
  setWeatherLocation: (location: WeatherLocation) => void;
  setMonthlySeed: (monthKey: string, species: TreeSpecies) => void;
  rpgBuyItem: (
    itemId: RoomItemId,
    serverEarnedCoins: number
  ) => { ok: boolean; reason?: "OWNED" | "INSUFFICIENT" | "INVALID" };
  rpgToggleEquipItem: (itemId: RoomItemId) => void;
  rpgSelectOrBuyTheme: (
    themeId: RoomThemeId,
    serverEarnedCoins: number
  ) => { ok: boolean; purchased: boolean; reason?: "INSUFFICIENT" | "INVALID" };
  rpgToggleLamp: () => void;
  rpgCreateBoss: (params: {
    name: string;
    difficulty: BossDifficultyId;
    archetype: BossArchetype;
    createdDateKey: string;
    baseline: BossProgressBaseline;
  }) => void;
  rpgAttackBoss: (
    attackId: BossAttackId
  ) => { damageDealt: number; isCritical: boolean } | null;
  rpgClaimBossVictory: (
    currentProgress: BossProgressBaseline,
    defeatedDateKey: string
  ) => { ok: boolean; rewardGranted: number };
  rpgCancelBoss: () => void;
  updateThemeStudio: (patch: Partial<ThemeStudioConfig>) => void;
  resetThemeStudio: () => void;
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
  isCommandPaletteOpen: false,
  openCommandPalette: noop,
  closeCommandPalette: noop,
  toggleCommandPalette: noop,
  weatherData: null,
  weatherLoading: false,
  setFlag: noop,
  setMuted: noop,
  setSfxVolume: noop,
  setAmbientVolume: noop,
  setChannelVolume: noop,
  setWeatherLocation: noop,
  setMonthlySeed: noop,
  rpgBuyItem: () => ({ ok: false, reason: "INVALID" }),
  rpgToggleEquipItem: noop,
  rpgSelectOrBuyTheme: () => ({ ok: false, purchased: false, reason: "INVALID" }),
  rpgToggleLamp: noop,
  rpgCreateBoss: noop,
  rpgAttackBoss: () => null,
  rpgClaimBossVictory: () => ({ ok: false, rewardGranted: 0 }),
  rpgCancelBoss: noop,
  updateThemeStudio: noop,
  resetThemeStudio: noop,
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
  const { resolvedTheme } = useTheme();
  const [state, setState] = useState<LabState>(DEFAULT_LAB_STATE);
  const [isReady, setIsReady] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [weatherData, setWeatherData] = useState<WeatherApiPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const inFlightRef = useRef<AbortController | null>(null);
  const rpgRef = useRef(state.rpg);

  useEffect(() => {
    rpgRef.current = state.rpg;
  }, [state.rpg]);

  // Hydrate safely from localStorage on client mount (prevents SSR mismatch)
  useEffect(() => {
    const loaded = loadLabState();
    rpgRef.current = loaded.rpg;
    setState(loaded);
    setIsReady(true);

    return () => {
      audioEngine.fadeOutAndStopAmbient();
      inFlightRef.current?.abort();
    };
  }, []);

  // Global Ctrl+K / Cmd+K listener (disabled when commandPalette flag is off)
  useEffect(() => {
    if (!isReady || !state.flags.commandPalette) {
      setIsCommandPaletteOpen(false);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isReady, state.flags.commandPalette]);

  const openCommandPalette = useCallback(() => {
    if (!state.flags.commandPalette) return;
    setIsCommandPaletteOpen(true);
  }, [state.flags.commandPalette]);

  const closeCommandPalette = useCallback(() => {
    setIsCommandPaletteOpen(false);
  }, []);

  const toggleCommandPalette = useCallback(() => {
    if (!state.flags.commandPalette) return;
    setIsCommandPaletteOpen((prev) => !prev);
  }, [state.flags.commandPalette]);

  // Persist user preferences (excluding ambientPlaying)
  useEffect(() => {
    if (!isReady) return;
    saveLabState(state);
  }, [state, isReady]);

  // Live Theme Studio synchronized harmoniously with ThemeProvider (light/dark/system)
  useEffect(() => {
    if (!isReady) return;
    if (!state.flags.themeStudio) {
      clearThemeStudioFromDom();
      return;
    }
    applyThemeStudioToDom(state.themeStudio, resolvedTheme === "dark");
  }, [isReady, state.flags.themeStudio, state.themeStudio, resolvedTheme]);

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

  // Atomic ref-guarded RPG transitions prevent double-spend / double-claim on fast double-taps
  const rpgBuyItem = useCallback(
    (itemId: RoomItemId, serverEarnedCoins: number) => {
      const currentRpg = rpgRef.current;
      const wallet = computeCoinWallet({
        serverEarnedCoins,
        bossRewardCoins: currentRpg.bossRewardCoins,
        ownedItemIds: currentRpg.ownedItems,
        ownedThemeIds: currentRpg.ownedThemes,
      });
      const res = purchaseRoomItem(currentRpg, wallet, itemId);
      if (res.ok) {
        rpgRef.current = res.state;
        setState((prev) => ({ ...prev, rpg: res.state }));
      }
      return { ok: res.ok, reason: res.reason };
    },
    []
  );

  const rpgToggleEquipItem = useCallback((itemId: RoomItemId) => {
    const nextRpg = toggleEquipRoomItem(rpgRef.current, itemId);
    rpgRef.current = nextRpg;
    setState((prev) => ({ ...prev, rpg: nextRpg }));
  }, []);

  const rpgSelectOrBuyTheme = useCallback(
    (themeId: RoomThemeId, serverEarnedCoins: number) => {
      const currentRpg = rpgRef.current;
      const wallet = computeCoinWallet({
        serverEarnedCoins,
        bossRewardCoins: currentRpg.bossRewardCoins,
        ownedItemIds: currentRpg.ownedItems,
        ownedThemeIds: currentRpg.ownedThemes,
      });
      const res = purchaseOrSelectRoomTheme(currentRpg, wallet, themeId);
      if (res.ok) {
        rpgRef.current = res.state;
        setState((prev) => ({ ...prev, rpg: res.state }));
      }
      return { ok: res.ok, purchased: res.purchased, reason: res.reason };
    },
    []
  );

  const rpgToggleLamp = useCallback(() => {
    const nextRpg = {
      ...rpgRef.current,
      lampDimmed: !rpgRef.current.lampDimmed,
    };
    rpgRef.current = nextRpg;
    setState((prev) => ({ ...prev, rpg: nextRpg }));
  }, []);

  const rpgCreateBoss = useCallback(
    (params: {
      name: string;
      difficulty: BossDifficultyId;
      archetype: BossArchetype;
      createdDateKey: string;
      baseline: BossProgressBaseline;
    }) => {
      const boss = createActiveBoss({
        id: `boss-${Date.now()}`,
        ...params,
      });
      const nextRpg = { ...rpgRef.current, activeBoss: boss };
      rpgRef.current = nextRpg;
      setState((prev) => ({ ...prev, rpg: nextRpg }));
    },
    []
  );

  const rpgAttackBoss = useCallback((attackId: BossAttackId) => {
    const current = rpgRef.current.activeBoss;
    if (!current) return null;
    const res = applyBossAttack(current, attackId);
    const nextRpg = { ...rpgRef.current, activeBoss: res.boss };
    rpgRef.current = nextRpg;
    setState((prev) => ({ ...prev, rpg: nextRpg }));
    return { damageDealt: res.damageDealt, isCritical: res.isCritical };
  }, []);

  const rpgClaimBossVictory = useCallback(
    (currentProgress: BossProgressBaseline, defeatedDateKey: string) => {
      const res = claimBossVictory(
        rpgRef.current,
        currentProgress,
        defeatedDateKey
      );
      if (res.ok) {
        rpgRef.current = res.state;
        setState((prev) => ({ ...prev, rpg: res.state }));
      }
      return { ok: res.ok, rewardGranted: res.rewardGranted };
    },
    []
  );

  const rpgCancelBoss = useCallback(() => {
    const nextRpg = { ...rpgRef.current, activeBoss: null };
    rpgRef.current = nextRpg;
    setState((prev) => ({ ...prev, rpg: nextRpg }));
  }, []);

  const updateThemeStudio = useCallback((patch: Partial<ThemeStudioConfig>) => {
    setState((prev) => ({
      ...prev,
      themeStudio: { ...prev.themeStudio, ...patch },
    }));
  }, []);

  const resetThemeStudio = useCallback(() => {
    clearThemeStudioFromDom();
    setState((prev) => ({
      ...prev,
      themeStudio: { ...DEFAULT_THEME_STUDIO_CONFIG },
    }));
  }, []);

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
      isCommandPaletteOpen,
      openCommandPalette,
      closeCommandPalette,
      toggleCommandPalette,
      weatherData,
      weatherLoading,
      setFlag,
      setMuted,
      setSfxVolume,
      setAmbientVolume,
      setChannelVolume,
      setWeatherLocation,
      setMonthlySeed,
      rpgBuyItem,
      rpgToggleEquipItem,
      rpgSelectOrBuyTheme,
      rpgToggleLamp,
      rpgCreateBoss,
      rpgAttackBoss,
      rpgClaimBossVictory,
      rpgCancelBoss,
      updateThemeStudio,
      resetThemeStudio,
      refreshWeather,
      applyPreset,
      toggleAmbient,
      playSfx,
    }),
    [
      state,
      isReady,
      hasBundledMascotRiv,
      isCommandPaletteOpen,
      openCommandPalette,
      closeCommandPalette,
      toggleCommandPalette,
      weatherData,
      weatherLoading,
      setFlag,
      setMuted,
      setSfxVolume,
      setAmbientVolume,
      setChannelVolume,
      setWeatherLocation,
      setMonthlySeed,
      rpgBuyItem,
      rpgToggleEquipItem,
      rpgSelectOrBuyTheme,
      rpgToggleLamp,
      rpgCreateBoss,
      rpgAttackBoss,
      rpgClaimBossVictory,
      rpgCancelBoss,
      updateThemeStudio,
      resetThemeStudio,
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
