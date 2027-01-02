"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Award,
  CheckCircle2,
  Compass,
  Flame,
  HeartHandshake,
  HelpCircle,
  Lock,
  Moon,
  MoonStar,
  RotateCw,
  Smartphone,
  Sparkles,
  Sprout,
  Store,
  Wallet,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { CenterModal } from "@/components/ui/CenterModal";
import { toast } from "@/components/ui/Toast";
import {
  computeCardTilt,
  evaluateAchievementCards,
  loadSecretFlags,
  type AchievementCard,
  type AchievementEmblem,
  type AchievementRarity,
  type AchievementStatsInput,
  type CardTiltState,
  type SecretUnlockFlags,
} from "@/lib/lab-visuals";

const EMBLEM_ICON: Record<AchievementEmblem, typeof Sparkles> = {
  Sprout,
  MoonStar,
  Flame,
  Compass,
  CheckCircle2,
  Wallet,
  Sparkles,
  Store,
  Award,
  HelpCircle,
  Moon,
  HeartHandshake,
};

interface RarityTheme {
  borderClass: string;
  badgeClass: string;
  artBgClass: string;
  foilGradient: string;
  glowShadow: string;
}

const RARITY_THEME: Record<AchievementRarity, RarityTheme> = {
  Biasa: {
    borderClass: "border-[#C9B7A2] dark:border-[#63594D]",
    badgeClass: "bg-[#EAE0D2] text-[#4A3B2F] dark:bg-[#3A352E] dark:text-[#EFEAE1]",
    artBgClass:
      "bg-gradient-to-br from-[#F4E3D6] via-[#FFFBF4] to-[#EFE1C6] dark:from-[#332B24] dark:via-[#262B24] dark:to-[#322C21]",
    foilGradient:
      "linear-gradient(125deg, rgba(255,255,255,0) 20%, rgba(255,246,225,0.45) 48%, rgba(216,106,76,0.2) 60%, rgba(255,255,255,0) 80%)",
    glowShadow: "0 14px 32px -12px rgba(133, 120, 110, 0.35)",
  },
  Langka: {
    borderClass: "border-[#7AA0BE] dark:border-[#5D82A0]",
    badgeClass: "bg-[#DCE8F2] text-[#28465E] dark:bg-[#233747] dark:text-[#CBE2F5]",
    artBgClass:
      "bg-gradient-to-br from-[#DCEAF4] via-[#F7FBFE] to-[#DCECE4] dark:from-[#21303C] dark:via-[#252D2C] dark:to-[#20332B]",
    foilGradient:
      "linear-gradient(120deg, rgba(130,200,255,0) 15%, rgba(145,220,255,0.46) 42%, rgba(255,210,160,0.34) 58%, rgba(150,235,205,0) 85%)",
    glowShadow: "0 16px 36px -12px rgba(92, 128, 158, 0.45)",
  },
  Epik: {
    borderClass: "border-[#D86A4C] dark:border-[#E58267]",
    badgeClass: "bg-[#FBE2D8] text-[#8E3620] dark:bg-[#4B271F] dark:text-[#FFD2C4]",
    artBgClass:
      "bg-gradient-to-br from-[#F7D7C8] via-[#FFF9EE] to-[#F5E0BC] dark:from-[#3D251F] dark:via-[#2B2622] dark:to-[#3A2E1B]",
    foilGradient:
      "linear-gradient(115deg, rgba(255,150,110,0) 12%, rgba(255,175,115,0.48) 38%, rgba(255,235,145,0.45) 52%, rgba(216,106,76,0.38) 68%, rgba(255,150,110,0) 88%)",
    glowShadow: "0 18px 38px -12px rgba(216, 106, 76, 0.5)",
  },
  Legendaris: {
    borderClass: "border-[#D98A2B] dark:border-[#F0A848]",
    badgeClass: "bg-[#FCEEC9] text-[#7D4B0C] dark:bg-[#4A3513] dark:text-[#FFE099]",
    artBgClass:
      "bg-gradient-to-br from-[#FBE7B9] via-[#FFFBF0] to-[#F6D6C4] dark:from-[#403218] dark:via-[#2D2920] dark:to-[#3E271E]",
    foilGradient:
      "linear-gradient(110deg, rgba(255,120,120,0) 8%, rgba(255,195,95,0.48) 28%, rgba(120,235,195,0.42) 46%, rgba(130,195,255,0.42) 62%, rgba(255,160,210,0.36) 78%, rgba(255,120,120,0) 94%)",
    glowShadow: "0 20px 44px -10px rgba(217, 138, 43, 0.55)",
  },
  Rahasia: {
    borderClass: "border-[#9B72CF] dark:border-[#B693E3]",
    badgeClass: "bg-[#EFE7FA] text-[#4E2F7A] dark:bg-[#322347] dark:text-[#E5D4FB]",
    artBgClass:
      "bg-gradient-to-br from-[#EFE7FA] via-[#FFFBF4] to-[#E6F1FA] dark:from-[#2C233A] dark:via-[#23262E] dark:to-[#22313F]",
    foilGradient:
      "linear-gradient(115deg, rgba(165,120,255,0) 8%, rgba(185,140,255,0.45) 30%, rgba(125,220,220,0.4) 50%, rgba(255,195,140,0.4) 70%, rgba(165,120,255,0) 94%)",
    glowShadow: "0 20px 44px -10px rgba(155, 114, 207, 0.45)",
  },
};

