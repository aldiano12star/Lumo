"use client";

import { useMemo, useState } from "react";
import { Trees } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { ForestTreeCanvas } from "@/components/lab/ForestTreeCanvas";
import { CenterModal } from "@/components/ui/CenterModal";
import {
  getTreeSpeciesMeta,
  TREE_SPECIES_LIST,
  type MemoryForestMonth,
  type TreeSpecies,
} from "@/lib/lab-memories";

export interface MemoryForestCardProps {
  months: MemoryForestMonth[];
  embedded?: boolean;
}

export function MemoryForestCard({
  months,
  embedded = false,
}: MemoryForestCardProps) {
  const { state, setMonthlySeed, playSfx } = useLab();
  const [selectedMonth, setSelectedMonth] = useState<MemoryForestMonth | null>(
    null
  );
  const [yearFilter, setYearFilter] = useState<string>("ALL");

  const availableYears = useMemo(() => {
    const years = Array.from(new Set(months.map((m) => m.monthKey.slice(0, 4))));
    return years.sort((a, b) => b.localeCompare(a));
  }, [months]);

  const visibleMonths = useMemo(
    () =>
      yearFilter === "ALL"
        ? months
        : months.filter((m) => m.monthKey.startsWith(`${yearFilter}-`)),
    [months, yearFilter]
  );

  const grownCount = months.filter((m) => m.stage > 0).length;

  const getSpeciesForMonth = (m: MemoryForestMonth): TreeSpecies => {
    return state.monthlySeeds[m.monthKey] ?? m.defaultSpecies;
  };

  return (
    <div
      className={
        embedded
          ? "space-y-4"
          : "rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4"
      }
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Trees className="h-5 w-5 text-success shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Hutan Kenangan
            </h2>
            <p className="text-xs text-ink-muted tabular-nums truncate">
              {months.length} Bulan · {grownCount} Pohon • Ketuk untuk ganti bibit
            </p>
          </div>
        </div>
      </div>

      {/* Year Filter Pills (shown automatically when spanning > 1 calendar year) */}
      {availableYears.length > 1 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            aria-pressed={yearFilter === "ALL"}
            onClick={() => setYearFilter("ALL")}
            className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              yearFilter === "ALL"
                ? "border-primary bg-primary text-primary-foreground"
                : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
            }`}
          >
            Semua
          </button>
          {availableYears.map((yr) => (
            <button
              key={yr}
              type="button"
              aria-pressed={yearFilter === yr}
              onClick={() => setYearFilter(yr)}
              className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                yearFilter === yr
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {yr}
            </button>
          ))}
        </div>
      )}

      {/* Responsive 2-col (375px) / 3-4 col (desktop) forest gallery */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
        {visibleMonths.map((m) => {
          const species = getSpeciesForMonth(m);
          const speciesMeta = getTreeSpeciesMeta(species);
          return (
            <button
              key={m.monthKey}
              type="button"
              data-sfx="custom"
              onClick={() => {
                setSelectedMonth(m);
                playSfx("tap");
              }}
              className="rounded-2xl border border-edge bg-surface-container-low/80 hover:bg-surface-container p-2.5 flex flex-col items-center gap-1.5 text-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <div className="w-full flex items-center justify-between gap-1">
                <span className="text-[11px] font-bold text-ink truncate">
                  {m.monthLabel}
                </span>
                <span
                  className={`text-[9px] font-semibold px-1.5 py-0.5 rounded-full whitespace-nowrap shrink-0 ${
                    m.stage >= 4
                      ? "bg-success/15 text-success"
                      : m.stage >= 1
                      ? "bg-primary/10 text-primary"
                      : "bg-surface-container text-ink-muted"
                  }`}
                >
                  {m.stage}/5
                </span>
              </div>

              <ForestTreeCanvas
                species={species}
                stage={m.stage}
                size={84}
                ariaLabel={`${speciesMeta.name} ${m.monthFullLabel}, tahap ${m.stageLabel}`}
              />

              <div className="w-full space-y-0.5">
                <p className="text-[10px] font-semibold text-ink-secondary truncate">
                  {m.stageLabel}
                </p>
                <p className="text-[10px] text-ink-muted tabular-nums truncate">
                  {m.activeDays} hari aktif
                </p>
              </div>
            </button>
          );
        })}
      </div>

      {/* Month Detail + Seed Selector Modal */}
      <CenterModal
        isOpen={Boolean(selectedMonth)}
        title={selectedMonth?.monthFullLabel ?? "Detail Bulan"}
        onClose={() => setSelectedMonth(null)}
        maxWidthClass="max-w-sm"
      >
        {selectedMonth && (() => {
          const activeSpecies = getSpeciesForMonth(selectedMonth);
          const meta = getTreeSpeciesMeta(activeSpecies);

          return (
            <div className="space-y-4">
              <div className="rounded-2xl border border-edge bg-surface-container-low/80 py-4 px-3 flex flex-col items-center gap-2">
                <ForestTreeCanvas
                  species={activeSpecies}
                  stage={selectedMonth.stage}
                  size={180}
                  ariaLabel={`${meta.name} ${selectedMonth.monthFullLabel}`}
                />
                <div className="text-center space-y-0.5">
                  <p className="text-sm font-bold text-ink">
                    {meta.name} · {selectedMonth.stageLabel}
                  </p>
                  <p className="text-xs text-ink-muted leading-snug">
                    {meta.description}
                  </p>
                </div>
              </div>

              {/* 4 Species Pill Selector */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-ink-secondary">
                  Pilih Bibit Bulan Ini
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  {TREE_SPECIES_LIST.map((sp) => {
                    const selected = activeSpecies === sp.id;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        data-sfx="custom"
                        aria-pressed={selected}
                        onClick={() => {
                          setMonthlySeed(selectedMonth.monthKey, sp.id);
                          playSfx("waterDrop");
                        }}
                        className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                          selected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: sp.accentHex }}
                          aria-hidden="true"
                        />
                        <span>{sp.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Month Metrics */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
                  <p className="text-[11px] text-ink-muted">Hari Aktif</p>
                  <p className="text-base font-bold text-ink tabular-nums">
                    {selectedMonth.activeDays} hari
                  </p>
                </div>
                <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
                  <p className="text-[11px] text-ink-muted">Habit Selesai</p>
                  <p className="text-base font-bold text-ink tabular-nums">
                    {selectedMonth.totalCompletions} kali
                  </p>
                </div>
                <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
                  <p className="text-[11px] text-ink-muted">Tugas Tuntas</p>
                  <p className="text-base font-bold text-ink tabular-nums">
                    {selectedMonth.tasksDone} tugas
                  </p>
                </div>
                <div className="rounded-2xl border border-edge bg-surface-container-low px-3 py-2.5">
                  <p className="text-[11px] text-ink-muted">Skor Tumbuh</p>
                  <p className="text-base font-bold text-primary tabular-nums">
                    {selectedMonth.growthScore}%
                  </p>
                </div>
              </div>
            </div>
          );
        })()}
      </CenterModal>
    </div>
  );
}
