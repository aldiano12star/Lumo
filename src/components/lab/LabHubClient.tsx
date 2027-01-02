"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import dynamic from "next/dynamic";
import {
  CloudRain,
  FlaskConical,
  Headphones,
  Music,
  Pause,
  Play,
  Search,
  Send,
  Sliders,
  Volume2,
  VolumeX,
  Wind,
  Waves,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { MascotLabCard } from "@/components/lab/MascotLabCard";
import { LightJarCard } from "@/components/lab/LightJarCard";
import { HoloAchievementGallery } from "@/components/lab/HoloAchievementGallery";
import { YearHeatmapCard } from "@/components/lab/YearHeatmapCard";
import { LumoRoomCard } from "@/components/lab/LumoRoomCard";
import { FsrsFlashcardCard } from "@/components/lab/FsrsFlashcardCard";
import type { LabTabId } from "@/lib/command-palette";
import type {
  AchievementCard,
  LightJarOrbsSummary,
} from "@/lib/lab-visuals";
import type { YearHeatmapSummary } from "@/lib/lab-memories";
import type { RpgProgressSummary } from "@/lib/lab-rpg";
import {
  AMBIENT_PRESETS,
  LAB_ROADMAP,
  type AmbientChannelKey,
} from "@/lib/lab-flags";
import {
  activateTelegramWebhookAction,
  deactivateTelegramWebhookAction,
  getTelegramTwoWayStatusAction,
  type TelegramTwoWayStatus,
} from "@/server/actions/telegram-lab.actions";
import { toast } from "@/components/ui/Toast";

// Strict lazy code-splitting: katex & mermaid stay out of initial bundles
const FormulaNotesCard = dynamic(
  () => import("@/components/lab/FormulaNotesCard"),
  {
    ssr: false,
    loading: () => (
      <div className="rounded-3xl border border-edge bg-card p-6 text-center text-xs text-ink-muted">
        Memuat Catatan Rumus &amp; Diagram...
      </div>
    ),
  }
);

type StudySubTab = "all" | "flashcard" | "notes";

const STUDY_SUB_TABS: Array<{ id: StudySubTab; label: string }> = [
  { id: "all", label: "Semua Belajar" },
  { id: "flashcard", label: "Flashcard" },
  { id: "notes", label: "Rumus & Diagram" },
];

const CHANNEL_META: Array<{
  key: AmbientChannelKey;
  label: string;
  hint: string;
  icon: typeof CloudRain;
}> = [
  {
    key: "rain",
    label: "Hujan Rintik",
    hint: "Noise lembut + modulasi lambat",
    icon: CloudRain,
  },
  {
    key: "cozyPad",
    label: "Cozy Pad (Idle)",
    hint: "Akor hangat Cmaj9 gaya menu santai",
    icon: Music,
  },
  {
    key: "nightWind",
    label: "Angin Malam",
    hint: "Pink noise berayun pelan",
    icon: Wind,
  },
  {
    key: "brownNoise",
    label: "Brown Noise",
    hint: "Desis rendah untuk fokus dalam",
    icon: Waves,
  },
];

const STATUS_BADGE: Record<
  "ACTIVE" | "MAIN_APP",
  { label: string; className: string }
> = {
  ACTIVE: {
    label: "Aktif di Lab",
    className: "bg-primary/10 text-primary",
  },
  MAIN_APP: {
    label: "Di Aplikasi Utama",
    className: "bg-success/15 text-success",
  },
};

const COMMAND_LIST = [
  "/status",
  "/salat",
  "/salat -1",
  "/habit <nama>",
  "/jajan 12k es teh tunai",
  "/masuk 50rb saku ewallet",
  "/tugas PR Kimia besok",
  "/selesai <kata kunci>",
] as const;

const LAB_TABS: Array<{ id: LabTabId; label: string }> = [
  { id: "all", label: "Semua" },
  { id: "visual", label: "Visual & Fisika" },
  { id: "games", label: "Permainan" },
  { id: "study", label: "Belajar" },
  { id: "data", label: "Data" },
  { id: "audio", label: "Audio & Bot" },
];

export interface LabHubClientProps {
  initialTab?: LabTabId;
  jarOrbsSummary: LightJarOrbsSummary;
  achievementCards: AchievementCard[];
  yearHeatmap: YearHeatmapSummary;
  rpgProgress: RpgProgressSummary;
}

export function LabHubClient({
  initialTab = "all",
  jarOrbsSummary,
  achievementCards,
  yearHeatmap,
  rpgProgress,
}: LabHubClientProps) {
  const {
    state,
    setFlag,
    setMuted,
    setSfxVolume,
    setAmbientVolume,
    setChannelVolume,
    applyPreset,
    toggleAmbient,
    openCommandPalette,
    playSfx,
  } = useLab();

  const [activeTab, setActiveTab] = useState<LabTabId>(initialTab);
  const [studySubTab, setStudySubTab] = useState<StudySubTab>("all");
  const [demoStep, setDemoStep] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [tgStatus, setTgStatus] = useState<TelegramTwoWayStatus | null>(null);
  const [tgLoading, setTgLoading] = useState(true);
  const [isTgPending, startTgTransition] = useTransition();

  const loadTgStatus = useCallback(async () => {
    setTgLoading(true);
    const res = await getTelegramTwoWayStatusAction();
    if (res.success && res.data) {
      setTgStatus(res.data);
    }
    setTgLoading(false);
  }, []);

  useEffect(() => {
    void loadTgStatus();
  }, [loadTgStatus]);

  const isPlaying =
    state.flags.idleAmbient && state.audio.ambientPlaying && !state.audio.muted;

  function handleHabitStepDemo() {
    const nextStep = demoStep >= 5 ? 1 : demoStep + 1;
    setDemoStep(nextStep);
    playSfx("habitStep", { step: nextStep, total: 5 });
  }

  function handleActivateTelegram() {
    startTgTransition(async () => {
      const res = await activateTelegramWebhookAction();
      if (res.success) {
        playSfx("questWin");
        toast.success(res.message);
      } else {
        toast.error(res.message);
      }
      await loadTgStatus();
    });
  }

  function handleDeactivateTelegram() {
    startTgTransition(async () => {
      const res = await deactivateTelegramWebhookAction();
      if (res.success) {
        toast.info(res.message);
      } else {
        toast.error(res.message);
      }
      await loadTgStatus();
    });
  }

  const tgBadge = !tgStatus
    ? { label: "Memuat...", className: "bg-surface-container text-ink-muted" }
    : !tgStatus.hasWebhookSecret
    ? {
        label: "Butuh Secret di Vercel",
        className: "bg-warning/15 text-warning",
      }
    : !tgStatus.hasChatId
    ? { label: "Butuh Chat ID", className: "bg-warning/15 text-warning" }
    : tgStatus.isActive && tgStatus.urlMatch
    ? { label: "Aktif 2-Arah", className: "bg-success/15 text-success" }
    : { label: "Siap Diaktifkan", className: "bg-primary/10 text-primary" };

  const showVisual = activeTab === "all" || activeTab === "visual";
  const showGames = activeTab === "all" || activeTab === "games";
  const showStudy = activeTab === "all" || activeTab === "study";
  const showData = activeTab === "all" || activeTab === "data";
  const showAudio = activeTab === "all" || activeTab === "audio";

  return (
    <div className="space-y-4">
      {/* Category Filter Pills */}
      <nav
        aria-label="Filter kategori Lab"
        className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5"
      >
        {LAB_TABS.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={isActive}
              onClick={() => {
                setActiveTab(tab.id);
                playSfx("tap");
              }}
              className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isActive
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-card text-ink-secondary hover:text-ink"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* 1. Visual & Fisika */}
      {showVisual && (
        <>
          <MascotLabCard />
          <LightJarCard summary={jarOrbsSummary} />
          <HoloAchievementGallery cards={achievementCards} />
        </>
      )}

      {/* 2. Permainan & Kamar Lumo */}
      {showGames && <LumoRoomCard rpgProgress={rpgProgress} />}

      {/* 3. Belajar */}
      {showStudy && (
        <>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {STUDY_SUB_TABS.map((sub) => (
              <button
                key={sub.id}
                type="button"
                aria-pressed={studySubTab === sub.id}
                onClick={() => {
                  setStudySubTab(sub.id);
                  playSfx("tap");
                }}
                className={`min-h-[44px] px-3 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  studySubTab === sub.id
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {sub.label}
              </button>
            ))}
          </div>

          {(studySubTab === "all" || studySubTab === "flashcard") && (
            <FsrsFlashcardCard />
          )}
          {(studySubTab === "all" || studySubTab === "notes") && (
            <FormulaNotesCard />
          )}

          {state.flags.commandPalette && (
            <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0 flex-1">
                <Search className="h-5 w-5 text-primary shrink-0 mt-0.5" />
                <div className="min-w-0 flex-1 space-y-0.5">
                  <h2 className="text-base font-bold text-ink truncate">
                    Command Palette (Ctrl+K)
                  </h2>
                  <p className="text-xs text-ink-muted leading-snug">
                    Tekan <strong>Ctrl+K</strong> / <strong>⌘+K</strong> di laptop atau ikon cari di Beranda HP untuk lompat cepat.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  openCommandPalette();
                  playSfx("tap");
                }}
                className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold cursor-pointer shrink-0 whitespace-nowrap"
              >
                Buka Command Palette
              </button>
            </section>
          )}
        </>
      )}

      {/* 4. Data: Heatmap 365 Hari */}
      {showData && <YearHeatmapCard heatmap={yearHeatmap} />}

      {/* 5. Audio Studio & Bot Telegram 2-Arah */}
      {showAudio && (
        <>
          <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Headphones className="h-5 w-5 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-ink truncate">
                    Lumo Sound Studio
                  </h2>
                  <p className="text-xs text-ink-muted truncate">
                    Web Audio API murni • 0 KB MP3 • 100% offline
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setMuted(!state.audio.muted)}
                aria-pressed={state.audio.muted}
                aria-label={state.audio.muted ? "Bunyikan audio" : "Bisukan audio"}
                className={`min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer transition-colors ${
                  state.audio.muted
                    ? "bg-danger/10 text-danger"
                    : "bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {state.audio.muted ? (
                  <VolumeX className="h-4.5 w-4.5" />
                ) : (
                  <Volume2 className="h-4.5 w-4.5" />
                )}
              </button>
            </div>

            <div className="space-y-2.5">
              <button
                type="button"
                disabled={!state.flags.idleAmbient}
                onClick={toggleAmbient}
                className={`w-full min-h-[46px] px-4 rounded-2xl font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-45 ${
                  isPlaying
                    ? "bg-success text-primary-foreground"
                    : "bg-primary text-primary-foreground hover:bg-primary-hover"
                }`}
              >
                {isPlaying ? (
                  <>
                    <Pause className="h-4 w-4 shrink-0" />
                    <span>Jeda Soundscape</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 shrink-0" />
                    <span>Putar Soundscape</span>
                  </>
                )}
              </button>

              <div className="grid grid-cols-3 gap-1.5">
                {AMBIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={!state.flags.idleAmbient}
                    onClick={() => {
                      applyPreset(preset.id, true);
                      playSfx("toggle");
                    }}
                    className="min-h-[44px] px-2 rounded-xl border border-edge bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-ink cursor-pointer disabled:opacity-45 leading-tight"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block space-y-1">
              <span className="flex items-center justify-between text-xs tabular-nums">
                <span className="font-semibold text-ink">Volume Utama Ambient</span>
                <span className="text-ink-muted font-semibold">
                  {Math.round(state.audio.ambientVolume * 100)}%
                </span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={state.audio.ambientVolume}
                disabled={!state.flags.idleAmbient}
                onChange={(e) => setAmbientVolume(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer disabled:opacity-40"
              />
            </label>

            <div className="space-y-2.5 pt-1 border-t border-edge/60">
              {CHANNEL_META.map(({ key, label, hint, icon: Icon }) => {
                const val = state.audio.channels[key];
                return (
                  <label key={key} className="block space-y-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 min-w-0 flex-1">
                        <Icon className="h-4 w-4 text-primary shrink-0" />
                        <span className="min-w-0 flex-1">
                          <span className="text-xs font-semibold text-ink block truncate">
                            {label}
                          </span>
                          <span className="text-[11px] text-ink-muted block truncate">
                            {hint}
                          </span>
                        </span>
                      </span>
                      <span className="text-xs font-semibold text-ink-secondary tabular-nums shrink-0">
                        {Math.round(val * 100)}%
                      </span>
                    </span>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={val}
                      disabled={!state.flags.idleAmbient}
                      onChange={(e) => setChannelVolume(key, Number(e.target.value))}
                      className="w-full accent-primary cursor-pointer disabled:opacity-40"
                    />
                  </label>
                );
              })}
            </div>

            <div className="space-y-2.5 pt-2 border-t border-edge/60">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  Papan Uji SFX
                </h3>
                <span className="text-xs text-ink-secondary tabular-nums">
                  Vol {Math.round(state.audio.sfxVolume * 100)}%
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                aria-label="Volume efek suara UI"
                value={state.audio.sfxVolume}
                disabled={!state.flags.uiSfx}
                onChange={(e) => setSfxVolume(Number(e.target.value))}
                className="w-full accent-primary cursor-pointer disabled:opacity-40"
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => playSfx("tap")}
                  className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
                >
                  Tap
                </button>
                <button
                  type="button"
                  onClick={handleHabitStepDemo}
                  className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer tabular-nums"
                >
                  Habit {demoStep === 0 ? "1" : demoStep}/5
                </button>
                <button
                  type="button"
                  onClick={() => playSfx("complete")}
                  className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
                >
                  Selesai
                </button>
                <button
                  type="button"
                  onClick={() => playSfx("waterDrop")}
                  className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
                >
                  Tetes Air
                </button>
                <button
                  type="button"
                  onClick={() => playSfx("lumoPoke")}
                  className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer"
                >
                  Ketuk Lumo
                </button>
                <button
                  type="button"
                  onClick={() => playSfx("questWin")}
                  className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-primary cursor-pointer"
                >
                  Quest Selesai
                </button>
              </div>
            </div>
          </section>

          <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <Send className="h-5 w-5 text-primary shrink-0" />
                <div className="min-w-0 flex-1">
                  <h2 className="text-base font-bold text-ink truncate">
                    Bot Telegram 2-Arah
                  </h2>
                  <p className="text-xs text-ink-muted leading-snug">
                    Catat jajan, tugas, +1 salat &amp; cek status langsung dari chat
                  </p>
                </div>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 ${tgBadge.className}`}
              >
                {tgBadge.label}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-1.5 text-[11px]">
              <div className="rounded-xl border border-edge bg-surface-container-low px-2.5 py-2 text-center">
                <p className="text-ink-muted">Bot Token</p>
                <p
                  className={`font-bold ${
                    tgStatus?.hasBotToken ? "text-success" : "text-warning"
                  }`}
                >
                  {tgLoading ? "..." : tgStatus?.hasBotToken ? "Siap" : "Belum"}
                </p>
              </div>
              <div className="rounded-xl border border-edge bg-surface-container-low px-2.5 py-2 text-center">
                <p className="text-ink-muted">Secret</p>
                <p
                  className={`font-bold ${
                    tgStatus?.hasWebhookSecret ? "text-success" : "text-warning"
                  }`}
                >
                  {tgLoading ? "..." : tgStatus?.hasWebhookSecret ? "Siap" : "Belum"}
                </p>
              </div>
              <div className="rounded-xl border border-edge bg-surface-container-low px-2.5 py-2 text-center">
                <p className="text-ink-muted">Chat ID</p>
                <p
                  className={`font-bold ${
                    tgStatus?.hasChatId ? "text-success" : "text-warning"
                  }`}
                >
                  {tgLoading ? "..." : tgStatus?.hasChatId ? "Terkunci" : "Belum"}
                </p>
              </div>
            </div>

            {tgStatus && !tgStatus.hasWebhookSecret && (
              <p className="rounded-2xl bg-warning/10 border border-warning/25 px-3.5 py-2.5 text-xs text-ink-secondary leading-relaxed">
                Tambahkan <code className="font-semibold text-ink">TELEGRAM_WEBHOOK_SECRET</code> di
                Vercel Environment Variables lalu Redeploy sebelum mengaktifkan webhook.
              </p>
            )}

            {tgStatus?.lastErrorMessage && (
              <p className="rounded-2xl bg-danger/10 border border-danger/25 px-3.5 py-2 text-xs text-danger leading-relaxed">
                Info webhook terakhir: {tgStatus.lastErrorMessage}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isTgPending || tgLoading || !tgStatus?.hasWebhookSecret}
                onClick={handleActivateTelegram}
                className="flex-1 min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5 shrink-0" />
                <span>
                  {isTgPending
                    ? "Menyinkronkan..."
                    : "Aktifkan / Sinkronkan Bot 2-Arah"}
                </span>
              </button>

              {tgStatus?.isActive && (
                <button
                  type="button"
                  disabled={isTgPending}
                  onClick={handleDeactivateTelegram}
                  className="min-h-[44px] px-3.5 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink-secondary cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  Matikan Webhook
                </button>
              )}
            </div>

            <div className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-3 space-y-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                Perintah Cepat (0 Token)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {COMMAND_LIST.map((cmd) => (
                  <code
                    key={cmd}
                    className="px-2 py-1 rounded-lg bg-card border border-edge/80 text-[11px] text-ink"
                  >
                    {cmd}
                  </code>
                ))}
              </div>
            </div>
          </section>
        </>
      )}

      {/* 6. Saklar Fitur di Lab */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <Sliders className="h-5 w-5 text-primary shrink-0" />
          <h2 className="text-base font-bold text-ink">
            Saklar Modul Lab
          </h2>
        </div>

        <ul className="divide-y divide-edge/60">
          {(
            [
              {
                key: "fsrsCards",
                title: "Flashcard Pintar (FSRS)",
                desc: "Tampilkan studio kartu hafalan anti-lupa dengan jadwal otomatis.",
              },
              {
                key: "formulaNotes",
                title: "Catatan Rumus & Diagram",
                desc: "Aktifkan editor KaTeX + Mermaid strict bebas XSS di tab Belajar.",
              },
              {
                key: "commandPalette",
                title: "Command Palette (Ctrl+K)",
                desc: "Aktifkan pintasan global Ctrl+K dan tombol cari cepat di Beranda.",
              },
              {
                key: "lumoRoom",
                title: "Toko Koin & Kamar Lumo",
                desc: "Tampilkan kamar Canvas 2D interaktif dan toko dekorasi koin.",
              },
              {
                key: "physicsJar",
                title: "Toples Bola Cahaya (Fisika)",
                desc: "Aktifkan simulasi fisika 2D matter-js khusus di halaman /lab.",
              },
              {
                key: "holoCards",
                title: "Kartu Pencapaian 3D",
                desc: "Tampilkan galeri kartu holografik dan modal inspeksi 3D.",
              },
              {
                key: "heatmap365",
                title: "Heatmap 365 Hari",
                desc: "Tampilkan kalender intensitas aktivitas 53 minggu WIB.",
              },
              {
                key: "uiSfx",
                title: "UI Sound Effect",
                desc: "Aktifkan bunyi hangat saat mengetuk tab, habit, Lumo & quest.",
              },
              {
                key: "idleAmbient",
                title: "Global Soundscape",
                desc: "Izinkan mixer suara latar tetap mengalir saat berpindah tab.",
              },
            ] as const
          ).map((item) => {
            const enabled = state.flags[item.key];
            return (
              <li
                key={item.key}
                className="py-3 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-sm font-semibold text-ink">{item.title}</p>
                  <p className="text-xs text-ink-muted leading-snug">
                    {item.desc}
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.title}
                  onClick={() => {
                    const next = !enabled;
                    setFlag(item.key, next);
                    if (next) playSfx("toggle");
                  }}
                  className="min-h-[44px] min-w-[44px] flex items-center justify-end cursor-pointer shrink-0"
                >
                  <span
                    className={`block w-11 h-6 rounded-full transition-colors ${
                      enabled ? "bg-primary" : "bg-edge"
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-card shadow-xs transform transition-transform mt-0.5 ${
                        enabled ? "translate-x-5.5" : "translate-x-0.5"
                      }`}
                    />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      {/* 7. Status Katalog Fitur Lumo */}
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-3">
        <div className="flex items-center gap-2">
          <FlaskConical className="h-5 w-5 text-accent-amber shrink-0" />
          <h2 className="text-base font-bold text-ink">
            Status Fitur Lumo
          </h2>
        </div>

        <ul className="space-y-2">
          {LAB_ROADMAP.map((item) => {
            const badge = STATUS_BADGE[item.status];
            return (
              <li
                key={item.key}
                className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-3 flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-xs font-bold text-ink">
                      {item.title}
                    </span>
                    <span className="text-[10px] font-medium text-ink-muted">
                      · Gel. {item.wave}
                    </span>
                  </div>
                  <p className="text-[11px] text-ink-secondary leading-snug">
                    {item.summary}
                  </p>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 ${badge.className}`}
                >
                  {badge.label}
                </span>
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}
