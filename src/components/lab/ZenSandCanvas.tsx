"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Eraser, RotateCcw } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import {
  addZenStone,
  clampZenStonePosition,
  computeRakeTinePoints,
  MAX_ZEN_STONES,
  type Point2D,
  type ZenStone,
} from "@/lib/zen-break";

type SandTool = "rake" | "stone";
type RakeTip = "three" | "smooth";

interface SandPalette {
  base: string;
  speckDark: string;
  speckLight: string;
  grooveShadow: string;
  grooveHighlight: string;
  stoneTones: readonly string[];
  stoneShadow: string;
  stoneHighlight: string;
}

const LIGHT_SAND: SandPalette = {
  base: "#EDE2D0",
  speckDark: "rgba(128, 101, 74, 0.14)",
  speckLight: "rgba(255, 250, 240, 0.42)",
  grooveShadow: "rgba(122, 95, 68, 0.34)",
  grooveHighlight: "rgba(255, 251, 244, 0.66)",
  stoneTones: ["#7D756C", "#6A655E", "#8D8274"],
  stoneShadow: "rgba(74, 58, 42, 0.3)",
  stoneHighlight: "rgba(255, 251, 244, 0.28)",
};

const DARK_SAND: SandPalette = {
  base: "#282D26",
  speckDark: "rgba(10, 14, 10, 0.28)",
  speckLight: "rgba(218, 210, 194, 0.08)",
  grooveShadow: "rgba(10, 12, 10, 0.56)",
  grooveHighlight: "rgba(196, 186, 168, 0.16)",
  stoneTones: ["#63605A", "#54524E", "#736B61"],
  stoneShadow: "rgba(0, 0, 0, 0.48)",
  stoneHighlight: "rgba(244, 237, 226, 0.18)",
};

function readIsDark(): boolean {
  if (typeof document === "undefined") return false;
  return document.documentElement.classList.contains("dark");
}

function paintSandBase(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  palette: SandPalette
) {
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, w, h);

  // Deterministic subtle grain speckles (clean, zero flicker on resize/theme swap)
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  const speckCount = Math.min(900, Math.round((w * h) / 140));
  for (let i = 0; i < speckCount; i++) {
    const x = nextRand() * w;
    const y = nextRand() * h;
    const size = nextRand() > 0.72 ? 1.6 : 1;
    ctx.fillStyle = i % 2 === 0 ? palette.speckDark : palette.speckLight;
    ctx.fillRect(x, y, size, size);
  }
}

