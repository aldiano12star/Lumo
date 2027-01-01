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
import {
  getMoodIndex,
  RIVE_MASCOT_CONTRACT,
  type MascotMood,
} from "@/lib/lumo-mascot";

let wasmConfigured = false;
function ensureLocalWasm() {
  if (wasmConfigured || typeof window === "undefined") return;
  wasmConfigured = true;
  RuntimeLoader.setWasmUrl("/rive/rive.wasm");
  RuntimeLoader.setWasmFallbackUrl(null);
}

const MASCOT_LAYOUT = new Layout({
  fit: Fit.Contain,
  alignment: Alignment.Center,
});

export interface LumoRiveMascotProps {
  src: string;
  mood: MascotMood;
  size?: number;
  pokeCount?: number;
  isRaining?: boolean;
  isFocusing?: boolean;
  className?: string;
  ariaLabel?: string;
  onError?: () => void;
}

export default function LumoRiveMascot({
  src,
  mood,
  size = 76,
  pokeCount = 0,
  isRaining = false,
  isFocusing = false,
  className = "",
  ariaLabel,
  onError,
}: LumoRiveMascotProps) {
  ensureLocalWasm();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const prevPokeRef = useRef(pokeCount);
  const [isReady, setIsReady] = useState(false);

  const sm = RIVE_MASCOT_CONTRACT.stateMachineName;
  const inputs = RIVE_MASCOT_CONTRACT.inputs;

  const { rive, RiveComponent } = useRive({
    src,
    stateMachine: sm,
    autoplay: true,
    shouldDisableRiveListeners: true,
    layout: MASCOT_LAYOUT,
    onLoad: () => {
      requestAnimationFrame(() => setIsReady(true));
    },
    onLoadError: () => {
      onError?.();
    },
  });

  const moodInput = useStateMachineInput(
    rive,
    sm,
    inputs.moodIndex,
    getMoodIndex(mood)
  );
  const lookXInput = useStateMachineInput(rive, sm, inputs.lookX, 0);
  const lookYInput = useStateMachineInput(rive, sm, inputs.lookY, 0);
  const pokeTrigger = useStateMachineInput(rive, sm, inputs.poke);
  const rainInput = useStateMachineInput(rive, sm, inputs.isRaining, isRaining);
  const focusInput = useStateMachineInput(
    rive,
    sm,
    inputs.isFocusing,
    isFocusing
  );

  useEffect(() => {
    if (moodInput) moodInput.value = getMoodIndex(mood);
  }, [moodInput, mood]);

  useEffect(() => {
    if (rainInput) rainInput.value = isRaining;
  }, [rainInput, isRaining]);

  useEffect(() => {
    if (focusInput) focusInput.value = isFocusing;
  }, [focusInput, isFocusing]);

  useEffect(() => {
    if (pokeCount > prevPokeRef.current && pokeTrigger) {
      pokeTrigger.fire();
    }
    prevPokeRef.current = pokeCount;
  }, [pokeCount, pokeTrigger]);

  // Eye-tracking lookX / lookY (-1..1) mapped cleanly to Rive inputs
  useEffect(() => {
    if (!lookXInput && !lookYInput) return;

    const onPointerMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const nx = Math.max(-1, Math.min(1, (e.clientX - cx) / 140));
      const ny = Math.max(-1, Math.min(1, (e.clientY - cy) / 140));
      if (lookXInput) lookXInput.value = nx;
      if (lookYInput) lookYInput.value = ny;
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", onPointerMove);
  }, [lookXInput, lookYInput]);

  useEffect(() => {
    return () => {
      try {
        rive?.cleanup();
      } catch {
        // Ignore teardown errors
      }
    };
  }, [rive]);

  return (
    <div
      ref={containerRef}
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `Lumo ekspresi ${mood}`}
      className={`shrink-0 bg-transparent select-none pointer-events-none ${className}`}
    >
      <RiveComponent
        className={`w-full h-full bg-transparent transition-opacity duration-300 ${
          isReady ? "opacity-100" : "opacity-0"
        }`}
      />
    </div>
  );
}
