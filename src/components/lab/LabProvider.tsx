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
  DEFAULT_LAB_STATE,
  loadLabState,
  saveLabState,
  type LabFlagKey,
  type LabState,
  type WeatherLocation,
} from "@/lib/lab-flags";
import {
  DEFAULT_BGM_TRACKS,
  getNextAvailableBgmTrack,
  resolveActiveBgmTrack,
  type AvailableBgmTrack,
  type BgmTrackId,
} from "@/lib/bgm-tracks";
import { bgmPlayer, type BgmPlaybackStatus } from "@/lib/bgm-player";
import type { WeatherApiPayload } from "@/lib/weather-sky";
import type { TreeSpecies } from "@/lib/lab-memories";
import {
  computeCoinWallet,
  purchaseOrSelectRoomTheme,
  purchaseRoomItem,
  toggleEquipRoomItem,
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
  availableBgmTracks: readonly AvailableBgmTrack[];
  activeBgmTrack: AvailableBgmTrack | null;
  bgmStatus: BgmPlaybackStatus;
  isCommandPaletteOpen: boolean;
  openCommandPalette: () => void;
  closeCommandPalette: () => void;
  toggleCommandPalette: () => void;
  weatherData: WeatherApiPayload | null;
  weatherLoading: boolean;
  setFlag: (key: LabFlagKey, value: boolean) => void;
  setMuted: (muted: boolean) => void;
  toggleMuted: () => void;
  setBgmEnabled: (enabled: boolean) => void;
  toggleBgmEnabled: () => void;
  setBgmTrack: (trackId: BgmTrackId, autoEnable?: boolean) => void;
  cycleBgmTrack: () => AvailableBgmTrack | null;
  setBgmVolume: (volume: number) => void;
  setSfxEnabled: (enabled: boolean) => void;
  setSfxVolume: (volume: number) => void;
  suspendBgmForRecording: () => void;
  resumeBgmAfterRecording: () => void;
  setWeatherLocation: (location: WeatherLocation | null) => void;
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
  updateThemeStudio: (patch: Partial<ThemeStudioConfig>) => void;
  resetThemeStudio: () => void;
  refreshWeather: (force?: boolean) => Promise<void>;
  playSfx: (kind: SfxKind, options?: SfxOptions) => void;
}

const noop = () => {};
const noopAsync = async () => {};

