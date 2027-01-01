"use client";

import { useEffect, useRef } from "react";
import { type ForestStage, type TreeSpecies } from "@/lib/lab-memories";
import { drawProceduralTree } from "@/lib/wrapped-poster";

export interface ForestTreeCanvasProps {
  species: TreeSpecies;
  stage: ForestStage;
  size?: number;
  className?: string;
  ariaLabel?: string;
}

const LOGICAL = 140;

/**
 * Static battery-friendly HiDPI Canvas 2D botanical tree renderer.
 * Zero requestAnimationFrame loops — repaints only when props or theme change.
 */
export function ForestTreeCanvas({
  species,
  stage,
  size = 104,
  className = "",
  ariaLabel,
}: ForestTreeCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(2.5, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = Math.round(LOGICAL * dpr);
    canvas.height = Math.round(LOGICAL * dpr);

    const draw = () => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL, LOGICAL);

      const isDark = document.documentElement.classList.contains("dark");
      drawProceduralTree(ctx, {
        cx: LOGICAL / 2,
        groundY: 118,
        scale: 0.92,
        species,
        stage,
        isDark,
      });
      ctx.restore();
    };

    draw();

    // Repaint instantly if user flips Light/Dark theme while viewing /lab
    const observer =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(draw)
        : null;
    observer?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      observer?.disconnect();
    };
  }, [species, stage]);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL}
      height={LOGICAL}
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `Pohon ${species} tahap ${stage}`}
      className={`shrink-0 block bg-transparent select-none ${className}`}
    />
  );
}
