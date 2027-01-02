"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { m } from "motion/react";
import { Shield, Sprout, Trees } from "lucide-react";
import { CenterModal } from "@/components/ui/CenterModal";
import { MemoryForestCard } from "@/components/lab/MemoryForestCard";
import type { MemoryForestMonth } from "@/lib/lab-memories";

const GardenRiveCanvas = dynamic(
  () => import("@/components/habits/GardenRiveCanvas"),
  {
    ssr: false,
    loading: () => (
      <div
        className="w-full max-w-[300px] aspect-[5/3] mx-auto rounded-2xl bg-surface-container/40 motion-safe:animate-pulse"
        aria-hidden="true"
      />
    ),
  }
);

export interface HeatmapDayItem {
  dateKey: string; // "YYYY-MM-DD"
  dayNumber: number;
  weekdayIndex: number; // 0=Sen .. 6=Min
  label: string; // e.g. "Sel, 15 Des"
  completedCount: number;
  totalCount: number;
  isFuture: boolean;
  isToday: boolean;
  isShielded?: boolean;
}

/**
 * Adapter boundary for Tahap B (Rive / Lottie swap target).
 * Keep these props stable so HabitListClient and habit/page.tsx stay untouched.
 */
export interface HabitGrowthGardenProps {
  monthlyConsistencyPct: number;
  treeProgressPct?: number;
  treeCompletedCount?: number;
  treeTargetGoalCount?: number;
  monthLabel: string;
  heatmapDays: HeatmapDayItem[];
  waterPulseKey?: number;
  memoryForest?: MemoryForestMonth[];
}

type GardenStage = 0 | 1 | 2 | 3 | 4;

function getGardenStage(pct: number): GardenStage {
  if (pct <= 0) return 0;
  if (pct <= 25) return 1;
  if (pct <= 50) return 2;
  if (pct <= 75) return 3;
  return 4;
}

const STAGE_LABELS: Record<GardenStage, { title: string; hint: string }> = {
  0: {
    title: "Bibit Awal",
    hint: "Centang 1 habit untuk menumbuhkan tunas pertama.",
  },
  1: {
    title: "Tunas Pertama",
    hint: "Akar mulai kuat—terus siram pelan-pelan tiap hari.",
  },
  2: {
    title: "Pohon Muda",
    hint: "Cabang baru bermunculan, ritmemu makin terasa.",
  },
  3: {
    title: "Pohon Rindang",
    hint: "Daun makin lebat! Konsistensimu bulan ini keren.",
  },
  4: {
    title: "Taman Mekar",
    hint: "Lentera terakota menyala—ritme terbaikmu bulan ini!",
  },
};

function getHeatLevelClass(day: HeatmapDayItem): string {
  if (day.isFuture) return "bg-surface-container/40 opacity-45";
  if (day.totalCount <= 0 || day.completedCount <= 0) {
    return "bg-surface-container";
  }
  const ratio = day.completedCount / day.totalCount;
  if (ratio < 0.34) return "bg-[#F3CDBB] dark:bg-[#5E3A2F]";
  if (ratio < 0.67) return "bg-[#ECA58C] dark:bg-[#8E4B3A]";
  if (ratio < 1) return "bg-[#E28567] dark:bg-[#B85A42]";
  return "bg-primary";
}

