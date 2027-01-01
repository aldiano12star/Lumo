"use client";

import { useEffect, useRef } from "react";
import type { BossArchetype } from "@/lib/lab-rpg";

export interface BossSpriteCanvasProps {
  archetype: BossArchetype;
  isDefeated: boolean;
  hitToken: number;
  size?: number;
}

const LOGICAL_W = 180;
const LOGICAL_H = 148;
const TAU = Math.PI * 2;

function drawBossBody(
  ctx: CanvasRenderingContext2D,
  archetype: BossArchetype,
  isDefeated: boolean,
  hitFlash: number,
  t: number
) {
  const bob = isDefeated ? 0 : Math.sin(t * 2.5) * 3.5;
  const cx = LOGICAL_W / 2;
  const cy = 78 + bob;

  // Ground shadow
  ctx.fillStyle = "rgba(36, 30, 26, 0.2)";
  ctx.beginPath();
  ctx.ellipse(cx, 128, 38, 7.5, 0, 0, TAU);
  ctx.fill();

  if (archetype === "formula_golem") {
    // Chunky geometric stone golem
    ctx.fillStyle = "#7D746B";
    ctx.beginPath();
    ctx.roundRect(cx - 34, cy - 30, 68, 66, 16);
    ctx.fill();

    // Shoulder rocks
    ctx.fillStyle = "#665E57";
    ctx.beginPath();
    ctx.roundRect(cx - 48, cy - 16, 18, 34, 8);
    ctx.roundRect(cx + 30, cy - 16, 18, 34, 8);
    ctx.fill();

    // Terracotta rune chest plate
    ctx.fillStyle = "#D86A4C";
    ctx.beginPath();
    ctx.roundRect(cx - 18, cy + 8, 36, 20, 6);
    ctx.fill();

    ctx.fillStyle = "#FFF4E3";
    ctx.font = "800 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("π  Σ", cx, cy + 23);

    // Floating rune orbit
    if (!isDefeated) {
      ctx.fillStyle = "#F0A848";
      ctx.font = "700 14px sans-serif";
      ctx.fillText("+", cx - 44, cy - 28 - Math.sin(t * 3) * 4);
      ctx.fillText("√", cx + 44, cy - 24 + Math.sin(t * 3) * 4);
    }
  } else if (archetype === "memory_dragon") {
    // Wings
    ctx.fillStyle = "#3E6B58";
    ctx.beginPath();
    ctx.moveTo(cx - 24, cy - 4);
    ctx.quadraticCurveTo(cx - 60, cy - 32, cx - 50, cy + 12);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 24, cy - 4);
    ctx.quadraticCurveTo(cx + 60, cy - 32, cx + 50, cy + 12);
    ctx.closePath();
    ctx.fill();

    // Body
    ctx.fillStyle = "#529B7B";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 34, 34, 0, 0, TAU);
    ctx.fill();

    // Belly cream patch
    ctx.fillStyle = "#F3E5CE";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 20, 17, 0, 0, TAU);
    ctx.fill();

    // Little golden horns
    ctx.fillStyle = "#F0A848";
    ctx.beginPath();
    ctx.moveTo(cx - 18, cy - 26);
    ctx.lineTo(cx - 26, cy - 44);
    ctx.lineTo(cx - 8, cy - 30);
    ctx.closePath();
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx + 18, cy - 26);
    ctx.lineTo(cx + 26, cy - 44);
    ctx.lineTo(cx + 8, cy - 30);
    ctx.closePath();
    ctx.fill();
  } else if (archetype === "sloth_shadow") {
    // Pillowy cloud shadow creature
    ctx.fillStyle = "#4F657A";
    ctx.beginPath();
    ctx.arc(cx - 22, cy + 4, 22, 0, TAU);
    ctx.arc(cx + 22, cy + 4, 22, 0, TAU);
    ctx.arc(cx, cy - 10, 28, 0, TAU);
    ctx.arc(cx, cy + 12, 26, 0, TAU);
    ctx.fill();

    // Soft forehead wisp
    ctx.fillStyle = "#7D9AB5";
    ctx.beginPath();
    ctx.ellipse(cx, cy - 18, 18, 7, 0, 0, TAU);
    ctx.fill();
  } else {
    // Exam Guardian Owl Sentinel
    ctx.fillStyle = "#B87A3A";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 2, 34, 38, 0, 0, TAU);
    ctx.fill();

    // Parchment shield chest
    ctx.fillStyle = "#FFF4E3";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 21, 20, 0, 0, TAU);
    ctx.fill();

    // Wing tufts
    ctx.fillStyle = "#8C5824";
    ctx.beginPath();
    ctx.ellipse(cx - 32, cy + 8, 9, 20, 0.25, 0, TAU);
    ctx.ellipse(cx + 32, cy + 8, 9, 20, -0.25, 0, TAU);
    ctx.fill();

    // Golden helm crest
    ctx.fillStyle = "#F0A848";
    ctx.beginPath();
    ctx.moveTo(cx - 22, cy - 26);
    ctx.lineTo(cx, cy - 44);
    ctx.lineTo(cx + 22, cy - 26);
    ctx.closePath();
    ctx.fill();
  }

  // Eyes / expressions
  ctx.strokeStyle = "#241E1A";
  ctx.fillStyle = "#241E1A";
  ctx.lineCap = "round";
  const eyeY = cy - 6;

  if (isDefeated) {
    // Cute defeated X / swirl eyes + calm smile
    ctx.lineWidth = 2.8;
    for (const ex of [cx - 12, cx + 12]) {
      ctx.beginPath();
      ctx.moveTo(ex - 4, eyeY - 4);
      ctx.lineTo(ex + 4, eyeY + 4);
      ctx.moveTo(ex + 4, eyeY - 4);
      ctx.lineTo(ex - 4, eyeY + 4);
      ctx.stroke();
    }

    // Little victory golden crown above defeated boss
    ctx.fillStyle = "#F0A848";
    ctx.strokeStyle = "#9C5A1E";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(cx - 16, cy - 46);
    ctx.lineTo(cx - 18, cy - 60);
    ctx.lineTo(cx - 6, cy - 52);
    ctx.lineTo(cx, cy - 64);
    ctx.lineTo(cx + 6, cy - 52);
    ctx.lineTo(cx + 18, cy - 60);
    ctx.lineTo(cx + 16, cy - 46);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Determined glowing eyes
    ctx.fillStyle = "#FFF9E8";
    ctx.beginPath();
    ctx.arc(cx - 12, eyeY, 6.2, 0, TAU);
    ctx.arc(cx + 12, eyeY, 6.2, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#241E1A";
    ctx.beginPath();
    ctx.arc(cx - 12, eyeY, 3.2, 0, TAU);
    ctx.arc(cx + 12, eyeY, 3.2, 0, TAU);
    ctx.fill();

    // Playful eyebrows
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 19, eyeY - 8);
    ctx.lineTo(cx - 6, eyeY - 5);
    ctx.moveTo(cx + 19, eyeY - 8);
    ctx.lineTo(cx + 6, eyeY - 5);
    ctx.stroke();
  }

  // Hit flash white/warm overlay
  if (hitFlash > 0.02) {
    ctx.save();
    ctx.globalAlpha = Math.min(0.65, hitFlash * 0.65);
    ctx.fillStyle = "#FFFBF4";
    ctx.beginPath();
    ctx.arc(cx, cy, 46, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

export function BossSpriteCanvas({
  archetype,
  isDefeated,
  hitToken,
  size = 156,
}: BossSpriteCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitStartRef = useRef(-10);
  const prevHitRef = useRef(hitToken);
  const propsRef = useRef({ archetype, isDefeated });

  useEffect(() => {
    propsRef.current = { archetype, isDefeated };
  }, [archetype, isDefeated]);

  useEffect(() => {
    if (hitToken > prevHitRef.current) {
      hitStartRef.current = performance.now() / 1000;
    }
    prevHitRef.current = hitToken;
  }, [hitToken]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(LOGICAL_W * dpr);
    canvas.height = Math.round(LOGICAL_H * dpr);

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId: number | null = null;
    let isVisible = true;
    let isDocHidden = typeof document !== "undefined" ? document.hidden : false;

    const renderFrame = (nowSec: number) => {
      const hitAge = nowSec - hitStartRef.current;
      const isHit = !prefersReduced && hitAge >= 0 && hitAge < 0.28;
      const shakeX = isHit ? Math.sin(hitAge * 85) * 9 * (1 - hitAge / 0.28) : 0;
      const hitFlash = isHit ? 1 - hitAge / 0.28 : 0;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);
      ctx.translate(shakeX, 0);
      drawBossBody(
        ctx,
        propsRef.current.archetype,
        propsRef.current.isDefeated,
        hitFlash,
        nowSec
      );
      ctx.restore();
    };

    const tick = () => {
      rafId = null;
      if (prefersReduced || isDocHidden || !isVisible) return;
      renderFrame(performance.now() / 1000);
      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (prefersReduced) {
        renderFrame(performance.now() / 1000);
        return;
      }
      if (rafId === null && !isDocHidden && isVisible) {
        rafId = requestAnimationFrame(tick);
      }
    };

    const stop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onVis = () => {
      isDocHidden = document.hidden;
      if (isDocHidden) stop();
      else start();
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              isVisible = Boolean(entries[0]?.isIntersecting);
              if (isVisible && !isDocHidden) start();
              else stop();
            },
            { threshold: 0.05 }
          )
        : null;

    observer?.observe(canvas);
    document.addEventListener("visibilitychange", onVis);

    renderFrame(performance.now() / 1000);
    start();

    return () => {
      stop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [archetype, isDefeated]);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_W}
      height={LOGICAL_H}
      style={{ width: size, height: Math.round((size * LOGICAL_H) / LOGICAL_W) }}
      role="img"
      aria-label={`Wujud boss ${archetype}${isDefeated ? " telah dikalahkan" : ""}`}
      className="mx-auto block bg-transparent select-none shrink-0"
    />
  );
}
