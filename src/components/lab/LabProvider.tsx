"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
} from "@/lib/lab-flags";
import { audioEngine, type SfxKind, type SfxOptions } from "@/lib/audio-engine";

interface LabContextValue {
  state: LabState;
  isReady: boolean;
  setFlag: (key: LabFlagKey, value: boolean) => void;
  setMuted: (muted: boolean) => void;
  setSfxVolume: (volume: number) => void;
  setAmbientVolume: (volume: number) => void;
  setChannelVolume: (channel: AmbientChannelKey, volume: number) => void;
  applyPreset: (presetId: AmbientPresetId, autoPlay?: boolean) => void;
  toggleAmbient: () => void;
  playSfx: (kind: SfxKind, options?: SfxOptions) => void;
}

const noop = () => {};

const LabContext = createContext<LabContextValue>({
  state: DEFAULT_LAB_STATE,
  isReady: false,
  setFlag: noop,
  setMuted: noop,
  setSfxVolume: noop,
  setAmbientVolume: noop,
  setChannelVolume: noop,
  applyPreset: noop,
  toggleAmbient: noop,
  playSfx: noop,
});

export function LabProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<LabState>(DEFAULT_LAB_STATE);
  const [isReady, setIsReady] = useState(false);

  // Hydrate safely from localStorage on client mount (prevents SSR mismatch)
  useEffect(() => {
    setState(loadLabState());
    setIsReady(true);

    return () => {
      audioEngine.fadeOutAndStopAmbient();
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
      setFlag,
      setMuted,
      setSfxVolume,
      setAmbientVolume,
      setChannelVolume,
      applyPreset,
      toggleAmbient,
      playSfx,
    }),
    [
      state,
      isReady,
      setFlag,
      setMuted,
      setSfxVolume,
      setAmbientVolume,
      setChannelVolume,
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
