"use client";

import { useEffect, useRef } from "react";
import {
  computeEyeOffset,
  type MascotAccessory,
  type MascotMood,
} from "@/lib/lumo-mascot";

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface LumoCanvasMascotProps {
  mood: MascotMood;
  accessory: MascotAccessory;
  size?: number;
  pokeCount?: number;
  className?: string;
  ariaLabel?: string;
}

const TAU = Math.PI * 2;

function drawRoundedPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number
) {
  // Cute Lumo wisp/ghost body: smooth dome top + 3 organic scalloped hem waves
  const topY = cy - ry;
  const bottomY = cy + ry * 0.88;
  const leftX = cx - rx;
  const rightX = cx + rx;

  ctx.beginPath();
  ctx.moveTo(leftX, cy + ry * 0.08);
  ctx.bezierCurveTo(leftX, topY - ry * 0.06, cx - rx * 0.56, topY, cx, topY);
  ctx.bezierCurveTo(cx + rx * 0.56, topY, rightX, topY - ry * 0.06, rightX, cy + ry * 0.08);
  ctx.lineTo(rightX, bottomY - 4);

  // Scalloped hem right -> left (3 soft rounded waves)
  ctx.quadraticCurveTo(rightX - rx * 0.14, bottomY + 12, cx + rx * 0.5, bottomY - 1);
  ctx.quadraticCurveTo(cx + rx * 0.25, bottomY - 11, cx, bottomY + 3);
  ctx.quadraticCurveTo(cx - rx * 0.25, bottomY - 11, cx - rx * 0.5, bottomY - 1);
  ctx.quadraticCurveTo(leftX + rx * 0.14, bottomY + 12, leftX, bottomY - 4);
  ctx.closePath();
}

function drawAccessory(
  ctx: CanvasRenderingContext2D,
  accessory: MascotAccessory,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  timeSec: number
) {
  if (accessory === "none") return;

  ctx.save();

  if (accessory === "glasses") {
    const eyeY = cy - ry * 0.08;
    const eyeOffset = rx * 0.34;
    const r = rx * 0.24;
    ctx.strokeStyle = "#4A372B";
    ctx.lineWidth = 2.6;
    ctx.fillStyle = "rgba(255, 251, 244, 0.22)";

    // Left & right frames
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, r, 0, TAU);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx + eyeOffset, eyeY, r, 0, TAU);
    ctx.fill();
    ctx.stroke();

    // Bridge
    ctx.beginPath();
    ctx.moveTo(cx - eyeOffset + r, eyeY);
    ctx.quadraticCurveTo(cx, eyeY - 3.5, cx + eyeOffset - r, eyeY);
    ctx.stroke();

    // Subtle lens glint
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx - eyeOffset, eyeY, r * 0.68, -2.5, -1.7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx + eyeOffset, eyeY, r * 0.68, -2.5, -1.7);
    ctx.stroke();
  }

  if (accessory === "crown") {
    const crownY = cy - ry - 1;
    const tilt = Math.sin(timeSec * 2.2) * 0.04;
    ctx.translate(cx, crownY);
    ctx.rotate(tilt);

    const grad = ctx.createLinearGradient(0, -14, 0, 4);
    grad.addColorStop(0, "#FFE49E");
    grad.addColorStop(1, "#D98A2B");

    ctx.fillStyle = grad;
    ctx.strokeStyle = "#9C5A1E";
    ctx.lineWidth = 1.5;
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.lineTo(-16, -10);
    ctx.lineTo(-6, -4);
    ctx.lineTo(0, -14);
    ctx.lineTo(6, -4);
    ctx.lineTo(16, -10);
    ctx.lineTo(14, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Terracotta center gem
    ctx.fillStyle = "#D86A4C";
    ctx.beginPath();
    ctx.arc(0, -2.5, 2.3, 0, TAU);
    ctx.fill();
  }

  if (accessory === "sleepCap") {
    ctx.translate(cx + 2, cy - ry + 6);
    ctx.rotate(-0.18);

    const capGrad = ctx.createLinearGradient(-16, -24, 18, 0);
    capGrad.addColorStop(0, "#7E8E9E");
    capGrad.addColorStop(1, "#4F5D6B");

    ctx.fillStyle = capGrad;
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.quadraticCurveTo(-8, -26, 20, -20);
    ctx.quadraticCurveTo(10, -8, 22, 2);
    ctx.closePath();
    ctx.fill();

    // Cream rim band
    ctx.fillStyle = "#FFF4E3";
    ctx.beginPath();
    ctx.ellipse(0, 1, 23, 5.5, 0, 0, TAU);
    ctx.fill();

    // Soft pom-pom
    ctx.fillStyle = "#FFF8ED";
    ctx.beginPath();
    ctx.arc(22, -19, 5.2, 0, TAU);
    ctx.fill();
  }

  if (accessory === "umbrella") {
    // Mini tilted terracotta umbrella held cleanly beside/above head
    const sway = Math.sin(timeSec * 2.1) * 0.04;
    ctx.translate(cx + rx * 0.72, cy - ry * 0.52);
    ctx.rotate(0.24 + sway);

    // Handle stick
    ctx.strokeStyle = "#6E4B35";
    ctx.lineWidth = 2.6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 24);
    ctx.arc(-3.5, 24, 3.5, 0, Math.PI, false);
    ctx.stroke();

    // Dome canopy
    const uGrad = ctx.createLinearGradient(0, -28, 0, -6);
    uGrad.addColorStop(0, "#EE957D");
    uGrad.addColorStop(1, "#C85A3E");
    ctx.fillStyle = uGrad;
    ctx.beginPath();
    ctx.arc(0, -6, 22, Math.PI, 0, false);
    ctx.quadraticCurveTo(11, -12, 0, -6);
    ctx.quadraticCurveTo(-11, -12, -22, -6);
    ctx.closePath();
    ctx.fill();

    // Little tip finial
    ctx.fillStyle = "#F0A848";
    ctx.beginPath();
    ctx.arc(0, -29.5, 2.3, 0, TAU);
    ctx.fill();
  }

  ctx.restore();
}

