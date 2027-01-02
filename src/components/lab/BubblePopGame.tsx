"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import {
  createBubbleGrid,
  DEFAULT_BUBBLE_COUNT,
  DEFAULT_BUBBLE_REGROW_MS,
  findBubblesReadyToRegrow,
  popBubbleAt,
  refillAllBubbles,
  regrowBubbles,
  type BubbleCell,
  type BubblePaletteKey,
} from "@/lib/zen-break";

const BUBBLE_STYLES: Record<
  BubblePaletteKey,
  {
    orb: string;
    ring: string;
  }
> = {
  terakota: {
    orb: "bg-gradient-to-br from-[#F3A892] via-[#D86A4C] to-[#B85035] dark:from-[#F2A68F] dark:via-[#E58267] dark:to-[#A84D36] border-[#C95C3F]/50 dark:border-[#F0A48F]/40",
    ring: "border-[#D86A4C]/65 dark:border-[#E58267]/65",
  },
  amber: {
    orb: "bg-gradient-to-br from-[#FCE3A6] via-[#E5A94C] to-[#C48324] dark:from-[#FCE09A] dark:via-[#F0A848] dark:to-[#B57A24] border-[#CC8D2C]/50 dark:border-[#F4C475]/40",
    ring: "border-[#D98A2B]/65 dark:border-[#F0A848]/65",
  },
  sage: {
    orb: "bg-gradient-to-br from-[#B8DFCB] via-[#6AA88B] to-[#498368] dark:from-[#A6D4BE] dark:via-[#6BA68B] dark:to-[#43725C] border-[#529173]/50 dark:border-[#9AD0B7]/40",
    ring: "border-[#529B7B]/65 dark:border-[#78BFA0]/65",
  },
  fajar: {
    orb: "bg-gradient-to-br from-[#F7D7BE] via-[#DFA283] to-[#BD7C5E] dark:from-[#ECC9B1] dark:via-[#D18F70] dark:to-[#9B6247] border-[#C98768]/50 dark:border-[#E8B8A0]/40",
    ring: "border-[#C98768]/65 dark:border-[#E2A88B]/65",
  },
};

