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
    toggleBgmEnabled,
    setBgmTrack,
    cycleBgmTrack,
    setSfxEnabled,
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
          {/* Section 1: Musik Latar (Toggle + Quick Switch + 3 Track Pills) */}
          <div className="rounded-2xl border border-edge bg-surface-container-low p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-ink">Musik Latar</p>
                <p className="text-[11px] text-ink-muted tabular-nums">
                  {availableCount}/3 track terisi
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {availableCount > 1 && (
                  <button
                    type="button"
                    data-sfx="custom"
                    onClick={() => {
                      const next = cycleBgmTrack();
                      if (next) playSfx("toggle");
                    }}
                    aria-label="Ganti track musik berikutnya"
                    className="min-h-[44px] px-2.5 rounded-xl border border-edge bg-card hover:bg-surface-container text-[11px] font-semibold text-ink flex items-center gap-1 cursor-pointer whitespace-nowrap transition-colors"
                  >
                    <SkipForward className="h-3.5 w-3.5 text-primary shrink-0" />
                    <span>Ganti</span>
                  </button>
                )}

                <button
                  type="button"
                  role="switch"
                  data-sfx="custom"
                  aria-checked={state.audio.bgmEnabled}
                  aria-label="Aktifkan musik latar"
                  onClick={() => {
                    const willEnable = !state.audio.bgmEnabled;
                    toggleBgmEnabled();
                    if (willEnable && !state.audio.muted) playSfx("toggle");
                  }}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-end cursor-pointer"
                >
                  <span
                    className={`block w-11 h-6 rounded-full transition-colors ${
                      state.audio.bgmEnabled ? "bg-primary" : "bg-edge"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                        state.audio.bgmEnabled
                          ? "translate-x-5.5"
                          : "translate-x-0.5"
                      }`}
                    />
                  </span>
                </button>
              </div>
            </div>

            {bgmStatus === "blocked" &&
              !state.audio.muted &&
              state.audio.bgmEnabled && (
                <p className="rounded-xl bg-card border border-edge/80 px-2.5 py-2 text-[11px] text-ink-secondary leading-snug">
                  Ketuk di mana saja pada layar untuk memulai musik latar secara halus.
                </p>
              )}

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
                        ? "border-edge/60 bg-card/50 text-ink-muted cursor-not-allowed opacity-70"
                        : isSelected
                        ? "border-primary bg-primary text-primary-foreground cursor-pointer"
                        : "border-edge bg-card hover:bg-surface-container text-ink cursor-pointer"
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
                      {track.available
                        ? isSelected
                          ? "Aktif"
                          : "Siap"
                        : "Belum diisi"}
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

          {/* Section 2: Suara Klik & Tombol */}
          <div className="rounded-2xl border border-edge bg-surface-container-low p-3 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-bold text-ink">
                Suara Klik &amp; Tombol
              </p>
              <p className="text-[11px] text-ink-muted leading-snug">
                Bunyi klik tombol, +1 habit, dan perayaan tugas.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              data-sfx="custom"
              aria-checked={state.audio.sfxEnabled}
              aria-label="Aktifkan suara klik dan tombol"
              onClick={() => {
                const next = !state.audio.sfxEnabled;
                setSfxEnabled(next);
                if (next && !state.audio.muted) playSfx("toggle");
              }}
              className="min-h-[44px] min-w-[44px] flex items-center justify-end cursor-pointer shrink-0"
            >
              <span
                className={`block w-11 h-6 rounded-full transition-colors ${
                  state.audio.sfxEnabled ? "bg-primary" : "bg-edge"
                }`}
              >
                <span
                  className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                    state.audio.sfxEnabled
                      ? "translate-x-5.5"
                      : "translate-x-0.5"
                  }`}
                />
              </span>
            </button>
          </div>

          {/* Bottom Master Mute Button + Phone Volume Hint */}
          <div className="space-y-2">
            <button
              type="button"
              data-sfx="custom"
              onClick={() => {
                const willUnmute = state.audio.muted;
                toggleMuted();
                if (willUnmute) playSfx("toggle");
              }}
              aria-pressed={state.audio.muted}
              className={`w-full min-h-[46px] px-4 rounded-2xl font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                state.audio.muted
                  ? "bg-primary text-primary-foreground hover:bg-primary-hover"
                  : "border border-danger/30 bg-danger/10 text-danger hover:bg-danger/15"
              }`}
            >
              {state.audio.muted ? (
                <>
                  <Volume2 className="h-4 w-4 shrink-0" />
                  <span>Aktifkan Suara</span>
                </>
              ) : (
                <>
                  <VolumeX className="h-4 w-4 shrink-0" />
                  <span>Bisukan Semua</span>
                </>
              )}
            </button>

            <p className="text-[11px] text-ink-muted text-center">
              Besar-kecil suara mengikuti tombol volume HP kamu.
            </p>
          </div>
        </div>
      </CenterModal>
    </>
  );
}
