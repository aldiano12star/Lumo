"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import {
  Bell,
  BookMarked,
  CheckSquare,
  CloudSun,
  Compass,
  Feather,
  FlaskConical,
  Gamepad2,
  Home,
  Monitor,
  Moon,
  Receipt,
  ScrollText,
  Search,
  Send,
  Settings,
  SkipForward,
  Sparkles,
  Sun,
  Trees,
  Volume2,
  VolumeX,
  Wallet,
  X,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { useTheme } from "@/components/theme/ThemeProvider";
import {
  COMMAND_GROUP_LABELS,
  COMMAND_PALETTE_ITEMS,
  type CommandGroupId,
  type CommandPaletteItem,
} from "@/lib/command-palette";
import { toast } from "@/components/ui/Toast";

function getItemIcon(id: string) {
  switch (id) {
    case "nav-home":
      return Home;
    case "nav-tasks":
      return CheckSquare;
    case "nav-habit":
      return Sparkles;
    case "nav-finance":
      return Wallet;
    case "nav-report":
      return ScrollText;
    case "nav-settings":
      return Settings;
    case "open-lumo-wrapped":
      return Sparkles;
    case "open-ocr-capture":
      return Receipt;
    case "open-kamar-lumo":
      return Gamepad2;
    case "open-kartu-3d":
      return Sparkles;
    case "nav-lab":
      return FlaskConical;
    case "lab-study":
      return BookMarked;
    case "lab-relaksasi":
      return Feather;
    case "lab-data":
      return Trees;
    case "lab-visual":
      return Compass;
    case "lab-bot":
      return Send;
    case "audio-mute":
      return VolumeX;
    case "audio-next-track":
      return SkipForward;
    case "bgm-idle-1":
    case "bgm-idle-2":
    case "bgm-focus-1":
      return Volume2;
    case "theme-light":
      return Sun;
    case "theme-dark":
      return Moon;
    case "theme-system":
      return Monitor;
    case "refresh-weather":
      return CloudSun;
    case "open-notif-settings":
      return Bell;
    default:
      return Search;
  }
}

const GROUPS: readonly CommandGroupId[] = ["nav", "lab", "audio", "theme"];

export default function CommandPalette() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const {
    state,
    availableBgmTracks,
    isCommandPaletteOpen,
    closeCommandPalette,
    toggleMuted,
    setBgmTrack,
    cycleBgmTrack,
    refreshWeather,
    playSfx,
  } = useLab();

  // Escape closes palette cleanly
  useEffect(() => {
    if (!isCommandPaletteOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeCommandPalette();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isCommandPaletteOpen, closeCommandPalette]);

  if (!state.flags.commandPalette || !isCommandPaletteOpen) return null;

  function runItem(item: CommandPaletteItem) {
    playSfx("tap");
    closeCommandPalette();

    if (item.href) {
      router.push(item.href);
      return;
    }

    switch (item.id) {
      case "audio-mute":
        toggleMuted();
        break;
      case "audio-next-track": {
        const next = cycleBgmTrack();
        if (next) toast.info(`Memutar musik: ${next.label}`);
        else toast.info("Belum ada file musik di public/audio/.");
        break;
      }
      case "bgm-idle-1":
      case "bgm-idle-2":
      case "bgm-focus-1": {
        const targetId =
          item.id === "bgm-idle-1"
            ? "idle-1"
            : item.id === "bgm-idle-2"
            ? "idle-2"
            : "focus-1";
        const slot = availableBgmTracks.find((t) => t.id === targetId);
        if (!slot?.available) {
          toast.info(
            `Slot ${slot?.label ?? targetId} belum diisi di public/audio/.`
          );
        } else {
          setBgmTrack(targetId, true);
          toast.info(`Memutar musik: ${slot.label}`);
        }
        break;
      }
      case "theme-light":
        setTheme("light");
        break;
      case "theme-dark":
        setTheme("dark");
        break;
      case "theme-system":
        setTheme("system");
        break;
      case "open-ocr-capture":
        window.dispatchEvent(
          new CustomEvent("lumo:open-quick-capture", { detail: { mode: "ocr" } })
        );
        break;
      case "refresh-weather":
        if (!state.weatherLocation) {
          toast.info("Aktifkan izin lokasi dulu di kartu Lumo atau Pengaturan.");
        } else {
          void refreshWeather(true);
          toast.success("Menyegarkan data cuaca...");
        }
        break;
      default:
        break;
    }
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette Lumo"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeCommandPalette();
      }}
      className="fixed inset-0 z-[70] bg-ink/45 backdrop-blur-[2px] flex items-start justify-center px-3 pt-12 sm:pt-20 pb-4"
    >
      <Command
        label="Cari perintah Lumo"
        className="w-full max-w-md max-h-[75dvh] flex flex-col rounded-3xl border border-edge bg-card shadow-2xl overflow-hidden"
      >
        <div className="flex items-center gap-2 px-4 border-b border-edge/70 shrink-0">
          <Search className="h-4.5 w-4.5 text-primary shrink-0" />
          <Command.Input
            autoFocus
            placeholder="Cari halaman, audio, tema, atau modul..."
            aria-label="Ketik perintah atau halaman"
            className="flex-1 min-w-0 min-h-[50px] bg-transparent text-sm text-ink placeholder:text-ink-muted focus:outline-none"
          />
          <button
            type="button"
            onClick={closeCommandPalette}
            aria-label="Tutup Command Palette"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer shrink-0"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        </div>

        <Command.List className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 space-y-2">
          <Command.Empty className="py-8 text-center text-xs text-ink-muted">
            Tidak ada perintah yang cocok. Coba kata lain seperti &ldquo;hujan&rdquo; atau &ldquo;kartu&rdquo;.
          </Command.Empty>

          {GROUPS.map((groupId) => {
            const items = COMMAND_PALETTE_ITEMS.filter(
              (item) => item.group === groupId
            );
            return (
              <Command.Group
                key={groupId}
                heading={COMMAND_GROUP_LABELS[groupId]}
                className="[&_[cmdk-group-heading]]:px-2.5 [&_[cmdk-group-heading]]:py-1.5 [&_[cmdk-group-heading]]:text-[10px] [&_[cmdk-group-heading]]:font-bold [&_[cmdk-group-heading]]:uppercase [&_[cmdk-group-heading]]:tracking-wider [&_[cmdk-group-heading]]:text-ink-muted"
              >
                {items.map((item) => {
                  const Icon = getItemIcon(item.id);
                  return (
                    <Command.Item
                      key={item.id}
                      value={`${item.label} ${item.keywords.join(" ")}`}
                      onSelect={() => runItem(item)}
                      className="min-h-[44px] px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-sm text-ink cursor-pointer select-none transition-colors data-[selected=true]:bg-primary/12 data-[selected=true]:text-primary"
                    >
                      <span className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Icon className="h-4 w-4 shrink-0 opacity-80" />
                        <span className="font-medium truncate">
                          {item.label}
                        </span>
                      </span>
                      {item.hint && (
                        <span className="text-[10px] font-medium text-ink-muted whitespace-nowrap shrink-0">
                          {item.hint}
                        </span>
                      )}
                    </Command.Item>
                  );
                })}
              </Command.Group>
            );
          })}
        </Command.List>

        <div className="shrink-0 px-4 py-2.5 border-t border-edge/60 bg-surface-container-low/70 flex items-center justify-between text-[10px] text-ink-muted">
          <span>↑↓ pilih · ↵ jalankan · Esc tutup</span>
          <span className="hidden sm:inline font-semibold">Ctrl+K / ⌘K</span>
        </div>
      </Command>
    </div>,
    document.body
  );
}