export function BubblePopGame() {
  const { playSfx } = useLab();
  const [bubbles, setBubbles] = useState<BubbleCell[]>(() =>
    createBubbleGrid(DEFAULT_BUBBLE_COUNT)
  );
  const [poppedTotal, setPoppedTotal] = useState(0);
  const [autoRegrow, setAutoRegrow] = useState(true);
  const [prefersReduced, setPrefersReduced] = useState(false);

  const isDraggingRef = useRef(false);
  const poppedTotalRef = useRef(0);
  const bubblesRef = useRef<BubbleCell[]>(bubbles);

  useEffect(() => {
    poppedTotalRef.current = poppedTotal;
  }, [poppedTotal]);

  useEffect(() => {
    bubblesRef.current = bubbles;
  }, [bubbles]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia) {
      setPrefersReduced(
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    }

    const endDrag = () => {
      isDraggingRef.current = false;
    };
    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
    return () => {
      window.removeEventListener("pointerup", endDrag);
      window.removeEventListener("pointercancel", endDrag);
    };
  }, []);

  const hasPopped = bubbles.some((b) => b.popped);

  useEffect(() => {
    if (!autoRegrow || !hasPopped) return;
    const timer = window.setInterval(() => {
      const readyIds = findBubblesReadyToRegrow(
        bubblesRef.current,
        Date.now(),
        DEFAULT_BUBBLE_REGROW_MS
      );
      if (readyIds.length > 0) {
        const next = regrowBubbles(bubblesRef.current, readyIds);
        bubblesRef.current = next;
        setBubbles(next);
      }
    }, 450);

    return () => {
      window.clearInterval(timer);
    };
  }, [autoRegrow, hasPopped]);

  const tryPop = useCallback(
    (id: number) => {
      const res = popBubbleAt(bubblesRef.current, id, Date.now());
      if (!res.popped) return;
      bubblesRef.current = res.next;
      setBubbles(res.next);
      const nextCount = poppedTotalRef.current + 1;
      poppedTotalRef.current = nextCount;
      setPoppedTotal(nextCount);
      playSfx("bubblePop", { step: nextCount });
    },
    [playSfx]
  );

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!isDraggingRef.current || typeof document === "undefined") return;
    const el = document.elementFromPoint(e.clientX, e.clientY);
    const btn = el?.closest<HTMLElement>("[data-bubble-id]");
    const rawId = btn?.dataset.bubbleId;
    if (!rawId) return;
    const id = Number(rawId);
    if (Number.isInteger(id)) {
      tryPop(id);
    }
  }

  function handleRefillAll() {
    const next = refillAllBubbles(bubblesRef.current);
    bubblesRef.current = next;
    setBubbles(next);
    playSfx("waterDrop");
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-ink-secondary tabular-nums">
          <span className="font-bold text-ink">{poppedTotal}</span> gelembung dipecahkan
        </p>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            role="switch"
            data-sfx="custom"
            aria-checked={autoRegrow}
            onClick={() => {
              setAutoRegrow((prev) => !prev);
              playSfx("toggle");
            }}
            className={`min-h-[44px] px-3 rounded-full border text-[11px] font-semibold cursor-pointer transition-colors whitespace-nowrap ${
              autoRegrow
                ? "border-primary/40 bg-primary/12 text-primary"
                : "border-edge bg-surface-container-low text-ink-muted"
            }`}
          >
            Mekar Otomatis: {autoRegrow ? "ON" : "OFF"}
          </button>

          <button
            type="button"
            data-sfx="custom"
            onClick={handleRefillAll}
            className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-[11px] font-semibold text-ink inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>Isi Ulang</span>
          </button>
        </div>
      </div>

      {/* 5x6 Bubble Grid — scroll outside canvas stays completely unlocked */}
      <div
        role="group"
        aria-label="Grid Gelembung Cahaya anti-stres"
        onPointerMove={handlePointerMove}
        className="rounded-2xl border border-edge bg-surface-container-low/80 p-3 sm:p-4 grid grid-cols-5 gap-2.5 sm:gap-3 select-none"
      >
        {bubbles.map((bubble) => {
          const style = BUBBLE_STYLES[bubble.color];
          return (
            <button
              key={bubble.id}
              type="button"
              data-sfx="custom"
              data-bubble-id={bubble.id}
              aria-label={
                bubble.popped
                  ? "Gelembung sudah pecah"
                  : "Pecahkan gelembung cahaya"
              }
              aria-pressed={bubble.popped}
              onPointerDown={() => {
                isDraggingRef.current = true;
                tryPop(bubble.id);
              }}
              onClick={() => {
                // Keyboard Enter/Space fallback
                if (!bubble.popped) tryPop(bubble.id);
              }}
              className={`relative aspect-square min-h-[48px] w-full rounded-full flex items-center justify-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary transition-transform ${
                bubble.popped
                  ? "bg-surface-container/60 border border-dashed border-edge/80 scale-[0.86]"
                  : `${style.orb} border shadow-sm hover:scale-[1.04] active:scale-[0.84]`
              }`}
              style={{
                transitionDuration: prefersReduced ? "0ms" : "180ms",
              }}
            >
              {!bubble.popped ? (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-[18%] left-[20%] h-[24%] w-[28%] rounded-full bg-white/55 blur-[0.5px] -rotate-12"
                />
              ) : (
                !prefersReduced && (
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 rounded-full border ${style.ring} opacity-35 scale-105`}
                  />
                )
              )}
            </button>
          );
        })}
      </div>

      <p className="text-[11px] text-ink-muted text-center">
        Ketuk santai atau geser kursor melewati gelembung — tanpa batas waktu.
      </p>
    </div>
  );
}
