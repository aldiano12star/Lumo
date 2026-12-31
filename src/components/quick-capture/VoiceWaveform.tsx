"use client";

import { useEffect, useRef, useState } from "react";

interface VoiceWaveformProps {
  isActive: boolean;
  barCount?: number;
}

/**
 * Real-time Web Audio API voice waveform visualizer (0 external libraries).
 * Gracefully falls back to gentle CSS breathing bars if getUserMedia is denied
 * or conflicts with SpeechRecognition on mobile browsers.
 */
export function VoiceWaveform({ isActive, barCount = 7 }: VoiceWaveformProps) {
  const [levels, setLevels] = useState<number[]>(() =>
    Array.from({ length: barCount }, () => 0.22)
  );
  const [usingFallback, setUsingFallback] = useState(false);

  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    if (!isActive) {
      setUsingFallback(false);
      setLevels(Array.from({ length: barCount }, () => 0.22));
      return;
    }

    let cancelled = false;

    function cleanup() {
      if (rafRef.current !== null) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      if (ctxRef.current) {
        void ctxRef.current.close().catch(() => undefined);
        ctxRef.current = null;
      }
    }

    async function startVisualizer() {
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia ||
        typeof window === "undefined"
      ) {
        if (!cancelled) setUsingFallback(true);
        return;
      }

      const AudioCtx =
        window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;

      if (!AudioCtx) {
        if (!cancelled) setUsingFallback(true);
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }

        const audioCtx = new AudioCtx();
        const source = audioCtx.createMediaStreamSource(stream);
        const analyser = audioCtx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        source.connect(analyser);

        streamRef.current = stream;
        ctxRef.current = audioCtx;
        setUsingFallback(false);

        const data = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          if (cancelled) return;
          analyser.getByteFrequencyData(data);

          const next: number[] = [];
          const step = Math.max(1, Math.floor(data.length / barCount));
          for (let i = 0; i < barCount; i++) {
            const val = data[i * step] ?? 0;
            next.push(Math.max(0.2, Math.min(1, val / 180)));
          }
          setLevels(next);
          rafRef.current = requestAnimationFrame(tick);
        };

        rafRef.current = requestAnimationFrame(tick);
      } catch {
        // Non-blocking fallback (e.g. Android mic contention with SpeechRecognition)
        if (!cancelled) setUsingFallback(true);
      }
    }

    void startVisualizer();

    return () => {
      cancelled = true;
      cleanup();
    };
  }, [isActive, barCount]);

  if (!isActive) return null;

  return (
    <div
      className="flex items-center justify-center gap-1 h-7"
      aria-hidden="true"
    >
      {Array.from({ length: barCount }).map((_, idx) => {
        const hPct = Math.round((levels[idx] ?? 0.25) * 100);
        return (
          <span
            key={idx}
            className={`w-1 rounded-full bg-primary transition-[height] duration-75 ${
              usingFallback ? "motion-safe:animate-pulse" : ""
            }`}
            style={{
              height: usingFallback
                ? `${35 + ((idx % 3) + 1) * 20}%`
                : `${Math.max(20, hPct)}%`,
              animationDelay: usingFallback ? `${idx * 90}ms` : undefined,
            }}
          />
        );
      })}
    </div>
  );
}
