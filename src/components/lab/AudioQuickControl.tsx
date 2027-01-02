"use client";

import { useState } from "react";
import { SkipForward, Volume2, VolumeX } from "lucide-react";
import { CenterModal } from "@/components/ui/CenterModal";
import { useLab } from "@/components/lab/LabProvider";

export function AudioQuickControl() {
  const {
    state,
    availableBgmTracks,
    activeBgmTrack,
    bgmStatus,
    toggleMuted,
    setBgmTrack,
    cycleBgmTrack,
    setBgmVolume,
    setSfxEnabled,
    setSfxVolume,
    playSfx,
  } = useLab();
  const [open, setOpen] = useState(false);

  const availableCount = availableBgmTracks.filter((t) => t.available).length;
  const isPlaying =
    bgmStatus === "playing" && !state.audio.muted && state.audio.bgmEnabled;

  return (
    <>
      <button
        type="button"
        data-sfx="custom"
        onClick={() => {
          playSfx("tap");
          setOpen(true);
        }}
        aria-label={
          state.audio.muted
            ? "Kontrol audio Lumo (bisu)"
            : isPlaying
            ? "Kontrol audio Lumo (musik aktif)"
            : "Kontrol audio Lumo"
        }
        className="relative min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center text-ink-secondary hover:text-ink hover:bg-surface-container/60 transition-colors cursor-pointer"
      >
        {state.audio.muted ? (
          <VolumeX className="h-5 w-5" />
        ) : (
          <Volume2 className="h-5 w-5" />
        )}
        {isPlaying && (
          <span
            className="absolute top-2.5 right-2.5 h-2 w-2 rounded-full bg-success"
            aria-hidden="true"
          />
        )}
      </button>

      <CenterModal
        isOpen={open}
        title="Audio Lumo"
        onClose={() => setOpen(false)}
        closeLabel="Tutup kontrol audio"
        maxWidthClass="max-w-sm"
        headerIcon={<Volume2 className="h-5 w-5 text-primary shrink-0" />}
      >
        <div className="space-y-4">
          {/* Primary 1-Tap Mute/Unmute + Quick Track Switch */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                const willUnmute = state.audio.muted;
                toggleMuted();
                if (willUnmute) playSfx("toggle");
              }}
              aria-pressed={state.audio.muted}
              className={`flex-1 min-h-[48px] px-4 rounded-2xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                state.audio.muted
                  ? "bg-danger/12 text-danger border border-danger/30 hover:bg-danger/18"
                  : "bg-primary text-primary-foreground hover:bg-primary-hover"
              }`}
            >
              {state.audio.muted ? (
                <>
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span>Nyalakan Suara</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 shrink-0" />
                  <span>Matikan Suara (Mute)</span>
                </>
              )}
            </button>

            {availableCount > 1 && (
              <button
                type="button"
                data-sfx="custom"
                onClick={() => {
                  const next = cycleBgmTrack();
                  if (next) playSfx("toggle");
                }}
                aria-label="Ganti track musik berikutnya"
                className="min-h-[48px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer shrink-0 whitespace-nowrap transition-colors"
              >
                <SkipForward className="h-4 w-4 text-primary shrink-0" />
                <span>Ganti</span>
              </button>
            )}
          </div>

          {bgmStatus === "blocked" &&
            !state.audio.muted &&
            state.audio.bgmEnabled && (
              <p className="rounded-2xl bg-surface-container-low border border-edge px-3 py-2 text-[11px] text-ink-secondary leading-snug">
                Ketuk di mana saja pada layar untuk memulai musik latar secara halus.
              </p>
            )}

          {/* 3 BGM Slot Pills */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-ink-secondary">
                Musik Latar (BGM)
              </p>
              <span className="text-[11px] text-ink-muted tabular-nums">
                {availableCount}/3 terisi
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              {availableBgmTracks.map((track) => {
                const isSelected =
                  track.available &&
                  activeBgmTrack?.id === track.id &&
                  !state.audio.muted &&
                  state.audio.bgmEnabled;

                return (
                  <button
                    key={track.id}
                    type="button"
                    data-sfx="custom"
                    disabled={!track.available}
                    aria-pressed={isSelected}
                    onClick={() => {
                      setBgmTrack(track.id, true);
                      playSfx("toggle");
                    }}
                    className={`min-h-[48px] px-2 py-1.5 rounded-xl border text-center transition-colors flex flex-col items-center justify-center gap-0.5 ${
                      !track.available
                        ? "border-edge/60 bg-surface-container-low/50 text-ink-muted cursor-not-allowed opacity-70"
                        : isSelected
                        ? "border-primary bg-primary text-primary-foreground cursor-pointer"
                        : "border-edge bg-surface-container-low hover:bg-surface-container text-ink cursor-pointer"
                    }`}
                  >
                    <span className="text-xs font-semibold leading-tight whitespace-nowrap">
                      {track.label}
                    </span>
                    <span
                      className={`text-[10px] leading-tight whitespace-nowrap ${
                        isSelected
                          ? "text-primary-foreground/85"
                          : "text-ink-muted"
                      }`}
                    >
                      {track.available ? (isSelected ? "Aktif" : "Siap") : "Belum diisi"}
                    </span>
                  </button>
                );
              })}
            </div>

            {availableCount < 3 && (
              <p className="text-[11px] text-ink-muted leading-snug">
                Taruh file <code className="text-ink-secondary">idle-1.mp3</code>,{" "}
                <code className="text-ink-secondary">idle-2.mp3</code>, atau{" "}
                <code className="text-ink-secondary">focus-1.mp3</code> (atau{" "}
                <code className="text-ink-secondary">.ogg</code>) di{" "}
                <code className="text-ink-secondary">public/audio/</code>.
              </p>
            )}
          </div>

          {/* Music Volume */}
          <label className="block space-y-1">
            <span className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-medium text-ink-secondary">
                Volume Musik
              </span>
              <span className="text-ink-muted font-semibold">
                {Math.round(state.audio.bgmVolume * 100)}%
              </span>
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={state.audio.bgmVolume}
              disabled={availableCount === 0}
              onChange={(e) => setBgmVolume(Number(e.target.value))}
              className="w-full min-h-[28px] accent-primary cursor-pointer disabled:opacity-40"
            />
          </label>

          {/* UI SFX Toggle & Volume */}
          <div className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-ink">
                Efek Suara Game (SFX)
              </span>
              <button
                type="button"
                role="switch"
                data-sfx="custom"
                aria-checked={state.audio.sfxEnabled}
                aria-label="Aktifkan efek suara game"
                onClick={() => {
                  const next = !state.audio.sfxEnabled;
                  setSfxEnabled(next);
                  if (next) playSfx("toggle");
                }}
                className="min-h-[44px] min-w-[44px] flex items-center justify-end cursor-pointer"
              >
                <span
                  className={`block w-11 h-6 rounded-full transition-colors ${
                    state.audio.sfxEnabled ? "bg-primary" : "bg-edge"
                  }`}
                >
                  <span
                    className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                      state.audio.sfxEnabled ? "translate-x-5.5" : "translate-x-0.5"
                    }`}
                  />
                </span>
              </button>
            </div>

            <label className="block space-y-1">
              <span className="flex items-center justify-between text-xs tabular-nums">
                <span className="text-ink-muted">Volume SFX</span>
                <span className="text-ink-secondary font-semibold">
                  {Math.round(state.audio.sfxVolume * 100)}%
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={state.audio.sfxVolume}
                disabled={!state.audio.sfxEnabled}
                onChange={(e) => setSfxVolume(Number(e.target.value))}
                className="w-full min-h-[28px] accent-primary cursor-pointer disabled:opacity-40"
              />
            </label>
          </div>
        </div>
      </CenterModal>
    </>
  );
}