export function ZenSandCanvas() {
  const { playSfx } = useLab();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sandLayerRef = useRef<HTMLCanvasElement | null>(null);
  const sizeRef = useRef({ width: 320, height: 280, dpr: 1 });
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef<Point2D | null>(null);
  const stonesRef = useRef<ZenStone[]>([]);

  const [tool, setTool] = useState<SandTool>("rake");
  const [rakeTip, setRakeTip] = useState<RakeTip>("three");
  const [stoneCount, setStoneCount] = useState(0);

  const composite = useCallback(() => {
    const canvas = canvasRef.current;
    const layer = sandLayerRef.current;
    if (!canvas || !layer) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { width, height, dpr } = sizeRef.current;
    const palette = readIsDark() ? DARK_SAND : LIGHT_SAND;

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(layer, 0, 0, width, height);

    // Draw serene zen stones on top of the carved sand layer
    for (const stone of stonesRef.current) {
      ctx.save();
      ctx.translate(stone.x, stone.y);
      ctx.rotate(stone.rotation);

      // Soft contact shadow
      ctx.fillStyle = palette.stoneShadow;
      ctx.beginPath();
      ctx.ellipse(2, 4, stone.rx * 1.04, stone.ry * 1.06, 0, 0, Math.PI * 2);
      ctx.fill();

      // Stone body
      ctx.fillStyle =
        palette.stoneTones[stone.toneIdx % palette.stoneTones.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, stone.rx, stone.ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Gentle upper highlight
      ctx.fillStyle = palette.stoneHighlight;
      ctx.beginPath();
      ctx.ellipse(
        -stone.rx * 0.22,
        -stone.ry * 0.24,
        stone.rx * 0.48,
        stone.ry * 0.34,
        -0.2,
        0,
        Math.PI * 2
      );
      ctx.fill();

      ctx.restore();
    }

    ctx.restore();
  }, []);

  const resetSandLayer = useCallback(() => {
    const layer = sandLayerRef.current;
    if (!layer) return;
    const { width, height, dpr } = sizeRef.current;
    const lctx = layer.getContext("2d");
    if (!lctx) return;
    lctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintSandBase(lctx, width, height, readIsDark() ? DARK_SAND : LIGHT_SAND);
    composite();
  }, [composite]);

  const syncSize = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(200, Math.round(rect.width));
    const height = Math.max(220, Math.round(rect.height));
    const dpr = Math.min(2.5, window.devicePixelRatio || 1);

    const prev = sizeRef.current;
    const changed =
      Math.abs(width - prev.width) > 2 ||
      Math.abs(height - prev.height) > 2 ||
      dpr !== prev.dpr ||
      !sandLayerRef.current;

    if (!changed) return;

    sizeRef.current = { width, height, dpr };
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    const off = document.createElement("canvas");
    off.width = canvas.width;
    off.height = canvas.height;
    sandLayerRef.current = off;

    // Keep stones safely inside new bounds on orientation change
    stonesRef.current = stonesRef.current.map((s) => {
      const clamped = clampZenStonePosition(s.x, s.y, width, height);
      return { ...s, x: clamped.x, y: clamped.y };
    });

    resetSandLayer();
  }, [resetSandLayer]);

  useEffect(() => {
    syncSize();
    const canvas = canvasRef.current;
    if (!canvas) return;

    const resizeObs =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => syncSize())
        : null;
    resizeObs?.observe(canvas);

    const themeObs =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(() => resetSandLayer())
        : null;
    themeObs?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    return () => {
      resizeObs?.disconnect();
      themeObs?.disconnect();
    };
  }, [syncSize, resetSandLayer]);

  const getLocalPoint = (e: React.PointerEvent<HTMLCanvasElement>): Point2D => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const carveRake = (prev: Point2D, curr: Point2D) => {
    const layer = sandLayerRef.current;
    if (!layer) return;
    const lctx = layer.getContext("2d");
    if (!lctx) return;
    const palette = readIsDark() ? DARK_SAND : LIGHT_SAND;

    const segments =
      rakeTip === "three"
        ? computeRakeTinePoints(prev, curr, 11, 3)
        : computeRakeTinePoints(prev, curr, 0, 1);
    const width = rakeTip === "three" ? 3.4 : 11;

    lctx.save();
    lctx.lineCap = "round";
    lctx.lineJoin = "round";

    for (const seg of segments) {
      // Raised sand ridge highlight
      lctx.strokeStyle = palette.grooveHighlight;
      lctx.lineWidth = width + 2.4;
      lctx.beginPath();
      lctx.moveTo(seg.from.x + 1.1, seg.from.y + 1.2);
      lctx.lineTo(seg.to.x + 1.1, seg.to.y + 1.2);
      lctx.stroke();

      // Recessed groove shadow
      lctx.strokeStyle = palette.grooveShadow;
      lctx.lineWidth = width;
      lctx.beginPath();
      lctx.moveTo(seg.from.x, seg.from.y);
      lctx.lineTo(seg.to.x, seg.to.y);
      lctx.stroke();
    }

    lctx.restore();
    composite();
  };

  function handlePointerDown(e: React.PointerEvent<HTMLCanvasElement>) {
    const pt = getLocalPoint(e);
    if (tool === "stone") {
      const { width, height } = sizeRef.current;
      const res = addZenStone(stonesRef.current, pt.x, pt.y, width, height);
      if (res.added) {
        stonesRef.current = res.next;
        setStoneCount(res.next.length);
        composite();
        playSfx("sandStone");
      }
      return;
    }

    isDrawingRef.current = true;
    lastPointRef.current = pt;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    carveRake(pt, { x: pt.x + 0.5, y: pt.y + 0.5 });
  }

  function handlePointerMove(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!isDrawingRef.current || tool !== "rake" || !lastPointRef.current) {
      return;
    }
    const curr = getLocalPoint(e);
    const prev = lastPointRef.current;
    if (Math.hypot(curr.x - prev.x, curr.y - prev.y) < 1.5) return;
    carveRake(prev, curr);
    lastPointRef.current = curr;
  }

  function endStroke(e: React.PointerEvent<HTMLCanvasElement>) {
    isDrawingRef.current = false;
    lastPointRef.current = null;
    try {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
  }

  function handleSmoothSand() {
    resetSandLayer();
    playSfx("waterDrop");
  }

  function handleClearStones() {
    if (stonesRef.current.length === 0) return;
    stonesRef.current = [];
    setStoneCount(0);
    composite();
    playSfx("tap");
  }

  return (
    <div className="space-y-3">
      {/* Tool Switcher */}
      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          data-sfx="custom"
          aria-pressed={tool === "rake"}
          onClick={() => {
            setTool("rake");
            playSfx("tap");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
            tool === "rake"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
          }`}
        >
          Sisir Pasir
        </button>

        <button
          type="button"
          data-sfx="custom"
          aria-pressed={tool === "stone"}
          onClick={() => {
            setTool("stone");
            playSfx("tap");
          }}
          className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold tabular-nums cursor-pointer transition-colors ${
            tool === "stone"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
          }`}
        >
          Taruh Batu ({stoneCount}/{MAX_ZEN_STONES})
        </button>
      </div>

      {/* Rake Tip Sub-toggle */}
      {tool === "rake" && (
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            data-sfx="custom"
            aria-pressed={rakeTip === "three"}
            onClick={() => {
              setRakeTip("three");
              playSfx("toggle");
            }}
            className={`min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
              rakeTip === "three"
                ? "border-primary/40 bg-primary/12 text-primary"
                : "border-edge bg-surface-container-low text-ink-muted hover:text-ink"
            }`}
          >
            Ujung 3 Gigi
          </button>
          <button
            type="button"
            data-sfx="custom"
            aria-pressed={rakeTip === "smooth"}
            onClick={() => {
              setRakeTip("smooth");
              playSfx("toggle");
            }}
            className={`min-h-[44px] px-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition-colors ${
              rakeTip === "smooth"
                ? "border-primary/40 bg-primary/12 text-primary"
                : "border-edge bg-surface-container-low text-ink-muted hover:text-ink"
            }`}
          >
            Ujung Halus
          </button>
        </div>
      )}

      {/* Sand Canvas — touch-action: none strictly scoped ONLY to this canvas */}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label="Kanvas Taman Pasir Zen. Seret jari untuk menyisir pasir atau ketuk untuk menaruh batu."
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endStroke}
        onPointerCancel={endStroke}
        style={{ touchAction: "none" }}
        className="w-full h-[280px] sm:h-[320px] block rounded-2xl border border-edge shadow-inner cursor-crosshair select-none"
      />

      {/* Action Buttons */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          data-sfx="custom"
          onClick={handleSmoothSand}
          className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
        >
          <RotateCcw className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>Ratakan Pasir</span>
        </button>

        <button
          type="button"
          data-sfx="custom"
          disabled={stoneCount === 0}
          onClick={handleClearStones}
          className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink-secondary hover:text-ink flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45 whitespace-nowrap"
        >
          <Eraser className="h-3.5 w-3.5 shrink-0" />
          <span>Angkat Batu</span>
        </button>
      </div>
    </div>
  );
}
