"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Download, Share2, Sparkles } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { ForestTreeCanvas } from "@/components/lab/ForestTreeCanvas";
import { toast } from "@/components/ui/Toast";
import {
  getTreeSpeciesMeta,
  type MonthlyWrappedData,
  type TreeSpecies,
} from "@/lib/lab-memories";
import {
  renderWrappedPosterToCanvas,
  WRAPPED_POSTER_THEMES,
  type WrappedPosterThemeId,
} from "@/lib/wrapped-poster";

export interface LumoWrappedCardProps {
  wrappedMonths: MonthlyWrappedData[];
}

type SlideId = "highlights" | "habit" | "poster";

const SLIDE_TABS: Array<{ id: SlideId; label: string }> = [
  { id: "highlights", label: "Sorotan" },
  { id: "habit", label: "Habit & Pohon" },
  { id: "poster", label: "Poster HD" },
];

export function LumoWrappedCard({ wrappedMonths }: LumoWrappedCardProps) {
  const { state, setFlag, playSfx } = useLab();

  // Default to the latest month that has activity, else current month (index 0)
  const initialMonthKey = useMemo(() => {
    const active = wrappedMonths.find(
      (m) => m.activeDays > 0 || m.tasksCompleted > 0
    );
    return active?.monthKey ?? wrappedMonths[0]?.monthKey ?? "";
  }, [wrappedMonths]);

  const [selectedMonthKey, setSelectedMonthKey] = useState(initialMonthKey);
  const [themeId, setThemeId] = useState<WrappedPosterThemeId>("sunset");
  const [activeSlide, setActiveSlide] = useState<SlideId>("poster");
  const [exporting, setExporting] = useState(false);

  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const currentData =
    wrappedMonths.find((m) => m.monthKey === selectedMonthKey) ??
    wrappedMonths[0];

  const activeSpecies: TreeSpecies = currentData
    ? state.monthlySeeds[currentData.monthKey] ?? currentData.defaultSpecies
    : "lentera";

  useEffect(() => {
    if (!state.flags.lumoWrapped || !currentData) return;
    if (activeSlide !== "poster") return;
    const canvas = posterCanvasRef.current;
    if (!canvas) return;
    renderWrappedPosterToCanvas(canvas, currentData, activeSpecies, themeId);
  }, [state.flags.lumoWrapped, currentData, activeSpecies, themeId, activeSlide]);

  if (!state.flags.lumoWrapped) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Lumo Wrapped Bulanan
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("lumoWrapped", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  if (!currentData) return null;

  const speciesMeta = getTreeSpeciesMeta(activeSpecies);

  async function buildPosterBlob(): Promise<Blob | null> {
    if (!currentData) return null;
    const targetCanvas =
      posterCanvasRef.current ?? document.createElement("canvas");
    renderWrappedPosterToCanvas(targetCanvas, currentData, activeSpecies, themeId);
    return new Promise((resolve) => {
      targetCanvas.toBlob((blob) => resolve(blob), "image/png");
    });
  }

  async function handleDownloadPng() {
    if (!currentData || exporting) return;
    setExporting(true);
    try {
      const blob = await buildPosterBlob();
      if (!blob) {
        toast.error("Gagal membuat gambar poster PNG.");
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `lumo-wrapped-${currentData.monthKey}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      playSfx("questWin");
      toast.success(`Poster ${currentData.monthFullLabel} tersimpan (HD PNG)!`);
    } finally {
      setExporting(false);
    }
  }

  async function handleShare() {
    if (!currentData || exporting) return;
    setExporting(true);
    const summaryText = `Lumo Wrapped ${currentData.monthFullLabel} — "${currentData.personaTitle}". ${currentData.activeDays} hari aktif, ${currentData.tasksCompleted} tugas selesai, pohon ${speciesMeta.name} (${currentData.forestStageLabel}).`;

    try {
      const blob = await buildPosterBlob();
      const file = blob
        ? new File([blob], `lumo-wrapped-${currentData.monthKey}.png`, {
            type: "image/png",
          })
        : null;

      if (
        file &&
        typeof navigator !== "undefined" &&
        typeof navigator.canShare === "function" &&
        navigator.canShare({ files: [file] })
      ) {
        await navigator.share({
          title: `Lumo Wrapped ${currentData.monthFullLabel}`,
          text: summaryText,
          files: [file],
        });
        playSfx("complete");
        return;
      }

      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(summaryText);
        toast.success("Ringkasan Lumo Wrapped disalin ke clipboard!");
        playSfx("tap");
        return;
      }

      toast.info("Gunakan tombol Simpan PNG untuk membagikan postermu.");
    } catch {
      // User cancelled share sheet or clipboard denied — no harsh error needed
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Sparkles className="h-5 w-5 text-accent-amber shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Lumo Wrapped Bulanan
            </h2>
            <p className="text-xs text-ink-muted truncate">
              Poster HD 1080×1350 • 100% offline tanpa library luar
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 2C
        </span>
      </div>

      {/* Month Pill Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        {wrappedMonths.map((m) => {
          const isSelected = m.monthKey === currentData.monthKey;
          return (
            <button
              key={m.monthKey}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setSelectedMonthKey(m.monthKey);
                playSfx("tap");
              }}
              className={`min-h-[44px] px-3 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isSelected
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {m.monthFullLabel.split(" ")[0].slice(0, 3)}{" "}
              {m.monthKey.slice(2, 4)}
            </button>
          );
        })}
      </div>

      {/* 3 Preview Slides Tabs */}
      <div className="grid grid-cols-3 gap-1.5">
        {SLIDE_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={activeSlide === tab.id}
            onClick={() => {
              setActiveSlide(tab.id);
              playSfx("toggle");
            }}
            className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
              activeSlide === tab.id
                ? "border-primary bg-primary/10 text-primary"
                : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Interactive Slide Content */}
      {activeSlide === "highlights" && (
        <div className="rounded-2xl border border-edge bg-surface-container-low/80 p-4 space-y-3">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-primary">
              {currentData.monthFullLabel}
            </p>
            <h3 className="text-lg font-bold text-ink leading-snug">
              {currentData.personaTitle}
            </h3>
            <p className="text-xs text-ink-secondary leading-relaxed">
              &ldquo;{currentData.personaQuote}&rdquo;
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-card border border-edge/70 p-3">
              <p className="text-[10px] text-ink-muted">Hari Aktif</p>
              <p className="text-base font-bold text-ink tabular-nums">
                {currentData.activeDays} hari
              </p>
            </div>
            <div className="rounded-xl bg-card border border-edge/70 p-3">
              <p className="text-[10px] text-ink-muted">Streak Terbaik</p>
              <p className="text-base font-bold text-primary tabular-nums">
                {currentData.bestStreakInMonth} hari
              </p>
            </div>
            <div className="rounded-xl bg-card border border-edge/70 p-3">
              <p className="text-[10px] text-ink-muted">Tugas &amp; Quest</p>
              <p className="text-base font-bold text-ink tabular-nums">
                {currentData.tasksCompleted} / {currentData.questsCompleted}
              </p>
            </div>
            <div className="rounded-xl bg-card border border-edge/70 p-3">
              <p className="text-[10px] text-ink-muted">Status 80/20</p>
              <p className="text-sm font-bold text-ink tabular-nums">
                {currentData.expenseRatioPct !== null
                  ? `${currentData.expenseRatioPct}%`
                  : currentData.savingsStatusLabel}
              </p>
            </div>
          </div>
        </div>
      )}

      {activeSlide === "habit" && (
        <div className="rounded-2xl border border-edge bg-surface-container-low/80 p-4 flex flex-col items-center gap-3 text-center">
          <ForestTreeCanvas
            species={activeSpecies}
            stage={currentData.forestStage}
            size={140}
            ariaLabel={`${speciesMeta.name} ${currentData.monthFullLabel}`}
          />
          <div className="space-y-1">
            <p className="text-sm font-bold text-ink">
              {speciesMeta.name} · {currentData.forestStageLabel}
            </p>
            <p className="text-xs text-ink-secondary">
              Habit favorit:{" "}
              <span className="font-semibold text-ink">
                {currentData.topHabitName}
              </span>
            </p>
            <p className="text-xs text-ink-muted tabular-nums">
              {currentData.totalHabitTicks} langkah habit tercatat · Lv.{" "}
              {currentData.level} ({currentData.totalXp} XP)
            </p>
          </div>
        </div>
      )}

      {activeSlide === "poster" && (
        <div className="space-y-3">
          {/* 3 Poster Theme Pills */}
          <div className="grid grid-cols-3 gap-1.5">
            {WRAPPED_POSTER_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={themeId === t.id}
                onClick={() => {
                  setThemeId(t.id);
                  playSfx("tap");
                }}
                className={`min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors leading-tight ${
                  themeId === t.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-edge bg-surface-container-low/75 p-3">
            <canvas
              ref={posterCanvasRef}
              role="img"
              aria-label={`Pratinjau poster Lumo Wrapped ${currentData.monthFullLabel}`}
              className="w-full max-w-[290px] aspect-[4/5] mx-auto block rounded-2xl shadow-md"
            />
          </div>
        </div>
      )}

      {/* Save PNG & Share Action Bar */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleDownloadPng()}
          className="min-h-[44px] px-3 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Download className="h-4 w-4 shrink-0" />
          <span>{exporting ? "Membuat..." : "Simpan PNG"}</span>
        </button>

        <button
          type="button"
          disabled={exporting}
          onClick={() => void handleShare()}
          className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 whitespace-nowrap"
        >
          <Share2 className="h-4 w-4 text-primary shrink-0" />
          <span>Bagikan</span>
        </button>
      </div>
    </section>
  );
}