const NEUTRAL_TILT: CardTiltState = {
  rotateX: 0,
  rotateY: 0,
  glareX: 50,
  glareY: 50,
  foilAngle: 120,
};

interface DeviceOrientationEventWithPermission extends DeviceOrientationEvent {
  requestPermission?: () => Promise<"granted" | "denied">;
}

export interface HoloAchievementGalleryProps {
  stats: AchievementStatsInput;
}

type StatusFilter = "ALL" | "UNLOCKED" | "LOCKED";

export function HoloAchievementGallery({ stats }: HoloAchievementGalleryProps) {
  const { state, playSfx } = useLab();
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("ALL");
  const [secretFlags, setSecretFlags] = useState<SecretUnlockFlags>({
    alpha: false,
    beta: false,
  });
  const [selectedCard, setSelectedCard] = useState<AchievementCard | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [tilt, setTilt] = useState<CardTiltState>(NEUTRAL_TILT);
  const [gyroActive, setGyroActive] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    setSecretFlags(loadSecretFlags());
    if (typeof window === "undefined" || !window.matchMedia) return;
    setPrefersReduced(
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }, []);

  const cards = useMemo(
    () =>
      evaluateAchievementCards({
        ...stats,
        ownedRoomItemsCount: state.rpg.ownedItems.length,
        secretFlags,
      }),
    [stats, state.rpg.ownedItems.length, secretFlags]
  );

  const unlockedCount = useMemo(
    () => cards.filter((c) => c.unlocked).length,
    [cards]
  );

  const filteredCards = useMemo(() => {
    if (statusFilter === "UNLOCKED") return cards.filter((c) => c.unlocked);
    if (statusFilter === "LOCKED") return cards.filter((c) => !c.unlocked);
    return cards;
  }, [cards, statusFilter]);

  useEffect(() => {
    if (!gyroActive || !selectedCard || prefersReduced) return;

    const handleOrientation = (e: DeviceOrientationEvent) => {
      setTilt(
        computeCardTilt({
          beta: e.beta,
          gamma: e.gamma,
          maxDeg: 14,
        })
      );
    };

    window.addEventListener("deviceorientation", handleOrientation);
    return () => {
      window.removeEventListener("deviceorientation", handleOrientation);
    };
  }, [gyroActive, selectedCard, prefersReduced]);

  const closeModal = useCallback(() => {
    setSelectedCard(null);
    setIsFlipped(false);
    setGyroActive(false);
    setTilt(NEUTRAL_TILT);
  }, []);

  const handleOpenCard = (card: AchievementCard) => {
    setSelectedCard(card);
    setIsFlipped(false);
    setTilt(NEUTRAL_TILT);
    setGyroActive(false);
    playSfx(card.unlocked ? "complete" : "tap");
  };

  const handlePointerTilt = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReduced || gyroActive) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt(computeCardTilt({ px, py, maxDeg: 14 }));
  };

  const handleToggleGyro = async () => {
    if (gyroActive) {
      setGyroActive(false);
      setTilt(NEUTRAL_TILT);
      return;
    }

    if (
      typeof window === "undefined" ||
      !("DeviceOrientationEvent" in window)
    ) {
      toast.info(
        "Sensor kemiringan tidak tersedia di perangkat ini. Geser mouse/jari pada kartu saja!"
      );
      return;
    }

    const DOE =
      window.DeviceOrientationEvent as unknown as DeviceOrientationEventWithPermission & {
        requestPermission?: () => Promise<"granted" | "denied">;
      };

    if (typeof DOE.requestPermission === "function") {
      try {
        const res = await DOE.requestPermission();
        if (res !== "granted") {
          toast.info("Izin sensor kemiringan ditolak. Gunakan sentuhan jari.");
          return;
        }
      } catch {
        toast.info("Izin sensor gagal dibuka di browser ini.");
        return;
      }
    }

    setGyroActive(true);
    playSfx("toggle");
    toast.success("Sensor miring aktif! Gerakkan HP perlahan.");
  };

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Sparkles className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Kartu Pencapaian 3D
            </h2>
            <p className="text-xs text-ink-muted tabular-nums truncate">
              {unlockedCount}/{cards.length} Terbuka • Ketuk untuk inspeksi foil
            </p>
          </div>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="grid grid-cols-3 gap-1.5">
        {(
          [
            { id: "ALL", label: `Semua (${cards.length})` },
            { id: "UNLOCKED", label: `Terbuka (${unlockedCount})` },
            {
              id: "LOCKED",
              label: `Terkunci (${cards.length - unlockedCount})`,
            },
          ] as Array<{ id: StatusFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={statusFilter === tab.id}
            onClick={() => {
              setStatusFilter(tab.id);
              playSfx("tap");
            }}
            className={`min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold tabular-nums whitespace-nowrap cursor-pointer transition-colors ${
              statusFilter === tab.id
                ? "border-primary bg-primary text-primary-foreground"
                : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredCards.length === 0 ? (
        <p className="text-xs text-ink-muted text-center py-6">
          Belum ada kartu pada filter ini. Terus jelajahi Lumo ya!
        </p>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
          {filteredCards.map((card) => {
            const Icon = EMBLEM_ICON[card.emblem];
            const theme = RARITY_THEME[card.rarity];
            const isMaskedSecret = Boolean(card.isSecret && !card.unlocked);
            const pct =
              card.progressTarget > 0
                ? Math.min(
                    100,
                    Math.round((card.progressCurrent / card.progressTarget) * 100)
                  )
                : 0;

            return (
              <button
                key={card.id}
                type="button"
                onClick={() => handleOpenCard(card)}
                className={`group relative rounded-2xl border-2 p-2.5 text-left transition-transform duration-200 cursor-pointer flex flex-col justify-between gap-2 min-h-[158px] overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary ${
                  card.unlocked
                    ? `${theme.borderClass} ${theme.artBgClass} hover:-translate-y-0.5 active:scale-[0.98]`
                    : isMaskedSecret
                    ? "border-[#9B72CF]/40 dark:border-[#B693E3]/35 bg-gradient-to-br from-[#F3ECF9]/80 via-card to-[#ECF1F8]/70 dark:from-[#292234]/80 dark:via-[#262B24] dark:to-[#222B35]/70"
                    : "border-edge bg-surface-container-low/80 opacity-85 hover:opacity-100"
                }`}
              >
                {(card.unlocked || isMaskedSecret) && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 transition-opacity mix-blend-color-dodge ${
                      isMaskedSecret
                        ? "opacity-25 group-hover:opacity-45"
                        : "opacity-45 group-hover:opacity-75"
                    }`}
                    style={{ background: theme.foilGradient }}
                  />
                )}

                <div className="relative z-10 flex items-center justify-between gap-1">
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[9px] font-bold tracking-wide whitespace-nowrap ${
                      card.unlocked || isMaskedSecret
                        ? theme.badgeClass
                        : "bg-surface-container text-ink-muted"
                    }`}
                  >
                    {card.rarity}
                  </span>
                  {!card.unlocked && (
                    <Lock className="h-3.5 w-3.5 text-ink-muted shrink-0" />
                  )}
                </div>

                <div className="relative z-10 flex flex-col items-center justify-center py-1 gap-0.5">
                  {isMaskedSecret ? (
                    <span className="text-2xl font-extrabold tracking-widest text-[#7650AC] dark:text-[#CBB0F2]">
                      ???
                    </span>
                  ) : (
                    <Icon
                      className={`h-8 w-8 shrink-0 ${
                        card.unlocked ? "text-ink" : "text-ink-muted/65"
                      }`}
                    />
                  )}
                </div>

                <div className="relative z-10 rounded-xl bg-card/90 border border-edge/50 px-2 py-1.5 space-y-1">
                  <p className="text-[9px] font-medium text-ink-muted truncate">
                    {card.seriesLabel}
                  </p>
                  <p className="text-[11px] font-bold text-ink leading-tight truncate">
                    {card.title}
                  </p>
                  {isMaskedSecret ? (
                    <p className="text-[10px] font-medium text-ink-muted truncate">
                      ???
                    </p>
                  ) : card.unlocked ? (
                    <p className="text-[10px] font-semibold text-success tabular-nums truncate">
                      {card.progressLabel}
                    </p>
                  ) : (
                    <div className="space-y-1">
                      <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <p className="text-[9px] font-medium text-ink-muted tabular-nums truncate">
                        {card.progressLabel}
                      </p>
                    </div>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* 3D Interactive Inspection Modal */}
      <CenterModal
        isOpen={Boolean(selectedCard)}
        title={selectedCard?.title ?? "Kartu Pencapaian"}
        onClose={closeModal}
        maxWidthClass="max-w-sm"
        bodyClassName="px-4 py-4 space-y-4"
        footer={
          selectedCard ? (
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleToggleGyro()}
                className={`min-h-[44px] px-3 rounded-full border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap ${
                  gyroActive
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-edge bg-surface-container-low text-ink"
                }`}
              >
                <Smartphone className="h-4 w-4 shrink-0" />
                <span>{gyroActive ? "Matikan Sensor" : "Sensor Miring"}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFlipped((prev) => !prev);
                  playSfx("toggle");
                }}
                className="min-h-[44px] px-3 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <RotateCw className="h-4 w-4 shrink-0" />
                <span>Balik Kartu</span>
              </button>
            </div>
          ) : null
        }
      >
        {selectedCard && (() => {
          const Icon = EMBLEM_ICON[selectedCard.emblem];
          const theme = RARITY_THEME[selectedCard.rarity];
          const isMaskedSecret = Boolean(
            selectedCard.isSecret && !selectedCard.unlocked
          );
          const pct =
            selectedCard.progressTarget > 0
              ? Math.min(
                  100,
                  Math.round(
                    (selectedCard.progressCurrent / selectedCard.progressTarget) *
                      100
                  )
                )
              : 0;

          const effectiveRotateX = prefersReduced ? 0 : tilt.rotateX;
          const effectiveRotateY =
            (prefersReduced ? 0 : tilt.rotateY) + (isFlipped ? 180 : 0);

          return (
            <div className="space-y-3">
              <div className="holo-card-perspective mx-auto w-full max-w-[260px]">
                <div
                  onPointerMove={handlePointerTilt}
                  onPointerUp={() => {
                    if (!gyroActive) setTilt(NEUTRAL_TILT);
                  }}
                  onPointerCancel={() => {
                    if (!gyroActive) setTilt(NEUTRAL_TILT);
                  }}
                  onPointerLeave={() => {
                    if (!gyroActive) setTilt(NEUTRAL_TILT);
                  }}
                  style={{
                    touchAction: "none",
                    transform: `rotateX(${effectiveRotateX}deg) rotateY(${effectiveRotateY}deg)`,
                    transition:
                      gyroActive || (tilt.rotateX !== 0 || tilt.rotateY !== 0)
                        ? "transform 120ms ease-out"
                        : "transform 420ms cubic-bezier(0.22, 1, 0.36, 1)",
                    boxShadow: selectedCard.unlocked
                      ? theme.glowShadow
                      : undefined,
                  }}
                  className="holo-card-inner relative w-full aspect-[5/7] rounded-3xl select-none cursor-grab active:cursor-grabbing"
                >
                  {/* FRONT FACE */}
                  <div
                    className={`holo-card-face absolute inset-0 rounded-3xl border-[3px] p-4 flex flex-col justify-between overflow-hidden ${
                      selectedCard.unlocked || isMaskedSecret
                        ? `${theme.borderClass} ${theme.artBgClass}`
                        : "border-edge bg-surface-container-low"
                    }`}
                  >
                    {(selectedCard.unlocked || isMaskedSecret) && (
                      <>
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 opacity-60 mix-blend-color-dodge"
                          style={{
                            background: `linear-gradient(${tilt.foilAngle}deg, rgba(255,140,120,0) 8%, rgba(255,200,115,0.48) 32%, rgba(135,235,200,0.45) 50%, rgba(135,195,255,0.45) 68%, rgba(255,140,120,0) 92%)`,
                          }}
                        />
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 opacity-65 mix-blend-overlay"
                          style={{
                            background: `radial-gradient(circle at ${tilt.glareX}% ${tilt.glareY}%, rgba(255,255,255,0.72) 0%, rgba(255,255,255,0) 58%)`,
                          }}
                        />
                      </>
                    )}

                    <div className="relative z-10 flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold tracking-wide ${
                          selectedCard.unlocked || isMaskedSecret
                            ? theme.badgeClass
                            : "bg-surface-container text-ink-muted"
                        }`}
                      >
                        {selectedCard.rarity}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-card/85 border border-edge/60 text-[10px] font-bold text-ink tabular-nums">
                        {selectedCard.unlocked ? "Terbuka" : "Terkunci"}
                      </span>
                    </div>

                    <div className="relative z-10 my-auto flex flex-col items-center justify-center">
                      {isMaskedSecret ? (
                        <span className="text-5xl font-extrabold tracking-widest text-[#7650AC] dark:text-[#CBB0F2]">
                          ???
                        </span>
                      ) : (
                        <Icon
                          className={`h-16 w-16 drop-shadow-xs ${
                            selectedCard.unlocked
                              ? "text-ink"
                              : "text-ink-muted/60"
                          }`}
                        />
                      )}
                    </div>

                    <div className="relative z-10 rounded-2xl bg-card/92 border border-edge/70 px-3.5 py-3 space-y-1.5 shadow-xs">
                      <p className="text-[10px] font-semibold text-ink-muted">
                        {selectedCard.seriesLabel}
                      </p>
                      <h3 className="text-base font-bold text-ink leading-tight">
                        {selectedCard.title}
                      </h3>
                      <p className="text-xs text-ink-secondary leading-snug">
                        {selectedCard.subtitle}
                      </p>
                      {!isMaskedSecret && (
                        <>
                          <div className="pt-1 flex items-center justify-between text-[11px] font-semibold tabular-nums">
                            <span className="text-ink-muted">Progres</span>
                            <span
                              className={
                                selectedCard.unlocked
                                  ? "text-success"
                                  : "text-primary"
                              }
                            >
                              {selectedCard.progressLabel}
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-surface-container overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                selectedCard.unlocked
                                  ? "bg-success"
                                  : "bg-primary"
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* BACK FACE */}
                  <div
                    className={`holo-card-face holo-card-back absolute inset-0 rounded-3xl border-[3px] p-5 bg-card flex flex-col justify-between ${
                      selectedCard.unlocked || isMaskedSecret
                        ? theme.borderClass
                        : "border-edge"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
                        Detail Kartu
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${theme.badgeClass}`}
                      >
                        {selectedCard.rarity}
                      </span>
                    </div>

                    <div className="space-y-3 my-auto">
                      <div className="space-y-1">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                          {isMaskedSecret ? "Status" : "Syarat Pencapaian"}
                        </p>
                        <p className="text-xs text-ink leading-relaxed">
                          {selectedCard.requirementText}
                        </p>
                      </div>

                      <div className="rounded-2xl bg-surface-container-low border border-edge/70 p-3 space-y-1">
                        <p className="text-[10px] font-bold uppercase tracking-wider text-primary">
                          Pesan Lumo
                        </p>
                        <p className="text-xs italic text-ink-secondary leading-relaxed">
                          &ldquo;{selectedCard.flavorQuote}&rdquo;
                        </p>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-edge/60 flex items-center justify-between text-xs font-semibold tabular-nums">
                      <span className="text-ink-muted">Progres</span>
                      <span
                        className={
                          selectedCard.unlocked
                            ? "text-success"
                            : "text-ink-secondary"
                        }
                      >
                        {selectedCard.progressLabel}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              <p className="text-[11px] text-ink-muted text-center">
                {gyroActive
                  ? "Miringkan HP pelan untuk melihat kilau foil."
                  : "Geser jari atau kursor di atas kartu untuk efek 3D."}
              </p>
            </div>
          );
        })()}
      </CenterModal>
    </section>
  );
}
