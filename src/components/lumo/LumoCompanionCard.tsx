"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Coins, Sparkles, Store, Timer } from "lucide-react";
import { LumoAvatar } from "@/components/lumo/LumoAvatar";
import {
  SkyBackdropEffects,
  SkyWeatherPill,
} from "@/components/lumo/SkyBackdrop";
import { getWibSkyPhase, mapWmoWeatherCode } from "@/lib/weather-sky";
import { computeCoinWallet } from "@/lib/lab-rpg";
import { recordSecretFlag } from "@/lib/lab-visuals";
import type { FocusOptionItem } from "@/components/lumo/FocusTimerModal";
import { CenterModal } from "@/components/ui/CenterModal";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { fireCelebration } from "@/lib/celebrate";
import { useLab } from "@/components/lab/LabProvider";
import { triggerHaptic } from "@/lib/haptics";
import {
  getDialoguePool,
  getTapReaction,
  pickNextItem,
  type DialogueCategory,
  type LumoExpression,
} from "@/lib/lumo-dialogue";
import { LEVEL_RANK_TIERS, XP_REWARDS, getLevelDetails } from "@/lib/xp";

const FocusTimerModal = dynamic(
  () =>
    import("@/components/lumo/FocusTimerModal").then(
      (mod) => mod.FocusTimerModal
    ),
  { ssr: false }
);

const SESSION_GREETING_KEY = "lumo:lastGreetingId";
const TAPPED_ONCE_KEY = "lumo:mascotTappedOnce";

interface LumoCompanionCardProps {
  expression: LumoExpression;
  message: string;
  category?: DialogueCategory;
  entryId?: string;
  wibHour?: number;
  safeRemainingExpense?: number;
  totalXp: number;
  serverEarnedCoins?: number;
  focusHabits?: FocusOptionItem[];
  focusTasks?: FocusOptionItem[];
}

