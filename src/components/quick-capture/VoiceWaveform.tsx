"use client";

import { useEffect, useState } from "react";
import { computeSymmetricWaveHeights } from "@/lib/quick-capture-voice";

interface VoiceWaveformProps {
  isActive: boolean;
  isSpeaking?: boolean;
  pulseKey?: number;
  barCount?: number;
}

/**
 * Symmetrical center-out voice waveform driven purely by SpeechRecognition events.
 * Intentionally avoids opening a parallel getUserMedia() stream so Android Chrome
 * never steals microphone hardware away from SpeechRecognition.
 */
export function VoiceWaveform({
  isActive,
  isSpeaking = false,
  pulseKey = 0,
  barCount = 7,
}: VoiceWaveformProps) {
  const [phase, setPhase] = useState(0);
  const [prefersReduced, setPrefersReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReduced(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  useEffect(() => {
    if (!isActive || prefersReduced) {
      setPhase(0);
      return;
    }

    const timer = window.setInterval(() => {
      setPhase((prev) => prev + (isSpeaking ? 0.85 : 0.42));
    }, 95);

    return () => {
      window.clearInterval(timer);
    };
  }, [isActive, isSpeaking, prefersReduced]);

  // Subtle immediate bump whenever a speech/result event arrives
  useEffect(() => {
    if (!isActive || prefersReduced || pulseKey === 0) return;
    setPhase((prev) => prev + 0.9);
  }, [isActive, prefersReduced, pulseKey]);

  if (!isActive) return null;

  const heights = computeSymmetricWaveHeights({
    barCount,
    phase,
    isSpeaking,
    isReducedMotion: prefersReduced,
  });

  return (
    <div
      className="flex items-center justify-center gap-1.5 h-8"
      aria-hidden="true"
    >
      {heights.map((ratio, idx) => (
        <span
          key={idx}
          className={`w-1.5 rounded-full transition-[height,opacity] ${
            isSpeaking ? "bg-primary opacity-100" : "bg-primary/70 opacity-85"
          }`}
          style={{
            height: `${Math.round(ratio * 100)}%`,
            transitionDuration: prefersReduced ? "0ms" : "95ms",
          }}
        />
      ))}
    </div>
  );
}
