"use client";

import { useEffect, useRef, useState } from "react";
import {
  Alignment,
  Fit,
  Layout,
  RuntimeLoader,
  useRive,
  useStateMachineInput,
} from "@rive-app/react-canvas-lite";

// Self-host rive.wasm from public/rive/ so PWA works offline without third-party CDNs
let wasmConfigured = false;
function ensureLocalWasm() {
  if (wasmConfigured || typeof window === "undefined") return;
  wasmConfigured = true;
  RuntimeLoader.setWasmUrl("/rive/rive.wasm");
  RuntimeLoader.setWasmFallbackUrl(null);
}

const STATE_MACHINE_NAME = "GardenSM";
const PROGRESS_INPUT_NAME = "progress";
const WATER_TRIGGER_NAME = "water";
const GARDEN_LAYOUT = new Layout({
  fit: Fit.Contain,
  alignment: Alignment.Center,
});

export interface GardenRiveCanvasProps {
  progress: number;
  waterPulseKey?: number;
  ariaLabel: string;
  onError?: () => void;
}

export default function GardenRiveCanvas({
  progress,
  waterPulseKey = 0,
  ariaLabel,
  onError,
}: GardenRiveCanvasProps) {
  ensureLocalWasm();

  const clampedProgress = Math.max(0, Math.min(100, progress));
  const prevWaterKeyRef = useRef<number>(waterPulseKey);
  const [isReady, setIsReady] = useState(false);

  const { rive, RiveComponent } = useRive({
    src: "/animations/lumo-garden.riv",
    stateMachine: STATE_MACHINE_NAME,
    autoplay: true,
    shouldDisableRiveListeners: true,
    layout: GARDEN_LAYOUT,
    onLoad: () => {
      // Wait one paint frame after load so the transparent canvas never flashes black
      requestAnimationFrame(() => setIsReady(true));
    },
    onLoadError: () => {
      onError?.();
    },
  });

  const progressInput = useStateMachineInput(
    rive,
    STATE_MACHINE_NAME,
    PROGRESS_INPUT_NAME,
    clampedProgress
  );
  const waterTrigger = useStateMachineInput(
    rive,
    STATE_MACHINE_NAME,
    WATER_TRIGGER_NAME
  );

  // Sync full-month 80%-scaled tree progress (0..100) into the 1D BlendState input
  useEffect(() => {
    if (!progressInput) return;
    progressInput.value = clampedProgress;
  }, [progressInput, clampedProgress]);

  // Fire water splash + spring bounce whenever a habit is completed today
  useEffect(() => {
    if (waterPulseKey > prevWaterKeyRef.current && waterTrigger) {
      waterTrigger.fire();
    }
    prevWaterKeyRef.current = waterPulseKey;
  }, [waterPulseKey, waterTrigger]);

  // Explicit cleanup to release canvas/WASM resources on unmount
  useEffect(() => {
    return () => {
      try {
        rive?.cleanup();
      } catch {
        // Ignore cleanup errors if already torn down
      }
    };
  }, [rive]);

  return (
    <div
      role="img"
      aria-label={ariaLabel}
      className="w-full max-w-[300px] aspect-[5/3] mx-auto bg-transparent select-none pointer-events-none"
    >
      <RiveComponent
        className={`w-full h-full bg-transparent transition-opacity duration-300 ${
          isReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