export function LumoCompanionCard({
  expression: initialExpression,
  message: initialMessage,
  category = "morning",
  entryId: initialEntryId = "",
  wibHour = 12,
  safeRemainingExpense = 0,
  totalXp,
  serverEarnedCoins = 0,
  focusHabits = [],
  focusTasks = [],
}: LumoCompanionCardProps) {
  const {
    state: labState,
    isReady: labReady,
    weatherData,
    playSfx,
  } = useLab();
  const details = getLevelDetails(totalXp);
  const skyPhase = getWibSkyPhase();
  const weatherGroup =
    labReady &&
    labState.flags.weatherSky &&
    weatherData?.ok &&
    typeof weatherData.weatherCode === "number"
      ? mapWmoWeatherCode(weatherData.weatherCode).group
      : null;

  const [focusOpen, setFocusOpen] = useState(false);
  const [xpModalOpen, setXpModalOpen] = useState(false);

  const [mood, setMood] = useState<LumoExpression>(initialExpression);
  const [bubbleText, setBubbleText] = useState(initialMessage);
  const [bubbleKey, setBubbleKey] = useState(0);
  const [squishKey, setSquishKey] = useState(0);
  const [sparkleKey, setSparkleKey] = useState(0);
  const [showTapHint, setShowTapHint] = useState(false);

  const lastEntryIdRef = useRef<string | null>(initialEntryId || null);
  const tapTimestampsRef = useRef<number[]>([]);
  const dizzyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevLevelRef = useRef<number>(details.level);

  // Fire warm confetti once if user's level genuinely increased
  useEffect(() => {
    if (details.level > prevLevelRef.current) {
      playSfx("levelUp");
      void fireCelebration("level_up");
    }
    prevLevelRef.current = details.level;
  }, [details.level, playSfx]);

  // Rotate greeting after mount (avoids SSR hydration mismatch)
  useEffect(() => {
    try {
      if (wibHour >= 23 || wibHour < 5) {
        recordSecretFlag("alpha");
      }

      const tapped = localStorage.getItem(TAPPED_ONCE_KEY);
      if (!tapped) {
        setShowTapHint(true);
      }

      const lastSaved = sessionStorage.getItem(SESSION_GREETING_KEY);
      const pool = getDialoguePool(category, safeRemainingExpense);
      if (pool.length > 1) {
        const next = pickNextItem(pool, lastSaved ?? (initialEntryId || null));
        lastEntryIdRef.current = next.id;
        setMood(next.expression);
        setBubbleText(next.message);
        setBubbleKey((k) => k + 1);
        sessionStorage.setItem(SESSION_GREETING_KEY, next.id);
      }
    } catch {
      // Ignore storage errors (private mode, etc.)
    }

    return () => {
      if (dizzyTimerRef.current) clearTimeout(dizzyTimerRef.current);
    };
  }, [category, safeRemainingExpense, initialEntryId, wibHour]);

  function handleTapLumo() {
    triggerHaptic("light");
    playSfx("lumoPoke");
    setSquishKey((k) => k + 1);
    setSparkleKey((k) => k + 1);

    if (showTapHint) {
      setShowTapHint(false);
      try {
        localStorage.setItem(TAPPED_ONCE_KEY, "1");
      } catch {
        // Ignore storage errors
      }
    }

    const now = Date.now();
    tapTimestampsRef.current = [
      ...tapTimestampsRef.current.filter((ts) => now - ts <= 2000),
      now,
    ];

    const isDizzy = tapTimestampsRef.current.length >= 5;
    if (isDizzy) {
      tapTimestampsRef.current = [];
      recordSecretFlag("beta");
      triggerHaptic("medium");
    }

    const reaction = getTapReaction({
      wibHour,
      lastId: lastEntryIdRef.current,
      isDizzy,
    });

    lastEntryIdRef.current = reaction.id;
    setMood(reaction.expression);
    setBubbleText(reaction.message);
    setBubbleKey((k) => k + 1);

    if (dizzyTimerRef.current) {
      clearTimeout(dizzyTimerRef.current);
      dizzyTimerRef.current = null;
    }

    if (isDizzy) {
      dizzyTimerRef.current = setTimeout(() => {
        setMood(wibHour >= 22 || wibHour < 5 ? "SLEEPY" : "IDLE");
      }, 2200);
    }
  }

  return (
    <section
      className={`relative overflow-hidden rounded-3xl border border-edge p-4 sm:p-5 shadow-xs space-y-3.5 ${
        labReady && labState.flags.weatherSky ? skyPhase.gradientClass : "bg-card"
      }`}
    >
      <SkyBackdropEffects />
      <SkyWeatherPill />

      {/* Interactive Mascot + Speech Bubble */}
      <div className="relative z-10 flex items-center gap-3 sm:gap-4">
        <div className="relative flex flex-col items-center shrink-0">
          {sparkleKey > 0 && (
            <span
              key={sparkleKey}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 rounded-full motion-safe:animate-ping opacity-20"
              style={{
                background:
                  "radial-gradient(circle, rgba(240, 168, 72, 0.55) 0%, rgba(229, 130, 103, 0) 70%)",
                animationIterationCount: 1,
                animationDuration: "520ms",
              }}
            />
          )}

          <button
            type="button"
            data-sfx="custom"
            onClick={handleTapLumo}
            aria-label="Sapa Lumo"
            className="min-h-[44px] min-w-[44px] rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="block">
              <LumoAvatar
                expression={mood}
                weatherGroup={weatherGroup}
                size={74}
                tapAnimationKey={squishKey}
              />
            </span>
          </button>

          {showTapHint && (
            <span className="text-[10px] font-medium text-ink-muted -mt-1 select-none">
              Ketuk aku
            </span>
          )}
        </div>

        <button
          type="button"
          data-sfx="custom"
          onClick={handleTapLumo}
          aria-live="polite"
          aria-label="Ganti sapaan Lumo"
          className="min-w-0 flex-1 min-h-[44px] text-left rounded-2xl bg-surface-container-low hover:bg-surface-container border border-edge/70 px-3.5 py-3 transition-colors cursor-pointer"
        >
          <p
            key={bubbleKey}
            className="text-sm text-ink leading-relaxed motion-safe:animate-lumo-bubble"
          >
            {bubbleText}
          </p>
        </button>
      </div>

      {/* Redesigned Clean Full-Width Level / XP Bar + Mode Fokus below */}
      <div className="space-y-2.5 pt-0.5">
        <button
          type="button"
          onClick={() => setXpModalOpen(true)}
          aria-label="Lihat info level dan XP"
          className="w-full min-h-[44px] flex flex-col justify-center gap-1.5 text-left rounded-xl hover:bg-surface-container-low/70 px-1.5 -mx-1.5 transition-colors cursor-pointer"
        >
          <div className="w-full flex items-center justify-between gap-2 text-xs tabular-nums">
            <span className="flex items-center gap-1.5 min-w-0">
              <span className="px-2 py-0.5 rounded-full bg-surface-container text-[11px] font-bold text-ink whitespace-nowrap shrink-0">
                Lv. {details.level}
              </span>
              <span className="text-ink-muted" aria-hidden="true">
                ·
              </span>
              <span className="font-medium text-ink-secondary whitespace-nowrap">
                {details.rank}
              </span>
            </span>
            <span className="text-ink-muted font-medium whitespace-nowrap shrink-0">
              <AnimatedNumber value={details.xpInCurrentLevel} /> /{" "}
              {details.xpRequiredForNextLevel} XP
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-surface-container overflow-hidden">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${details.percent <= 0 ? 0 : details.percent}%` }}
            />
          </div>
        </button>

        <button
          type="button"
          onClick={() => setFocusOpen(true)}
          className="w-full min-h-[44px] px-4 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-ink text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
        >
          <Timer className="h-4 w-4 text-primary shrink-0" />
          <span>Mode Fokus</span>
        </button>

        {/* 1-Tap Shortcuts to Kamar Lumo & Kartu 3D */}
        <div className="grid grid-cols-2 gap-2 pt-0.5">
          <Link
            href="/kamar"
            className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-between gap-1.5 transition-colors"
          >
            <span className="flex items-center gap-1.5 min-w-0">
              <Store className="h-4 w-4 text-primary shrink-0" />
              <span className="truncate">Kamar Lumo</span>
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-accent-amber tabular-nums shrink-0">
              <Coins className="h-3.5 w-3.5 shrink-0" />
              <span>
                {labReady
                  ? computeCoinWallet({
                      serverEarnedCoins,
                      ownedItemIds: labState.rpg.ownedItems,
                      ownedThemeIds: labState.rpg.ownedThemes,
                    }).balance
                  : serverEarnedCoins}
              </span>
            </span>
          </Link>

          <Link
            href="/kamar?tab=kartu"
            className="min-h-[44px] px-3 rounded-2xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
          >
            <Sparkles className="h-4 w-4 text-primary shrink-0" />
            <span>Kartu 3D</span>
          </Link>
        </div>
      </div>

      {/* Perjalanan Level Lumo CenterModal */}
      <CenterModal
        isOpen={xpModalOpen}
        title="Perjalanan Level Lumo"
        onClose={() => setXpModalOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <div className="flex flex-col items-center text-center gap-2">
          <LumoAvatar expression="CHEER" size={82} />
          <div className="space-y-0.5">
            <p className="text-lg font-bold text-ink tabular-nums">
              Lv. {details.level} • {details.rank}
            </p>
            <p className="text-xs text-ink-secondary tabular-nums">
              Total {details.totalXp} XP • {details.xpRemaining} XP lagi ke Lv.{" "}
              {details.level + 1}
            </p>
          </div>
          <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden mt-1">
            <div
              className="h-full rounded-full bg-primary transition-all duration-300"
              style={{ width: `${details.percent <= 0 ? 0 : details.percent}%` }}
            />
          </div>
        </div>

        {/* Rank Ladder */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Tangga Pangkat
          </h3>
          <ul className="space-y-1.5">
            {LEVEL_RANK_TIERS.map((tier) => {
              const isCurrent =
                details.level >= tier.minLevel &&
                (tier.maxLevel === null || details.level <= tier.maxLevel);
              const rangeLabel =
                tier.maxLevel === null
                  ? `Lv. ${tier.minLevel}+`
                  : `Lv. ${tier.minLevel}–${tier.maxLevel}`;

              return (
                <li
                  key={tier.label}
                  className={`px-3 py-2 rounded-xl flex items-center justify-between gap-2 text-xs ${
                    isCurrent
                      ? "bg-primary/10 text-primary font-bold"
                      : "bg-surface-container-low text-ink-secondary"
                  }`}
                >
                  <span>{tier.label}</span>
                  <span className="tabular-nums opacity-80">{rangeLabel}</span>
                </li>
              );
            })}
          </ul>
        </div>

        {/* How to earn XP */}
        <div className="space-y-2">
          <h3 className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            Cara Mendapat XP
          </h3>
          <ul className="divide-y divide-edge/60 rounded-2xl border border-edge bg-surface-container-low px-3.5">
            {XP_REWARDS.map((item) => (
              <li
                key={item.label}
                className="py-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <span className="text-ink font-medium">{item.label}</span>
                <span className="font-bold text-primary tabular-nums shrink-0">
                  +{item.xp} XP
                </span>
              </li>
            ))}
          </ul>
        </div>
      </CenterModal>

      {focusOpen && (
        <FocusTimerModal
          isOpen={focusOpen}
          habits={focusHabits}
          tasks={focusTasks}
          onClose={() => setFocusOpen(false)}
        />
      )}
    </section>
  );
}