export function LumoCanvasMascot({
  mood,
  accessory,
  size = 76,
  pokeCount = 0,
  className = "",
  ariaLabel,
}: LumoCanvasMascotProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const moodRef = useRef<MascotMood>(mood);
  const accessoryRef = useRef<MascotAccessory>(accessory);
  const pokeTimeRef = useRef<number>(-10);
  const prevPokeRef = useRef<number>(pokeCount);
  const particlesRef = useRef<Particle[]>([]);
  const drawStaticRef = useRef<(() => void) | null>(null);

  // Smooth eye-tracking refs
  const targetLookRef = useRef({ x: 0, y: 0 });
  const currentLookRef = useRef({ x: 0, y: 0 });
  const lastPointerAtRef = useRef<number>(0);

  // Sync latest mood/accessory without recreating animation loop
  useEffect(() => {
    moodRef.current = mood;
    drawStaticRef.current?.();
  }, [mood]);

  useEffect(() => {
    accessoryRef.current = accessory;
    drawStaticRef.current?.();
  }, [accessory]);

  // Trigger squash/stretch bounce + warm soft particles on poke
  useEffect(() => {
    if (pokeCount > prevPokeRef.current) {
      pokeTimeRef.current = performance.now() / 1000;
      const palette = ["#F0A848", "#E58267", "#FFE4A3", "#FFFBF4"];
      const burst: Particle[] = [];
      for (let i = 0; i < 6; i++) {
        const angle = (TAU / 6) * i - Math.PI / 2 + (Math.random() - 0.5) * 0.35;
        const speed = 28 + Math.random() * 26;
        burst.push({
          x: 60 + Math.cos(angle) * 20,
          y: 52 + Math.sin(angle) * 18,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 12,
          life: 0,
          maxLife: 0.55 + Math.random() * 0.2,
          size: 2.6 + Math.random() * 2.2,
          color: palette[i % palette.length],
        });
      }
      particlesRef.current = [...particlesRef.current.slice(-12), ...burst];
    }
    prevPokeRef.current = pokeCount;
  }, [pokeCount]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    const logical = 120; // internal coordinate space matches previous 120x120 feel
    canvas.width = Math.round(logical * dpr);
    canvas.height = Math.round(logical * dpr);

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

    let rafId: number | null = null;
    let isVisible = true;
    let isDocHidden = typeof document !== "undefined" ? document.hidden : false;
    let lastFrameTime = performance.now() / 1000;

    // Natural randomized blinking state
    let nextBlinkAt = lastFrameTime + 2.8 + Math.random() * 2.5;
    let blinkStartAt = -10;

    const handlePointerMove = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const center = {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
      targetLookRef.current = computeEyeOffset(
        { x: clientX, y: clientY },
        center,
        3.4
      );
      lastPointerAtRef.current = performance.now();
    };

    const onPointerMove = (e: PointerEvent) => {
      handlePointerMove(e.clientX, e.clientY);
    };

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) handlePointerMove(t.clientX, t.clientY);
    };

    function drawFrame(nowSec: number, dt: number) {
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, logical, logical);

      const m = moodRef.current;
      const acc = accessoryRef.current;

      // Return eyes smoothly to center after 3s idle
      if (performance.now() - lastPointerAtRef.current > 3000) {
        targetLookRef.current = { x: 0, y: 0 };
      }
      const lerpAlpha = prefersReduced ? 1 : Math.min(1, dt * 8.5);
      currentLookRef.current.x +=
        (targetLookRef.current.x - currentLookRef.current.x) * lerpAlpha;
      currentLookRef.current.y +=
        (targetLookRef.current.y - currentLookRef.current.y) * lerpAlpha;

      // Idle breathing & float
      const floatY = prefersReduced ? 0 : Math.sin(nowSec * 2.1) * 3.4;
      const breathe = prefersReduced ? 1 : 1 + Math.sin(nowSec * 2.1 + 0.5) * 0.025;

      // Poke squash & stretch spring
      const pokeElapsed = nowSec - pokeTimeRef.current;
      let pokeScaleX = 1;
      let pokeScaleY = 1;
      let pokeOffsetY = 0;
      if (!prefersReduced && pokeElapsed >= 0 && pokeElapsed < 0.52) {
        const t = pokeElapsed / 0.52;
        const decay = Math.exp(-t * 5.2);
        const wave = Math.sin(t * Math.PI * 3.4);
        pokeScaleX = 1 + wave * 0.16 * decay;
        pokeScaleY = 1 - wave * 0.16 * decay;
        pokeOffsetY = -Math.sin(t * Math.PI) * 11;
      }

      // Natural blinking (~140ms)
      let blinkFactor = 1;
      if (!prefersReduced) {
        if (nowSec >= nextBlinkAt) {
          blinkStartAt = nowSec;
          nextBlinkAt = nowSec + 2.8 + Math.random() * 2.7;
        }
        const blinkElapsed = nowSec - blinkStartAt;
        if (blinkElapsed >= 0 && blinkElapsed < 0.14) {
          const p = blinkElapsed / 0.14;
          blinkFactor = Math.max(0.08, Math.abs(Math.cos(p * Math.PI)));
        }
      }

      const cx = 60;
      const groundY = 104;
      const bodyCy = 60 + floatY + pokeOffsetY;

      // 1. Soft Ground Shadow
      const shadowScale = Math.max(0.65, 1 - (Math.abs(pokeOffsetY) + Math.max(0, -floatY)) * 0.025);
      ctx.save();
      ctx.fillStyle = "rgba(133, 120, 110, 0.2)";
      ctx.beginPath();
      ctx.ellipse(cx, groundY, 22 * shadowScale, 4.2 * shadowScale, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      // 2. Soft Radial Aura Glow behind Lumo
      const auraGrad = ctx.createRadialGradient(cx, bodyCy + 2, 8, cx, bodyCy + 2, 48);
      auraGrad.addColorStop(0, m === "excited" ? "rgba(240, 168, 72, 0.42)" : "rgba(246, 178, 107, 0.3)");
      auraGrad.addColorStop(1, "rgba(229, 130, 103, 0)");
      ctx.fillStyle = auraGrad;
      ctx.beginPath();
      ctx.arc(cx, bodyCy + 2, 48, 0, TAU);
      ctx.fill();

      // 3. Body Transform Group (pivoted at bottom hem)
      ctx.save();
      ctx.translate(cx, bodyCy + 26);
      ctx.scale(breathe * pokeScaleX, (1 / Math.sqrt(breathe)) * pokeScaleY);
      ctx.translate(-cx, -(bodyCy + 26));

      // Floating light spark orb on top (hidden when wearing sleepCap/crown so it stays clean)
      if (acc !== "sleepCap" && acc !== "crown") {
        const sparkY = bodyCy - 40 + (prefersReduced ? 0 : Math.sin(nowSec * 3.1) * 1.4);
        const sGlow = ctx.createRadialGradient(cx, sparkY, 1, cx, sparkY, 10);
        sGlow.addColorStop(0, "rgba(255, 232, 166, 0.95)");
        sGlow.addColorStop(0.5, "rgba(240, 168, 72, 0.4)");
        sGlow.addColorStop(1, "rgba(240, 168, 72, 0)");
        ctx.fillStyle = sGlow;
        ctx.beginPath();
        ctx.arc(cx, sparkY, 10, 0, TAU);
        ctx.fill();

        ctx.fillStyle = "#F0A848";
        ctx.beginPath();
        ctx.arc(cx, sparkY, 4.1, 0, TAU);
        ctx.fill();
      }

      // Cute floating side arms
      const armLift =
        m === "excited"
          ? -10 + (prefersReduced ? 0 : Math.sin(nowSec * 6) * 2.5)
          : m === "happy"
          ? -4
          : 2;
      const armRot = m === "excited" ? -0.55 : m === "happy" ? -0.2 : 0.25;

      ctx.save();
      ctx.translate(cx - 30, bodyCy + 4 + armLift);
      ctx.rotate(armRot);
      ctx.fillStyle = "#F6D1B1";
      ctx.strokeStyle = "rgba(216, 106, 76, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.2, 5.2, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(cx + 30, bodyCy + 4 + armLift);
      ctx.rotate(-armRot);
      ctx.fillStyle = "#F6D1B1";
      ctx.strokeStyle = "rgba(216, 106, 76, 0.24)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.2, 5.2, 0, 0, TAU);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      // Main Wisp Body with warm vertical gradient
      const rx = 31;
      const ry = 31;
      drawRoundedPath(ctx, cx, bodyCy, rx, ry);
      const bodyGrad = ctx.createLinearGradient(cx, bodyCy - ry, cx, bodyCy + ry);
      bodyGrad.addColorStop(0, "#FFF9EE");
      bodyGrad.addColorStop(0.56, "#F8DAC0");
      bodyGrad.addColorStop(1, "#EC9B80");
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = "rgba(216, 106, 76, 0.24)";
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Glossy forehead highlight
      ctx.save();
      ctx.translate(cx - 12, bodyCy - 17);
      ctx.rotate(-0.42);
      ctx.fillStyle = "rgba(255, 251, 244, 0.72)";
      ctx.beginPath();
      ctx.ellipse(0, 0, 8.5, 4, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      // Rosy terracotta cheeks
      const cheekAlpha = m === "happy" || m === "excited" || m === "proud" ? 0.56 : 0.34;
      const cheekRx = m === "excited" ? 7.2 : 5.8;
      ctx.fillStyle = `rgba(216, 106, 76, ${cheekAlpha})`;
      ctx.beginPath();
      ctx.ellipse(cx - 18.5, bodyCy + 6, cheekRx, 3.6, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(cx + 18.5, bodyCy + 6, cheekRx, 3.6, 0, 0, TAU);
      ctx.fill();

      // Eyes & Mouth per mood (with smooth eye-tracking pupils!)
      const eyeY = bodyCy - 2.5;
      const eyeL = cx - 10.5;
      const eyeR = cx + 10.5;
      const lookX = currentLookRef.current.x;
      const lookY = currentLookRef.current.y;

      ctx.strokeStyle = "#241E1A";
      ctx.fillStyle = "#241E1A";
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      if (m === "excited") {
        // Joyful arched eyes
        ctx.lineWidth = 3.1;
        ctx.beginPath();
        ctx.moveTo(eyeL - 6, eyeY + 1);
        ctx.quadraticCurveTo(eyeL, eyeY - 7, eyeL + 6, eyeY + 1);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(eyeR - 6, eyeY + 1);
        ctx.quadraticCurveTo(eyeR, eyeY - 7, eyeR + 6, eyeY + 1);
        ctx.stroke();

        // Big open smile
        ctx.fillStyle = "#D86A4C";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(cx - 8, bodyCy + 6);
        ctx.quadraticCurveTo(cx, bodyCy + 17, cx + 8, bodyCy + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else if (m === "sleepy") {
        // Cozy drooping closed eyes
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(eyeL - 5.5, eyeY);
        ctx.quadraticCurveTo(eyeL, eyeY + 4.5, eyeL + 5.5, eyeY);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(eyeR - 5.5, eyeY);
        ctx.quadraticCurveTo(eyeR, eyeY + 4.5, eyeR + 5.5, eyeY);
        ctx.stroke();

        // Tiny sleepy "o" mouth
        ctx.beginPath();
        ctx.arc(cx, bodyCy + 10, 2.5, 0, TAU);
        ctx.fill();

        // Floating gentle zZz
        if (!prefersReduced) {
          const zPhase = (nowSec * 0.55) % 1;
          const isDark = document.documentElement.classList.contains("dark");
          ctx.save();
          ctx.globalAlpha = Math.sin(zPhase * Math.PI);
          ctx.fillStyle = isDark ? "#B8AAA0" : "#706359";
          ctx.font = "700 10px sans-serif";
          ctx.fillText("zZ", cx + 26, bodyCy - 20 - zPhase * 12);
          ctx.restore();
        }
      } else {
        // Expressive tracking eyes (calm, happy, proud, focus)
        if (m === "focus") {
          ctx.lineWidth = 2.3;
          ctx.beginPath();
          ctx.moveTo(eyeL - 5.5, eyeY - 9.5);
          ctx.lineTo(eyeL + 4.5, eyeY - 7);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(eyeR + 5.5, eyeY - 9.5);
          ctx.lineTo(eyeR - 4.5, eyeY - 7);
          ctx.stroke();
        }

        const eyeRadius = m === "happy" ? 4.4 : 4.2;
        for (const ex of [eyeL, eyeR]) {
          ctx.save();
          ctx.translate(ex + lookX, eyeY + lookY);
          ctx.scale(1, blinkFactor);
          ctx.fillStyle = "#241E1A";
          ctx.beginPath();
          ctx.arc(0, 0, eyeRadius, 0, TAU);
          ctx.fill();

          if (blinkFactor > 0.35) {
            ctx.fillStyle = "#FFFBF4";
            ctx.beginPath();
            ctx.arc(-1.2, -1.4, 1.35, 0, TAU);
            ctx.fill();
          }
          ctx.restore();
        }

        // Mouths
        ctx.lineWidth = 2.6;
        if (m === "happy") {
          ctx.beginPath();
          ctx.moveTo(cx - 7, bodyCy + 7);
          ctx.quadraticCurveTo(cx, bodyCy + 14.5, cx + 7, bodyCy + 7);
          ctx.stroke();
        } else if (m === "proud") {
          ctx.beginPath();
          ctx.moveTo(cx - 7.5, bodyCy + 8);
          ctx.quadraticCurveTo(cx + 1, bodyCy + 13.5, cx + 8, bodyCy + 6.5);
          ctx.stroke();
        } else if (m === "focus") {
          ctx.beginPath();
          ctx.moveTo(cx - 5.5, bodyCy + 9);
          ctx.lineTo(cx + 5.5, bodyCy + 9);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(cx - 5.5, bodyCy + 7.5);
          ctx.quadraticCurveTo(cx, bodyCy + 12.5, cx + 5.5, bodyCy + 7.5);
          ctx.stroke();
        }
      }

      // 4. Accessory layer (glasses, umbrella, crown, sleepCap)
      drawAccessory(ctx, acc, cx, bodyCy, rx, ry, nowSec);

      ctx.restore();

      // 5. Soft poke burst particles (floating warm orbs)
      if (!prefersReduced && particlesRef.current.length > 0) {
        const nextParticles: Particle[] = [];
        for (const p of particlesRef.current) {
          p.life += dt;
          if (p.life >= p.maxLife) continue;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 45 * dt;
          const alpha = 1 - p.life / p.maxLife;
          ctx.save();
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.6 + alpha * 0.4), 0, TAU);
          ctx.fill();
          ctx.restore();
          nextParticles.push(p);
        }
        particlesRef.current = nextParticles;
      }

      ctx.restore();
    }

    const tick = () => {
      rafId = null;
      if (isDocHidden || !isVisible) return;
      const nowSec = performance.now() / 1000;
      const dt = Math.min(0.05, Math.max(0.001, nowSec - lastFrameTime));
      lastFrameTime = nowSec;
      drawFrame(nowSec, dt);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReduced) {
        drawFrame(performance.now() / 1000, 0.016);
        return;
      }
      if (rafId === null && !isDocHidden && isVisible) {
        lastFrameTime = performance.now() / 1000;
        rafId = requestAnimationFrame(tick);
      }
    };

    const stopLoop = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
    };

    const onVisibilityChange = () => {
      isDocHidden = document.hidden;
      if (isDocHidden) stopLoop();
      else startLoop();
    };

    const observer =
      typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(
            (entries) => {
              const entry = entries[0];
              isVisible = Boolean(entry?.isIntersecting);
              if (isVisible && !isDocHidden) startLoop();
              else stopLoop();
            },
            { threshold: 0.05 }
          )
        : null;

    observer?.observe(canvas);
    document.addEventListener("visibilitychange", onVisibilityChange);
    if (!prefersReduced) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("touchstart", onTouchStart, { passive: true });
    }

    drawStaticRef.current = prefersReduced
      ? () => drawFrame(performance.now() / 1000, 0.016)
      : null;

    // Draw initial crisp frame immediately
    drawFrame(performance.now() / 1000, 0.016);
    startLoop();

    return () => {
      drawStaticRef.current = null;
      stopLoop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchstart", onTouchStart);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      width={120}
      height={120}
      style={{ width: size, height: size }}
      role="img"
      aria-label={ariaLabel ?? `Lumo ekspresi ${mood}`}
      className={`shrink-0 bg-transparent select-none ${className}`}
    />
  );
}