function LightTreeSvg({
  stage,
  pulseKey,
}: {
  stage: GardenStage;
  pulseKey: number;
}) {
  return (
    <svg
      viewBox="0 0 220 138"
      className="w-full max-w-[230px] h-auto mx-auto overflow-visible"
      role="img"
      aria-label={`Pohon cahaya tahap ${STAGE_LABELS[stage].title}`}
    >
      {/* Subtle light-water pulse ring when a habit is checked */}
      {pulseKey > 0 && (
        <m.circle
          key={pulseKey}
          cx="110"
          cy="78"
          r="18"
          fill="none"
          stroke="var(--accent-amber)"
          strokeWidth="2.5"
          initial={{ scale: 0.6, opacity: 0.85 }}
          animate={{ scale: 2.8, opacity: 0 }}
          transition={{ duration: 0.75, ease: "easeOut" }}
          style={{ transformOrigin: "110px 78px" }}
        />
      )}

      {/* Ground Mound */}
      <ellipse cx="110" cy="118" rx="76" ry="12" fill="var(--surface-container)" />
      <ellipse cx="110" cy="116" rx="64" ry="8.5" fill="var(--edge)" opacity="0.55" />

      {/* Swaying grass blades */}
      <m.path
        d="M66 115 Q63 107 60 105"
        stroke="var(--success)"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
        animate={{ rotate: [-3, 3, -3] }}
        transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "66px 115px" }}
      />
      <m.path
        d="M154 115 Q157 106 161 104"
        stroke="var(--success)"
        strokeWidth="2.2"
        strokeLinecap="round"
        fill="none"
        opacity="0.7"
        animate={{ rotate: [3, -3, 3] }}
        transition={{ duration: 3.8, repeat: Infinity, ease: "easeInOut" }}
        style={{ transformOrigin: "154px 115px" }}
      />

      {/* STAGE 0: Warm Pulsing Seed */}
      {stage === 0 && (
        <m.g
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 18 }}
          style={{ transformOrigin: "110px 110px" }}
        >
          <m.circle
            cx="110"
            cy="108"
            r="15"
            fill="var(--accent-amber)"
            opacity="0.22"
            animate={{ scale: [0.92, 1.25, 0.92], opacity: [0.18, 0.36, 0.18] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "110px 108px" }}
          />
          <ellipse cx="110" cy="110" rx="8.5" ry="6.5" fill="var(--accent-amber)" />
          <ellipse cx="107" cy="108" rx="3" ry="1.8" fill="#FFFBF4" opacity="0.65" />
        </m.g>
      )}

      {/* STAGE 1: Small Sprout (2-3 leaves) */}
      {stage === 1 && (
        <m.g
          initial={{ scaleY: 0.3, opacity: 0 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 260, damping: 15 }}
          style={{ transformOrigin: "110px 115px" }}
        >
          <path
            d="M110 115 Q110 96 110 86"
            stroke="var(--success)"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <m.path
            d="M110 92 Q92 80 95 96 Q104 100 110 92 Z"
            fill="var(--success)"
            animate={{ rotate: [-3, 3, -3] }}
            transition={{ duration: 3.2, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "110px 92px" }}
          />
          <m.path
            d="M110 89 Q127 77 125 93 Q116 97 110 89 Z"
            fill="#52B788"
            animate={{ rotate: [3, -3, 3] }}
            transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "110px 89px" }}
          />
          <circle cx="110" cy="81" r="4" fill="var(--accent-amber)" />
        </m.g>
      )}

      {/* STAGE 2-4: Growing Trunk + Layered Canopy */}
      {stage >= 2 && (
        <m.g
          key={`tree-${stage}`}
          initial={{ scaleY: 0.82, opacity: 0.6 }}
          animate={{ scaleY: 1, opacity: 1 }}
          transition={{ type: "spring", stiffness: 220, damping: 14 }}
          style={{ transformOrigin: "110px 115px" }}
        >
          {/* Trunk & Branches */}
          <path
            d={
              stage === 2
                ? "M106 115 Q108 92 108 72 L112 72 Q112 92 114 115 Z"
                : "M103 115 Q106 88 106 60 L114 60 Q114 88 117 115 Z"
            }
            fill="#8C6D53"
          />
          <path
            d="M108 82 Q96 76 89 68"
            stroke="#8C6D53"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />
          <path
            d="M112 80 Q124 73 132 66"
            stroke="#8C6D53"
            strokeWidth="4"
            strokeLinecap="round"
            fill="none"
          />

          {/* Layered Canopy */}
          <m.circle
            cx="87"
            cy={stage === 2 ? 65 : 62}
            r={stage === 2 ? 17 : stage === 3 ? 22 : 25}
            fill="#52B788"
            animate={{ rotate: [-2.2, 2.2, -2.2] }}
            transition={{ duration: 4.1, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "87px 78px" }}
          />
          <m.circle
            cx="133"
            cy={stage === 2 ? 63 : 60}
            r={stage === 2 ? 17 : stage === 3 ? 22 : 25}
            fill="#2E7D5B"
            animate={{ rotate: [2.2, -2.2, 2.2] }}
            transition={{ duration: 4.6, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "133px 76px" }}
          />
          <m.circle
            cx="110"
            cy={stage === 2 ? 50 : stage === 3 ? 44 : 41}
            r={stage === 2 ? 22 : stage === 3 ? 28 : 31}
            fill="var(--success)"
            animate={{ rotate: [-1.5, 1.5, -1.5] }}
            transition={{ duration: 3.9, repeat: Infinity, ease: "easeInOut" }}
            style={{ transformOrigin: "110px 66px" }}
          />

          {/* Stage 3+ extra crown highlight */}
          {stage >= 3 && (
            <circle cx="101" cy="34" r="10" fill="#82D1A7" opacity="0.38" />
          )}

          {/* Stage 4: Blooming terracotta lanterns & floating fireflies */}
          {stage === 4 && (
            <>
              <circle cx="88" cy="64" r="4.5" fill="var(--primary)" />
              <circle cx="132" cy="62" r="4.5" fill="var(--primary)" />
              <circle cx="110" cy="38" r="5" fill="var(--accent-amber)" />
              <circle cx="122" cy="52" r="3.5" fill="var(--accent-amber)" />
              <circle cx="98" cy="53" r="3.5" fill="#FFFBF4" opacity="0.85" />

              <m.circle
                cx="66"
                cy="42"
                r="3"
                fill="var(--accent-amber)"
                animate={{ y: [-4, 5, -4], opacity: [0.35, 1, 0.35] }}
                transition={{ duration: 2.9, repeat: Infinity, ease: "easeInOut" }}
              />
              <m.circle
                cx="158"
                cy="36"
                r="2.6"
                fill="var(--primary)"
                animate={{ y: [4, -5, 4], opacity: [0.4, 1, 0.4] }}
                transition={{ duration: 3.3, repeat: Infinity, ease: "easeInOut" }}
              />
            </>
          )}
        </m.g>
      )}
    </svg>
  );
}