const LabContext = createContext<LabContextValue>({
  state: DEFAULT_LAB_STATE,
  isReady: false,
  hasBundledMascotRiv: false,
  availableBgmTracks: DEFAULT_BGM_TRACKS,
  activeBgmTrack: null,
  bgmStatus: "unavailable",
  isCommandPaletteOpen: false,
  openCommandPalette: noop,
  closeCommandPalette: noop,
  toggleCommandPalette: noop,
  weatherData: null,
  weatherLoading: false,
  setFlag: noop,
  setMuted: noop,
  toggleMuted: noop,
  setBgmEnabled: noop,
  toggleBgmEnabled: noop,
  setBgmTrack: noop,
  cycleBgmTrack: () => null,
  setBgmVolume: noop,
  setSfxEnabled: noop,
  setSfxVolume: noop,
  suspendBgmForRecording: noop,
  resumeBgmAfterRecording: noop,
  setWeatherLocation: noop,
  setMonthlySeed: noop,
  rpgBuyItem: () => ({ ok: false, reason: "INVALID" }),
  rpgToggleEquipItem: noop,
  rpgSelectOrBuyTheme: () => ({ ok: false, purchased: false, reason: "INVALID" }),
  rpgToggleLamp: noop,
  updateThemeStudio: noop,
  resetThemeStudio: noop,
  refreshWeather: noopAsync,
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
  availableBgmTracks = DEFAULT_BGM_TRACKS,
}: {
  children: React.ReactNode;
  hasBundledMascotRiv?: boolean;
  availableBgmTracks?: readonly AvailableBgmTrack[];
}) {
  const { resolvedTheme } = useTheme();
  const [state, setState] = useState<LabState>(DEFAULT_LAB_STATE);
  const [isReady, setIsReady] = useState(false);
  const [bgmStatus, setBgmStatus] = useState<BgmPlaybackStatus>("paused");
  const [bgmSuspendedForRecording, setBgmSuspendedForRecording] =
    useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [weatherData, setWeatherData] = useState<WeatherApiPayload | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);
  const inFlightRef = useRef<AbortController | null>(null);
  const rpgRef = useRef(state.rpg);
  const audioRef = useRef(state.audio);
  const tracksRef = useRef(availableBgmTracks);
  const recordingSuspendCountRef = useRef(0);
  const unlockCleanupRef = useRef<(() => void) | null>(null);

  const activeBgmTrack = useMemo(
    () => resolveActiveBgmTrack(state.audio.activeTrackId, availableBgmTracks),
    [state.audio.activeTrackId, availableBgmTracks]
  );
  const activeTrackRef = useRef<AvailableBgmTrack | null>(activeBgmTrack);

  useEffect(() => {
    rpgRef.current = state.rpg;
  }, [state.rpg]);

  useEffect(() => {
    audioRef.current = state.audio;
  }, [state.audio]);

  useEffect(() => {
    tracksRef.current = availableBgmTracks;
  }, [availableBgmTracks]);

  useEffect(() => {
    activeTrackRef.current = activeBgmTrack;
  }, [activeBgmTrack]);

  const clearUnlockListeners = useCallback(() => {
    unlockCleanupRef.current?.();
    unlockCleanupRef.current = null;
  }, []);

  const attachUnlockListeners = useCallback(() => {
    if (typeof window === "undefined" || unlockCleanupRef.current) return;

    const handleFirstGesture = () => {
      clearUnlockListeners();
      const prefs = audioRef.current;
      const track = activeTrackRef.current;
      if (
        !track?.src ||
        prefs.muted ||
        !prefs.bgmEnabled ||
        recordingSuspendCountRef.current > 0 ||
        (typeof document !== "undefined" && document.hidden)
      ) {
        return;
      }
      void bgmPlayer.play(track.src, prefs.bgmVolume, 350).then((status) => {
        setBgmStatus(status);
        if (status === "blocked") {
          attachUnlockListeners();
        }
      });
    };

    window.addEventListener("pointerdown", handleFirstGesture, {
      passive: true,
      capture: true,
    });
    window.addEventListener("keydown", handleFirstGesture, {
      passive: true,
      capture: true,
    });

    unlockCleanupRef.current = () => {
      window.removeEventListener("pointerdown", handleFirstGesture, {
        capture: true,
      });
      window.removeEventListener("keydown", handleFirstGesture, {
        capture: true,
      });
    };
  }, [clearUnlockListeners]);

  // Hydrate safely from localStorage on client mount (prevents SSR mismatch)
  useEffect(() => {
    const loaded = loadLabState();
    rpgRef.current = loaded.rpg;
    audioRef.current = loaded.audio;
    setState(loaded);
    setIsReady(true);

    return () => {
      clearUnlockListeners();
      bgmPlayer.dispose();
      inFlightRef.current?.abort();
    };
  }, [clearUnlockListeners]);

  // Global lightweight delegated UI SFX (bubble phase + 80ms dedup prevents double-sound anywhere)
  useEffect(() => {
    if (!isReady || typeof document === "undefined") return;

    const handleDocumentClick = (e: MouseEvent) => {
      if (!audioRef.current.sfxEnabled || audioRef.current.muted) return;
      const target = e.target;
      if (!(target instanceof Element)) return;
      const interactive = target.closest(
        'button:not(:disabled), [role="button"]:not([aria-disabled="true"]), a[href], input[type="checkbox"]:not(:disabled), label[for]'
      );
      if (!interactive) return;
      if (interactive.closest('[data-sfx="custom"], [data-sfx="none"]')) {
        return;
      }
      if (
        typeof performance !== "undefined" &&
        performance.now() - audioEngine.getLastSfxAt() < 80
      ) {
        return;
      }
      audioEngine.playSfx("tap", { volume: audioRef.current.sfxVolume });
    };

    document.addEventListener("click", handleDocumentClick);
    return () => {
      document.removeEventListener("click", handleDocumentClick);
    };
  }, [isReady]);

  // Play a gentle chime when a Web Push notification arrives while Lumo is open
  useEffect(() => {
    if (
      !isReady ||
      typeof navigator === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    const handleSwMessage = (event: MessageEvent) => {
      const data = event.data as { type?: unknown } | null;
      if (data?.type !== "LUMO_PUSH_RECEIVED") return;
      if (audioRef.current.muted || !audioRef.current.sfxEnabled) return;
      audioEngine.playSfx("notificationChime", {
        volume: audioRef.current.sfxVolume,
      });
    };

    navigator.serviceWorker.addEventListener("message", handleSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener("message", handleSwMessage);
    };
  }, [isReady]);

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

  // Persist user preferences cleanly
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

  // Synchronize BGM playback (auto-play with first-gesture unlock on browser block)
  const activeSrc = activeBgmTrack?.src ?? null;
  useEffect(() => {
    if (!isReady) return;

    let cancelled = false;
    clearUnlockListeners();

    if (!activeSrc) {
      bgmPlayer.pause(150);
      setBgmStatus("unavailable");
      return;
    }

    if (
      state.audio.muted ||
      !state.audio.bgmEnabled ||
      bgmSuspendedForRecording ||
      (typeof document !== "undefined" && document.hidden)
    ) {
      bgmPlayer.pause(bgmSuspendedForRecording ? 120 : 200);
      setBgmStatus("paused");
      return;
    }

    void bgmPlayer
      .play(activeSrc, audioRef.current.bgmVolume, 350)
      .then((status) => {
        if (cancelled) return;
        setBgmStatus(status);
        if (status === "blocked") {
          attachUnlockListeners();
        }
      });

    return () => {
      cancelled = true;
      clearUnlockListeners();
    };
  }, [
    isReady,
    activeSrc,
    state.audio.muted,
    state.audio.bgmEnabled,
    bgmSuspendedForRecording,
    attachUnlockListeners,
    clearUnlockListeners,
  ]);

  // Smooth volume glide without restarting playback when dragging the slider
  useEffect(() => {
    if (!isReady || state.audio.muted || !state.audio.bgmEnabled) return;
    bgmPlayer.setVolume(state.audio.bgmVolume, 80);
  }, [isReady, state.audio.bgmVolume, state.audio.muted, state.audio.bgmEnabled]);

  // Pause BGM when switching apps/locking screen; resume smoothly on return
  useEffect(() => {
    if (!isReady || typeof document === "undefined") return;

    const handleVisibilityChange = () => {
      if (document.hidden) {
        clearUnlockListeners();
        bgmPlayer.pause(180);
        setBgmStatus((prev) => (prev === "unavailable" ? prev : "paused"));
        return;
      }

      const prefs = audioRef.current;
      const track = activeTrackRef.current;
      if (!track?.src) {
        setBgmStatus("unavailable");
        return;
      }
      if (
        prefs.muted ||
        !prefs.bgmEnabled ||
        recordingSuspendCountRef.current > 0
      ) {
        setBgmStatus("paused");
        return;
      }

      void bgmPlayer.play(track.src, prefs.bgmVolume, 350).then((status) => {
        setBgmStatus(status);
        if (status === "blocked") {
          attachUnlockListeners();
        }
      });
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [isReady, attachUnlockListeners, clearUnlockListeners]);

  const locKey = state.weatherLocation
    ? `${state.weatherLocation.lat.toFixed(3)},${state.weatherLocation.lon.toFixed(3)}`
    : null;

  const refreshWeather = useCallback(
    async (force = false) => {
      const loc = state.weatherLocation;
      if (!state.flags.weatherSky || !loc || !locKey) {
        setWeatherData(null);
        return;
      }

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
          lat: String(loc.lat),
          lon: String(loc.lon),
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
    [state.flags.weatherSky, state.weatherLocation, locKey]
  );

  // Auto-load weather when ready, weatherSky enabled, and user granted geolocation
  useEffect(() => {
    if (!isReady) return;
    if (!state.flags.weatherSky || !locKey) {
      setWeatherData(null);
      return;
    }
    void refreshWeather(false);
  }, [isReady, state.flags.weatherSky, locKey, refreshWeather]);

  const setFlag = useCallback((key: LabFlagKey, value: boolean) => {
    setState((prev) => ({
      ...prev,
      flags: { ...prev.flags, [key]: value },
    }));
  }, []);

  const setMuted = useCallback((muted: boolean) => {
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, muted },
    }));
  }, []);

  const toggleMuted = useCallback(() => {
    const nextMuted = !audioRef.current.muted;
    const track = activeTrackRef.current;
    if (!nextMuted && audioRef.current.bgmEnabled && track?.src) {
      void bgmPlayer.play(track.src, audioRef.current.bgmVolume, 300).then((status) => {
        setBgmStatus(status);
      });
    }
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, muted: nextMuted },
    }));
  }, []);

  const setBgmEnabled = useCallback((bgmEnabled: boolean) => {
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, bgmEnabled },
    }));
  }, []);

  const toggleBgmEnabled = useCallback(() => {
    const nextEnabled = !audioRef.current.bgmEnabled;
    const track = activeTrackRef.current;
    if (nextEnabled && !audioRef.current.muted && track?.src) {
      void bgmPlayer
        .play(track.src, audioRef.current.bgmVolume, 320)
        .then((status) => {
          setBgmStatus(status);
        });
    }
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, bgmEnabled: nextEnabled },
    }));
  }, []);

  const setBgmTrack = useCallback((trackId: BgmTrackId, autoEnable = true) => {
    const resolved = resolveActiveBgmTrack(trackId, tracksRef.current);
    if (!resolved?.src) return;
    const vol = audioRef.current.bgmVolume;
    if (autoEnable) {
      void bgmPlayer.play(resolved.src, vol, 320).then((status) => {
        setBgmStatus(status);
      });
    }
    setState((prev) => ({
      ...prev,
      audio: {
        ...prev.audio,
        activeTrackId: resolved.id,
        bgmEnabled: autoEnable ? true : prev.audio.bgmEnabled,
        muted: autoEnable ? false : prev.audio.muted,
      },
    }));
  }, []);

  const cycleBgmTrack = useCallback((): AvailableBgmTrack | null => {
    const nextTrack = getNextAvailableBgmTrack(
      activeTrackRef.current?.id ?? audioRef.current.activeTrackId,
      tracksRef.current
    );
    if (!nextTrack?.src) return null;
    void bgmPlayer
      .play(nextTrack.src, audioRef.current.bgmVolume, 320)
      .then((status) => {
        setBgmStatus(status);
      });
    setState((prev) => ({
      ...prev,
      audio: {
        ...prev.audio,
        activeTrackId: nextTrack.id,
        bgmEnabled: true,
        muted: false,
      },
    }));
    return nextTrack;
  }, []);

  const setBgmVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, bgmVolume: clamped },
    }));
  }, []);

  const setSfxEnabled = useCallback((sfxEnabled: boolean) => {
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, sfxEnabled },
    }));
  }, []);

  const setSfxVolume = useCallback((volume: number) => {
    const clamped = Math.max(0, Math.min(1, volume));
    setState((prev) => ({
      ...prev,
      audio: { ...prev.audio, sfxVolume: clamped },
    }));
  }, []);

  const suspendBgmForRecording = useCallback(() => {
    recordingSuspendCountRef.current += 1;
    if (recordingSuspendCountRef.current === 1) {
      setBgmSuspendedForRecording(true);
      bgmPlayer.pause(120);
      setBgmStatus((prev) => (prev === "unavailable" ? prev : "paused"));
    }
  }, []);

  const resumeBgmAfterRecording = useCallback(() => {
    recordingSuspendCountRef.current = Math.max(
      0,
      recordingSuspendCountRef.current - 1
    );
    if (recordingSuspendCountRef.current === 0) {
      setBgmSuspendedForRecording(false);
    }
  }, []);

  const setWeatherLocation = useCallback((location: WeatherLocation | null) => {
    if (!location) {
      inFlightRef.current?.abort();
      setWeatherData(null);
      setState((prev) => ({
        ...prev,
        weatherLocation: null,
      }));
      return;
    }
    const sanitized: WeatherLocation = {
      label: location.label.trim().slice(0, 40) || "Lokasi Saat Ini",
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

  const playSfx = useCallback(
    (kind: SfxKind, options?: SfxOptions) => {
      if (!state.audio.sfxEnabled || state.audio.muted) return;
      audioEngine.playSfx(kind, {
        ...options,
        volume: options?.volume ?? state.audio.sfxVolume,
      });
    },
    [state.audio.sfxEnabled, state.audio.muted, state.audio.sfxVolume]
  );

  const value = useMemo<LabContextValue>(
    () => ({
      state,
      isReady,
      hasBundledMascotRiv,
      availableBgmTracks,
      activeBgmTrack,
      bgmStatus,
      isCommandPaletteOpen,
      openCommandPalette,
      closeCommandPalette,
      toggleCommandPalette,
      weatherData,
      weatherLoading,
      setFlag,
      setMuted,
      toggleMuted,
      setBgmEnabled,
      toggleBgmEnabled,
      setBgmTrack,
      cycleBgmTrack,
      setBgmVolume,
      setSfxEnabled,
      setSfxVolume,
      suspendBgmForRecording,
      resumeBgmAfterRecording,
      setWeatherLocation,
      setMonthlySeed,
      rpgBuyItem,
      rpgToggleEquipItem,
      rpgSelectOrBuyTheme,
      rpgToggleLamp,
      updateThemeStudio,
      resetThemeStudio,
      refreshWeather,
      playSfx,
    }),
    [
      state,
      isReady,
      hasBundledMascotRiv,
      availableBgmTracks,
      activeBgmTrack,
      bgmStatus,
      isCommandPaletteOpen,
      openCommandPalette,
      closeCommandPalette,
      toggleCommandPalette,
      weatherData,
      weatherLoading,
      setFlag,
      setMuted,
      toggleMuted,
      setBgmEnabled,
      toggleBgmEnabled,
      setBgmTrack,
      cycleBgmTrack,
      setBgmVolume,
      setSfxEnabled,
      setSfxVolume,
      suspendBgmForRecording,
      resumeBgmAfterRecording,
      setWeatherLocation,
      setMonthlySeed,
      rpgBuyItem,
      rpgToggleEquipItem,
      rpgSelectOrBuyTheme,
      rpgToggleLamp,
      updateThemeStudio,
      resetThemeStudio,
      refreshWeather,
      playSfx,
    ]
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

export function useLab(): LabContextValue {
  return useContext(LabContext);
}
