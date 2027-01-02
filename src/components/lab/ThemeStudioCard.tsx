"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Palette, RotateCcw } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import {
  DEFAULT_THEME_STUDIO_CONFIG,
  isValidHexColor,
  THEME_STUDIO_PRESETS,
  type FontScaleId,
  type RadiusScaleId,
} from "@/lib/lab-theme-studio";

export interface ThemeStudioCardProps {
  embedded?: boolean;
}

export function ThemeStudioCard({ embedded = false }: ThemeStudioCardProps = {}) {
  const { state, updateThemeStudio, resetThemeStudio, playSfx } = useLab();
  const cfg = state.themeStudio;
  const [hexDraft, setHexDraft] = useState(cfg.customAccentHex);
  const [expanded, setExpanded] = useState(!embedded);

  const activePreset = THEME_STUDIO_PRESETS.find((p) => p.id === cfg.presetId);
  const activeSwatchHex =
    cfg.presetId === "custom" && isValidHexColor(cfg.customAccentHex)
      ? cfg.customAccentHex
      : activePreset?.lightHex ?? "#D86A4C";
  const activeLabel =
    cfg.presetId === "custom"
      ? `Kustom (${activeSwatchHex})`
      : activePreset?.label ?? "Terakota";

  if (embedded && !expanded) {
    return (
      <div className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-2.5 flex items-center justify-between gap-2.5">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Palette className="h-4 w-4 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold text-ink truncate">
              Kustomisasi Tema (Live Studio)
            </p>
            <p className="text-[11px] text-ink-muted truncate flex items-center gap-1.5">
              <span
                className="h-2.5 w-2.5 rounded-full inline-block border border-black/15 shrink-0"
                style={{ backgroundColor: activeSwatchHex }}
                aria-hidden="true"
              />
              <span className="truncate">{activeLabel}</span>
            </p>
          </div>
        </div>
        <button
          type="button"
          aria-expanded={false}
          onClick={() => {
            setExpanded(true);
            playSfx("tap");
          }}
          className="min-h-[44px] px-3 rounded-xl border border-edge bg-card hover:bg-surface-container text-xs font-semibold text-primary flex items-center gap-1 cursor-pointer shrink-0 whitespace-nowrap"
        >
          <span>Atur</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0" />
        </button>
      </div>
    );
  }

  return (
    <div
      className={
        embedded
          ? "rounded-2xl border border-edge bg-surface-container-low p-3.5 space-y-4"
          : "rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4"
      }
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Palette className="h-4.5 w-4.5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h3 className="text-xs font-bold text-ink truncate">
              Kustomisasi Tema (Live Studio)
            </h3>
            <p className="text-[11px] text-ink-muted truncate">
              Aksen warna WCAG otomatis, sudut &amp; tekstur
            </p>
          </div>
        </div>
        {embedded && (
          <button
            type="button"
            aria-expanded={true}
            onClick={() => {
              setExpanded(false);
              playSfx("tap");
            }}
            className="min-h-[44px] px-3 rounded-xl border border-edge bg-card text-xs font-semibold text-ink-secondary flex items-center gap-1 cursor-pointer shrink-0"
          >
            <span>Tutup</span>
            <ChevronUp className="h-3.5 w-3.5 shrink-0" />
          </button>
        )}
      </div>

      {/* Live Preview Mini Card */}
      <div className="rounded-2xl border border-edge bg-surface-container-low p-3.5 flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <p className="text-xs font-bold text-ink truncate">
            Pratinjau Langsung
          </p>
          <p className="text-[11px] text-ink-muted truncate">
            Teks &amp; tombol langsung mengikuti pilihanmu.
          </p>
        </div>
        <span className="min-h-[40px] px-3.5 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center shrink-0">
          Tombol
        </span>
      </div>

      {/* 6 Preset Swatches */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-ink-secondary">Preset Aksen</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {THEME_STUDIO_PRESETS.map((p) => {
            const active = cfg.presetId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  updateThemeStudio({ presetId: p.id });
                  setHexDraft(p.lightHex);
                  playSfx("tap");
                }}
                className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
                }`}
              >
                <span
                  className="h-3.5 w-3.5 rounded-full shrink-0 border border-black/10"
                  style={{ backgroundColor: p.lightHex }}
                  aria-hidden="true"
                />
                <span className="truncate">{p.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Custom Color Picker + Validated Hex */}
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label="Pilih warna aksen kustom"
          value={isValidHexColor(cfg.customAccentHex) ? cfg.customAccentHex : "#D86A4C"}
          onChange={(e) => {
            const val = e.target.value.toUpperCase();
            setHexDraft(val);
            updateThemeStudio({ presetId: "custom", customAccentHex: val });
          }}
          className="h-[44px] w-[52px] rounded-xl border border-edge bg-surface-container-low p-1 cursor-pointer shrink-0"
        />
        <input
          type="text"
          maxLength={7}
          value={hexDraft}
          onChange={(e) => {
            const val = e.target.value;
            setHexDraft(val);
            if (isValidHexColor(val)) {
              updateThemeStudio({
                presetId: "custom",
                customAccentHex: val.toUpperCase(),
              });
            }
          }}
          aria-label="Kode warna hex kustom"
          placeholder="#D86A4C"
          className="flex-1 min-w-0 min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-xs font-semibold text-ink uppercase"
        />
      </div>

      {/* Radius & Font Scale */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-secondary">Sudut Kartu</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "sharp", label: "Tegas" },
                { id: "balanced", label: "Seimbang" },
                { id: "soft", label: "Lengkung" },
              ] as Array<{ id: RadiusScaleId; label: string }>
            ).map((r) => (
              <button
                key={r.id}
                type="button"
                aria-pressed={cfg.radiusScale === r.id}
                onClick={() => {
                  updateThemeStudio({ radiusScale: r.id });
                  playSfx("tap");
                }}
                className={`min-h-[44px] px-1.5 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                  cfg.radiusScale === r.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-edge bg-surface-container-low text-ink-secondary"
                }`}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-ink-secondary">Ukuran Teks</p>
          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                { id: "compact", label: "95%" },
                { id: "normal", label: "100%" },
                { id: "comfortable", label: "106%" },
              ] as Array<{ id: FontScaleId; label: string }>
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={cfg.fontScale === f.id}
                onClick={() => {
                  updateThemeStudio({ fontScale: f.id });
                  playSfx("tap");
                }}
                className={`min-h-[44px] px-1.5 rounded-xl border text-[11px] font-semibold tabular-nums cursor-pointer ${
                  cfg.fontScale === f.id
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-edge bg-surface-container-low text-ink-secondary"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Grain & Glass Toggles */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          aria-pressed={cfg.grainEnabled}
          onClick={() => {
            updateThemeStudio({ grainEnabled: !cfg.grainEnabled });
            playSfx("toggle");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
            cfg.grainEnabled
              ? "border-primary bg-primary/10 text-primary"
              : "border-edge bg-surface-container-low text-ink-secondary"
          }`}
        >
          Tekstur Kertas: {cfg.grainEnabled ? "Aktif" : "Mati"}
        </button>

        <button
          type="button"
          aria-pressed={cfg.glassEnabled}
          onClick={() => {
            updateThemeStudio({ glassEnabled: !cfg.glassEnabled });
            playSfx("toggle");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer ${
            cfg.glassEnabled
              ? "border-primary bg-primary/10 text-primary"
              : "border-edge bg-surface-container-low text-ink-secondary"
          }`}
        >
          Efek Kaca: {cfg.glassEnabled ? "Aktif" : "Mati"}
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          resetThemeStudio();
          setHexDraft(DEFAULT_THEME_STUDIO_CONFIG.customAccentHex);
          playSfx("toggle");
        }}
        className="w-full min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink-secondary hover:text-ink flex items-center justify-center gap-1.5 cursor-pointer"
      >
        <RotateCcw className="h-3.5 w-3.5 shrink-0" />
        <span>Reset ke Bawaan Lumo</span>
      </button>
    </div>
  );
}
