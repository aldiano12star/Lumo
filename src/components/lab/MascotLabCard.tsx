"use client";

import { useEffect, useRef, useState } from "react";
import { Hand, Smile, Trash2, Upload } from "lucide-react";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import { useLab } from "@/components/lab/LabProvider";
import {
  MASCOT_ACCESSORIES,
  MASCOT_MOODS,
  RIVE_MASCOT_CONTRACT,
  type MascotAccessory,
  type MascotMood,
} from "@/lib/lumo-mascot";
import { toast } from "@/components/ui/Toast";

const MOOD_LABELS: Record<MascotMood, string> = {
  happy: "Senang",
  calm: "Tenang",
  excited: "Semangat",
  sleepy: "Ngantuk",
  proud: "Bangga",
  focus: "Fokus",
};

const ACCESSORY_LABELS: Record<MascotAccessory | "auto", string> = {
  auto: "Auto",
  none: "Tanpa",
  glasses: "Kacamata",
  umbrella: "Payung",
  crown: "Mahkota",
  sleepCap: "Topi Tidur",
};

export function MascotLabCard() {
  const { playSfx, hasBundledMascotRiv } = useLab();
  const [mood, setMood] = useState<MascotMood>("happy");
  const [accessory, setAccessory] = useState<MascotAccessory | "auto">("auto");
  const [pokeKey, setPokeKey] = useState(0);
  const [customRivUrl, setCustomRivUrl] = useState<string | null>(null);
  const [customRivName, setCustomRivName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Clean up object URL whenever replaced or unmounted (prevents memory leaks)
  useEffect(() => {
    return () => {
      if (customRivUrl) {
        URL.revokeObjectURL(customRivUrl);
      }
    };
  }, [customRivUrl]);

  function handlePoke() {
    setPokeKey((k) => k + 1);
    playSfx("lumoPoke");
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".riv")) {
      toast.error("Pilih berkas berformat .riv hasil ekspor Rive Editor.");
      e.target.value = "";
      return;
    }

    const nextUrl = URL.createObjectURL(file);
    setCustomRivUrl(nextUrl);
    setCustomRivName(file.name);
    toast.success(`Pratinjau ${file.name} dimuat lokal (tanpa upload).`);
  }

  function handleClearRiv() {
    setCustomRivUrl(null);
    setCustomRivName(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Smile className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Studio Maskot Lumo
            </h2>
            <p className="text-xs text-ink-muted truncate">
              {customRivUrl
                ? `Pratinjau Rive: ${customRivName}`
                : hasBundledMascotRiv
                ? "Mesin aktif: Rive (lumo-mascot.riv)"
                : "Mesin aktif: Canvas 2D HiDPI + Eye Tracking"}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 2A
        </span>
      </div>

      {/* Preview Stage */}
      <div className="rounded-2xl border border-edge bg-surface-container-low/80 py-5 px-4 flex flex-col items-center justify-center gap-3">
        <button
          type="button"
          onClick={handlePoke}
          aria-label="Coel Lumo di studio"
          className="rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <LumoAvatar
            moodOverride={mood}
            accessoryOverride={accessory}
            customRivUrl={customRivUrl}
            size={128}
            tapAnimationKey={pokeKey}
          />
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePoke}
            className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Hand className="h-4 w-4 shrink-0" />
            <span>Coel Lumo</span>
          </button>
        </div>

        <p className="text-[11px] text-ink-muted text-center">
          Gerakkan kursor atau sentuh layar untuk menguji pupil mata Lumo.
        </p>
      </div>

      {/* 6 Mood Buttons */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-ink-secondary">Mood (0–5)</p>
        <div className="grid grid-cols-3 gap-1.5">
          {MASCOT_MOODS.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMood(m);
                playSfx("tap");
              }}
              className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                mood === m
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {MOOD_LABELS[m]}
            </button>
          ))}
        </div>
      </div>

      {/* Accessory Override Buttons */}
      <div className="space-y-1.5">
        <p className="text-xs font-semibold text-ink-secondary">Aksesori</p>
        <div className="grid grid-cols-3 gap-1.5">
          {(["auto", ...MASCOT_ACCESSORIES] as const).map((acc) => (
            <button
              key={acc}
              type="button"
              onClick={() => {
                setAccessory(acc);
                playSfx("toggle");
              }}
              className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                accessory === acc
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {ACCESSORY_LABELS[acc]}
            </button>
          ))}
        </div>
      </div>

      {/* Client-only .riv tester */}
      <div className="rounded-2xl border border-edge bg-surface-container-low px-3.5 py-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <p className="text-xs font-bold text-ink">
              Penguji File .riv Lokal
            </p>
            <p className="text-[11px] text-ink-muted leading-snug">
              Uji <code className="text-ink">lumo-mascot.riv</code> langsung di
              browser (tidak di-upload).
            </p>
          </div>
          {customRivUrl && (
            <button
              type="button"
              onClick={handleClearRiv}
              aria-label="Hapus pratinjau file riv"
              className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".riv"
          onChange={handleFileChange}
          className="sr-only"
          id="lumo-riv-file-input"
        />
        <label
          htmlFor="lumo-riv-file-input"
          className="w-full min-h-[44px] px-4 rounded-xl border border-dashed border-edge bg-card hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Upload className="h-4 w-4 text-primary shrink-0" />
          <span>{customRivName ? `Ganti: ${customRivName}` : "Pilih File .riv Lokal"}</span>
        </label>

        <div className="text-[11px] text-ink-secondary space-y-1 pt-1 border-t border-edge/60">
          <p className="font-semibold text-ink">
            Kontrak: <code>{RIVE_MASCOT_CONTRACT.stateMachineName}</code>
          </p>
          <div className="flex flex-wrap gap-1">
            {Object.values(RIVE_MASCOT_CONTRACT.inputs).map((name) => (
              <code
                key={name}
                className="px-1.5 py-0.5 rounded bg-card border border-edge/80 text-[10px] text-ink"
              >
                {name}
              </code>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