const WEEKDAY_HEADERS = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"] as const;

export function HabitGrowthGarden({
  monthlyConsistencyPct,
  treeProgressPct,
  treeCompletedCount,
  treeTargetGoalCount,
  monthLabel,
  heatmapDays,
  waterPulseKey = 0,
  memoryForest = [],
}: HabitGrowthGardenProps) {
  const effectiveTreeProgress = treeProgressPct ?? monthlyConsistencyPct;
  const stage = getGardenStage(effectiveTreeProgress);
  const stageInfo = STAGE_LABELS[stage];
  const [riveFailed, setRiveFailed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [forestModalOpen, setForestModalOpen] = useState(false);
  const grownMonthsCount = useMemo(
    () => memoryForest.filter((month) => month.stage > 0).length,
    [memoryForest]
  );

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const handler = (event: MediaQueryListEvent) => {
      setPrefersReducedMotion(event.matches);
    };
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const useRiveGarden = !riveFailed && !prefersReducedMotion;

  const todayItem = useMemo(
    () => heatmapDays.find((d) => d.isToday) ?? null,
    [heatmapDays]
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(
    todayItem?.dateKey ?? null
  );

  const selectedDay = useMemo(
    () => heatmapDays.find((d) => d.dateKey === selectedKey) ?? todayItem,
    [heatmapDays, selectedKey, todayItem]
  );

  const leadingEmptySlots = heatmapDays[0]?.weekdayIndex ?? 0;

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Sprout className="h-5 w-5 text-success shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-sm font-bold text-ink truncate">
              Taman Cahaya • {stageInfo.title}
            </h2>
            <p className="text-[11px] text-ink-muted truncate">{monthLabel}</p>
          </div>
        </div>
        <span className="text-sm font-bold text-primary tabular-nums shrink-0">
          {effectiveTreeProgress}%
        </span>
      </div>

      {/* Tree Growth Stage (Rive lite WASM canvas with reduced-motion & error SVG fallback) */}
      <div className="rounded-2xl bg-surface-container-low/70 border border-edge/60 px-3 pt-2 pb-2.5 text-center space-y-1">
        {useRiveGarden ? (
          <GardenRiveCanvas
            progress={effectiveTreeProgress}
            waterPulseKey={waterPulseKey}
            ariaLabel={`Pohon cahaya tahap ${stageInfo.title} (${effectiveTreeProgress}%)`}
            onError={() => setRiveFailed(true)}
          />
        ) : (
          <LightTreeSvg stage={stage} pulseKey={waterPulseKey} />
        )}
        <p className="text-xs text-ink-secondary leading-snug">
          {stageInfo.hint}
        </p>
        {treeTargetGoalCount !== undefined && treeTargetGoalCount > 0 && (
          <p className="text-[11px] text-ink-muted tabular-nums">
            Target pohon penuh: 80% bulan ini ({treeCompletedCount ?? 0}/
            {treeTargetGoalCount} centang)
          </p>
        )}
      </div>

      {/* Mini Calendar Heatmap (Sen–Min WIB) */}
      <div className="space-y-2">
        <div className="grid grid-cols-7 gap-1 text-center">
          {WEEKDAY_HEADERS.map((lbl) => (
            <span key={lbl} className="text-[10px] font-medium text-ink-muted">
              {lbl}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {Array.from({ length: leadingEmptySlots }).map((_, idx) => (
            <div key={`pad-${idx}`} className="min-h-[36px]" aria-hidden="true" />
          ))}

          {heatmapDays.map((day, idx) => {
            const isSelected = selectedDay?.dateKey === day.dateKey;
            return (
              <m.button
                key={day.dateKey}
                type="button"
                disabled={day.isFuture}
                onClick={() => setSelectedKey(day.dateKey)}
                initial={{ opacity: 0, scale: 0.85 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{
                  duration: 0.18,
                  delay: Math.min(0.24, idx * 0.008),
                }}
                aria-label={`${day.label}: ${day.completedCount}/${day.totalCount} habit selesai`}
                className={`relative min-h-[36px] rounded-xl flex items-center justify-center text-[11px] font-semibold tabular-nums transition-transform active:scale-95 ${getHeatLevelClass(
                  day
                )} ${
                  day.isFuture ? "cursor-default text-ink-muted" : "cursor-pointer"
                } ${
                  day.isToday
                    ? "ring-2 ring-primary ring-offset-1 ring-offset-card"
                    : ""
                } ${
                  isSelected && !day.isToday
                    ? "ring-2 ring-ink/40 ring-offset-1 ring-offset-card"
                    : ""
                } ${
                  day.totalCount > 0 && day.completedCount / day.totalCount >= 0.67
                    ? "text-primary-foreground"
                    : "text-ink"
                }`}
              >
                {day.dayNumber}
                {day.isShielded && (
                  <Shield
                    className="h-2.5 w-2.5 text-accent-amber absolute top-0.5 right-0.5"
                    aria-hidden="true"
                  />
                )}
              </m.button>
            );
          })}
        </div>

        {/* Selected day 1-line summary */}
        {selectedDay && (
          <p className="text-xs text-ink-secondary tabular-nums px-1 pt-0.5 truncate">
            <span className="font-semibold text-ink">{selectedDay.label}</span>
            {" · "}
            {selectedDay.totalCount === 0
              ? "Belum ada habit aktif"
              : `${selectedDay.completedCount}/${selectedDay.totalCount} habit selesai`}
            {selectedDay.isShielded ? " · Perisai aktif" : ""}
          </p>
        )}
      </div>

      {/* Compact trigger for dynamic Memory Forest modal (starting Jan 2027) */}
      {memoryForest.length > 0 && (
        <div className="pt-2 border-t border-edge/60">
          <button
            type="button"
            onClick={() => setForestModalOpen(true)}
            className="w-full min-h-[44px] px-3.5 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-between gap-2 cursor-pointer transition-colors"
          >
            <span className="flex items-center gap-2 min-w-0 flex-1">
              <Trees className="h-4 w-4 text-success shrink-0" />
              <span className="truncate">Hutan Kenangan</span>
            </span>
            <span className="px-2 py-0.5 rounded-full bg-success/15 text-success text-[10px] font-bold tabular-nums whitespace-nowrap shrink-0">
              {memoryForest.length} Bulan · {grownMonthsCount} Pohon
            </span>
          </button>
        </div>
      )}

      <CenterModal
        isOpen={forestModalOpen}
        title="Hutan Kenangan"
        onClose={() => setForestModalOpen(false)}
        closeLabel="Tutup Hutan Kenangan"
        maxWidthClass="max-w-lg"
        headerIcon={<Trees className="h-5 w-5 text-success shrink-0" />}
      >
        <MemoryForestCard months={memoryForest} embedded />
      </CenterModal>
    </section>
  );
}
