"use client";

import { useEffect, useRef } from "react";
import Matter from "matter-js";
import {
  LIGHT_JAR_MAX_ORBS,
  ORB_CATEGORY_STYLES,
  type LightJarOrb,
} from "@/lib/lab-visuals";

export type GravityMode = "earth" | "moon" | "zero";

export interface LightJarPhysicsCanvasProps {
  initialOrbs: LightJarOrb[];
  gravityMode: GravityMode;
  dropToken: number;
  shakeToken: number;
  resetToken: number;
  forceMotion: boolean;
  onBounceSfx?: () => void;
  onOrbCountChange?: (activeCount: number, testCount: number) => void;
}

interface OrbBodyMeta {
  orb: LightJarOrb;
  radius: number;
  createdOrder: number;
}

const LOGICAL_W = 320;
const LOGICAL_H = 300;
const WALL_T = 60;

// Inner glass silhouette bounds (matches visual drawing 1:1)
const JAR_LEFT = 54;
const JAR_RIGHT = 266;
const JAR_BOTTOM = 266;
const JAR_NECK_TOP = 36;
const JAR_SHOULDER_Y = 74;
const JAR_NECK_LEFT = 104;
const JAR_NECK_RIGHT = 216;

const TEST_ORB_PALETTE = [
  ORB_CATEGORY_STYLES.general,
  ORB_CATEGORY_STYLES.spiritual,
  ORB_CATEGORY_STYLES.study,
  ORB_CATEGORY_STYLES.health,
  ORB_CATEGORY_STYLES.finance,
];

function drawGlassJarBackground(
  ctx: CanvasRenderingContext2D,
  isDark: boolean,
  shakeX: number
) {
  ctx.save();
  ctx.translate(shakeX, 0);

  // Subtle shelf shadow beneath jar
  ctx.fillStyle = isDark
    ? "rgba(0, 0, 0, 0.35)"
    : "rgba(92, 81, 73, 0.14)";
  ctx.beginPath();
  ctx.ellipse(160, 276, 86, 8.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Jar inner translucent silhouette path
  ctx.beginPath();
  ctx.moveTo(JAR_NECK_LEFT, JAR_NECK_TOP);
  ctx.lineTo(JAR_NECK_RIGHT, JAR_NECK_TOP);
  ctx.lineTo(JAR_NECK_RIGHT, 52);
  ctx.quadraticCurveTo(JAR_NECK_RIGHT + 4, 62, JAR_RIGHT - 16, JAR_SHOULDER_Y);
  ctx.quadraticCurveTo(JAR_RIGHT, 84, JAR_RIGHT, 108);
  ctx.lineTo(JAR_RIGHT, JAR_BOTTOM - 26);
  ctx.quadraticCurveTo(JAR_RIGHT, JAR_BOTTOM, JAR_RIGHT - 28, JAR_BOTTOM);
  ctx.lineTo(JAR_LEFT + 28, JAR_BOTTOM);
  ctx.quadraticCurveTo(JAR_LEFT, JAR_BOTTOM, JAR_LEFT, JAR_BOTTOM - 26);
  ctx.lineTo(JAR_LEFT, 108);
  ctx.quadraticCurveTo(JAR_LEFT, 84, JAR_LEFT + 16, JAR_SHOULDER_Y);
  ctx.quadraticCurveTo(JAR_NECK_LEFT - 4, 62, JAR_NECK_LEFT, 52);
  ctx.closePath();

  const fillGrad = ctx.createLinearGradient(JAR_LEFT, 36, JAR_RIGHT, JAR_BOTTOM);
  if (isDark) {
    fillGrad.addColorStop(0, "rgba(239, 234, 225, 0.08)");
    fillGrad.addColorStop(0.5, "rgba(38, 43, 36, 0.45)");
    fillGrad.addColorStop(1, "rgba(229, 130, 103, 0.07)");
  } else {
    fillGrad.addColorStop(0, "rgba(255, 251, 244, 0.78)");
    fillGrad.addColorStop(0.55, "rgba(244, 237, 226, 0.35)");
    fillGrad.addColorStop(1, "rgba(222, 210, 194, 0.42)");
  }
  ctx.fillStyle = fillGrad;
  ctx.fill();

  // Base thick glass bottom curve
  ctx.fillStyle = isDark
    ? "rgba(239, 234, 225, 0.06)"
    : "rgba(255, 251, 244, 0.55)";
  ctx.beginPath();
  ctx.ellipse(160, JAR_BOTTOM - 10, 82, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Cork / walnut stopper lid
  const corkGrad = ctx.createLinearGradient(104, 14, 216, 36);
  corkGrad.addColorStop(0, "#C9966B");
  corkGrad.addColorStop(0.5, "#B07C52");
  corkGrad.addColorStop(1, "#8C5F3B");
  ctx.fillStyle = corkGrad;
  ctx.beginPath();
  ctx.roundRect(104, 14, 112, 24, [8, 8, 4, 4]);
  ctx.fill();

  // Stopper rim shadow/texture
  ctx.strokeStyle = isDark
    ? "rgba(255, 244, 227, 0.16)"
    : "rgba(74, 48, 28, 0.2)";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(116, 22);
  ctx.lineTo(148, 22);
  ctx.moveTo(170, 27);
  ctx.lineTo(202, 27);
  ctx.stroke();

  ctx.restore();
}

function drawGlassJarForeground(
  ctx: CanvasRenderingContext2D,
  isDark: boolean,
  shakeX: number
) {
  ctx.save();
  ctx.translate(shakeX, 0);

  // Crisp outer glass stroke
  ctx.beginPath();
  ctx.moveTo(JAR_NECK_LEFT, JAR_NECK_TOP);
  ctx.lineTo(JAR_NECK_RIGHT, JAR_NECK_TOP);
  ctx.lineTo(JAR_NECK_RIGHT, 52);
  ctx.quadraticCurveTo(JAR_NECK_RIGHT + 4, 62, JAR_RIGHT - 16, JAR_SHOULDER_Y);
  ctx.quadraticCurveTo(JAR_RIGHT, 84, JAR_RIGHT, 108);
  ctx.lineTo(JAR_RIGHT, JAR_BOTTOM - 26);
  ctx.quadraticCurveTo(JAR_RIGHT, JAR_BOTTOM, JAR_RIGHT - 28, JAR_BOTTOM);
  ctx.lineTo(JAR_LEFT + 28, JAR_BOTTOM);
  ctx.quadraticCurveTo(JAR_LEFT, JAR_BOTTOM, JAR_LEFT, JAR_BOTTOM - 26);
  ctx.lineTo(JAR_LEFT, 108);
  ctx.quadraticCurveTo(JAR_LEFT, 84, JAR_LEFT + 16, JAR_SHOULDER_Y);
  ctx.quadraticCurveTo(JAR_NECK_LEFT - 4, 62, JAR_NECK_LEFT, 52);
  ctx.closePath();

  ctx.strokeStyle = isDark
    ? "rgba(239, 234, 225, 0.28)"
    : "rgba(92, 81, 73, 0.26)";
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Glass neck lip band
  ctx.fillStyle = isDark
    ? "rgba(239, 234, 225, 0.14)"
    : "rgba(255, 251, 244, 0.85)";
  ctx.strokeStyle = isDark
    ? "rgba(239, 234, 225, 0.26)"
    : "rgba(92, 81, 73, 0.2)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.roundRect(96, 33, 128, 10, 5);
  ctx.fill();
  ctx.stroke();

  // Left vertical glass specular highlight arc
  ctx.strokeStyle = isDark
    ? "rgba(255, 251, 244, 0.22)"
    : "rgba(255, 255, 255, 0.72)";
  ctx.lineWidth = 4;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(JAR_LEFT + 14, 102);
  ctx.quadraticCurveTo(JAR_LEFT + 12, 165, JAR_LEFT + 14, 232);
  ctx.stroke();

  // Secondary short right specular highlight
  ctx.strokeStyle = isDark
    ? "rgba(255, 251, 244, 0.11)"
    : "rgba(255, 255, 255, 0.45)";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(JAR_RIGHT - 13, 114);
  ctx.lineTo(JAR_RIGHT - 13, 156);
  ctx.stroke();

  ctx.restore();
}

function drawOrb(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  orb: LightJarOrb,
  r: number,
  isDark: boolean,
  pulse: number
) {
  // Soft outer luminous halo (stronger for today's orbs)
  const haloR = r * (orb.isToday ? 2.05 + pulse * 0.22 : 1.55);
  const halo = ctx.createRadialGradient(x, y, r * 0.35, x, y, haloR);
  halo.addColorStop(0, orb.glowColor);
  halo.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(x, y, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Spherical gradient body
  const sphere = ctx.createRadialGradient(
    x - r * 0.32,
    y - r * 0.34,
    r * 0.12,
    x,
    y,
    r
  );
  sphere.addColorStop(0, "#FFFDF7");
  sphere.addColorStop(0.32, orb.color);
  sphere.addColorStop(1, isDark ? "rgba(32, 26, 22, 0.65)" : orb.color);

  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  // Delicate luminous rim
  ctx.strokeStyle = orb.isToday
    ? "rgba(255, 251, 244, 0.9)"
    : "rgba(255, 251, 244, 0.45)";
  ctx.lineWidth = orb.isToday ? 1.5 : 0.9;
  ctx.stroke();

  // Crisp top-left specular gleam
  ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
  ctx.beginPath();
  ctx.ellipse(
    x - r * 0.3,
    y - r * 0.34,
    r * 0.24,
    r * 0.15,
    -0.55,
    0,
    Math.PI * 2
  );
  ctx.fill();
}

export default function LightJarPhysicsCanvas({
  initialOrbs,
  gravityMode,
  dropToken,
  shakeToken,
  resetToken,
  forceMotion,
  onBounceSfx,
  onOrbCountChange,
}: LightJarPhysicsCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const initialOrbsRef = useRef(initialOrbs);
  const onBounceRef = useRef(onBounceSfx);
  const onCountRef = useRef(onOrbCountChange);
  const gravityRef = useRef<GravityMode>(gravityMode);

  const engineRef = useRef<Matter.Engine | null>(null);
  const bodyMetaMapRef = useRef<Map<number, OrbBodyMeta>>(new Map());
  const orderSeqRef = useRef(0);
  const shakeAnimRef = useRef(0);
  const lastBounceRef = useRef(0);
  const prevTokensRef = useRef({
    drop: dropToken,
    shake: shakeToken,
    reset: resetToken,
  });

  useEffect(() => {
    initialOrbsRef.current = initialOrbs;
  }, [initialOrbs]);

  useEffect(() => {
    onBounceRef.current = onBounceSfx;
  }, [onBounceSfx]);

  useEffect(() => {
    onCountRef.current = onOrbCountChange;
  }, [onOrbCountChange]);

  useEffect(() => {
    gravityRef.current = gravityMode;
    const engine = engineRef.current;
    if (!engine) return;
    engine.gravity.y =
      gravityMode === "earth" ? 0.95 : gravityMode === "moon" ? 0.28 : 0;
  }, [gravityMode]);

  // Spawn helper accessible from token effects
  const syncOrbCount = () => {
    let testCount = 0;
    bodyMetaMapRef.current.forEach((m) => {
      if (m.orb.isTest) testCount += 1;
    });
    onCountRef.current?.(bodyMetaMapRef.current.size, testCount);
  };

  // Main Matter.js lifecycle + Canvas 2D HiDPI render loop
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
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches &&
      !forceMotion;

    const engine = Matter.Engine.create({
      positionIterations: 8,
      velocityIterations: 6,
    });
    engine.gravity.x = 0;
    engine.gravity.y =
      gravityRef.current === "earth"
        ? 0.95
        : gravityRef.current === "moon"
        ? 0.28
        : 0;
    engineRef.current = engine;

    const metaMap = new Map<number, OrbBodyMeta>();
    bodyMetaMapRef.current = metaMap;

    // Static jar walls (thick so high-velocity throws never tunnel)
    const walls = [
      // Bottom floor
      Matter.Bodies.rectangle(
        160,
        JAR_BOTTOM + WALL_T / 2 - 2,
        JAR_RIGHT - JAR_LEFT + WALL_T,
        WALL_T,
        { isStatic: true, friction: 0.4, restitution: 0.55 }
      ),
      // Left wall
      Matter.Bodies.rectangle(
        JAR_LEFT - WALL_T / 2 + 2,
        170,
        WALL_T,
        240,
        { isStatic: true, friction: 0.25, restitution: 0.65 }
      ),
      // Right wall
      Matter.Bodies.rectangle(
        JAR_RIGHT + WALL_T / 2 - 2,
        170,
        WALL_T,
        240,
        { isStatic: true, friction: 0.25, restitution: 0.65 }
      ),
      // Top ceiling at cork stopper
      Matter.Bodies.rectangle(160, JAR_NECK_TOP - WALL_T / 2 + 4, 220, WALL_T, {
        isStatic: true,
        friction: 0.2,
        restitution: 0.55,
      }),
      // Left shoulder slope
      Matter.Bodies.rectangle(76, 52, 74, 22, {
        isStatic: true,
        angle: -0.56,
        restitution: 0.6,
      }),
      // Right shoulder slope
      Matter.Bodies.rectangle(244, 52, 74, 22, {
        isStatic: true,
        angle: 0.56,
        restitution: 0.6,
      }),
    ];
    Matter.Composite.add(engine.world, walls);

    const addOrbBody = (
      orb: LightJarOrb,
      x: number,
      y: number,
      vx = 0,
      vy = 0
    ) => {
      // Enforce safe 48 orb cap by removing oldest test orb (or oldest orb)
      if (metaMap.size >= LIGHT_JAR_MAX_ORBS) {
        let candidateId: number | null = null;
        let candidateOrder = Number.POSITIVE_INFINITY;

        // First look for oldest test orb
        metaMap.forEach((meta, bodyId) => {
          if (meta.orb.isTest && meta.createdOrder < candidateOrder) {
            candidateOrder = meta.createdOrder;
            candidateId = bodyId;
          }
        });
        // Fallback: oldest orb overall
        if (candidateId === null) {
          metaMap.forEach((meta, bodyId) => {
            if (meta.createdOrder < candidateOrder) {
              candidateOrder = meta.createdOrder;
              candidateId = bodyId;
            }
          });
        }
        if (candidateId !== null) {
          const oldBody = Matter.Composite.get(
            engine.world,
            candidateId,
            "body"
          ) as Matter.Body | null;
          if (oldBody) Matter.Composite.remove(engine.world, oldBody);
          metaMap.delete(candidateId);
        }
      }

      const body = Matter.Bodies.circle(x, y, orb.radius, {
        restitution: 0.62,
        friction: 0.08,
        frictionAir: 0.012,
        density: 0.0022,
      });
      Matter.Body.setVelocity(body, { x: vx, y: vy });
      Matter.Composite.add(engine.world, body);
      orderSeqRef.current += 1;
      metaMap.set(body.id, {
        orb,
        radius: orb.radius,
        createdOrder: orderSeqRef.current,
      });
    };

    const seedAllOrbs = (orbs: LightJarOrb[]) => {
      // Remove existing non-static orb bodies
      metaMap.forEach((_, bodyId) => {
        const body = Matter.Composite.get(
          engine.world,
          bodyId,
          "body"
        ) as Matter.Body | null;
        if (body) Matter.Composite.remove(engine.world, body);
      });
      metaMap.clear();

      const cols = 6;
      const startX = JAR_LEFT + 30;
      const gapX = (JAR_RIGHT - JAR_LEFT - 60) / (cols - 1);

      orbs.slice(0, LIGHT_JAR_MAX_ORBS).forEach((orb, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const jitterX = ((idx * 17) % 11) - 5;
        const x = startX + col * gapX + (row % 2 === 0 ? jitterX * 0.6 : -jitterX * 0.5);
        const y = prefersReduced
          ? JAR_BOTTOM - 18 - row * 25
          : 92 + row * 24 + (col % 2) * 8;
        addOrbBody(
          orb,
          Math.max(JAR_LEFT + 18, Math.min(JAR_RIGHT - 18, x)),
          Math.max(76, Math.min(JAR_BOTTOM - 16, y)),
          0,
          0
        );
      });

      syncOrbCount();
    };

    seedAllOrbs(initialOrbsRef.current);

    // Subtle throttled bounce SFX
    const handleCollision = (event: Matter.IEventCollision<Matter.Engine>) => {
      const nowMs = performance.now();
      if (nowMs - lastBounceRef.current < 140) return;

      for (const pair of event.pairs) {
        const vx = pair.bodyA.velocity.x - pair.bodyB.velocity.x;
        const vy = pair.bodyA.velocity.y - pair.bodyB.velocity.y;
        const relSpeed = Math.hypot(vx, vy);
        if (relSpeed > 3.6) {
          lastBounceRef.current = nowMs;
          onBounceRef.current?.();
          break;
        }
      }
    };
    Matter.Events.on(engine, "collisionStart", handleCollision);

    // Pointer grab & throw state
    let grabbedBody: Matter.Body | null = null;
    let activePointerId: number | null = null;
    let lastPtrX = 0;
    let lastPtrY = 0;
    let lastPtrTime = 0;
    let estVx = 0;
    let estVy = 0;

    const toLogical = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W,
        y: ((clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H,
      };
    };

    const onPointerDown = (e: PointerEvent) => {
      if (prefersReduced) return;
      const pt = toLogical(e.clientX, e.clientY);
      let closest: Matter.Body | null = null;
      let bestDist = Number.POSITIVE_INFINITY;

      metaMap.forEach((meta, bodyId) => {
        const b = Matter.Composite.get(
          engine.world,
          bodyId,
          "body"
        ) as Matter.Body | null;
        if (!b) return;
        const dist = Math.hypot(pt.x - b.position.x, pt.y - b.position.y);
        if (dist <= meta.radius + 16 && dist < bestDist) {
          bestDist = dist;
          closest = b;
        }
      });

      if (!closest) return;
      grabbedBody = closest;
      activePointerId = e.pointerId;
      lastPtrX = pt.x;
      lastPtrY = pt.y;
      lastPtrTime = performance.now();
      estVx = 0;
      estVy = 0;
      canvas.setPointerCapture?.(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!grabbedBody || e.pointerId !== activePointerId) return;
      const pt = toLogical(e.clientX, e.clientY);
      const now = performance.now();
      const dt = Math.max(8, now - lastPtrTime);
      estVx = Math.max(-18, Math.min(18, ((pt.x - lastPtrX) / dt) * 16));
      estVy = Math.max(-18, Math.min(18, ((pt.y - lastPtrY) / dt) * 16));

      const clampedX = Math.max(JAR_LEFT + 14, Math.min(JAR_RIGHT - 14, pt.x));
      const clampedY = Math.max(JAR_NECK_TOP + 24, Math.min(JAR_BOTTOM - 16, pt.y));
      Matter.Body.setPosition(grabbedBody, { x: clampedX, y: clampedY });
      Matter.Body.setVelocity(grabbedBody, { x: 0, y: 0 });

      lastPtrX = clampedX;
      lastPtrY = clampedY;
      lastPtrTime = now;
    };

    const releasePointer = (e: PointerEvent) => {
      if (e.pointerId !== activePointerId) return;
      if (grabbedBody) {
        Matter.Body.setVelocity(grabbedBody, { x: estVx, y: estVy });
      }
      canvas.releasePointerCapture?.(e.pointerId);
      grabbedBody = null;
      activePointerId = null;
    };

    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerup", releasePointer);
    canvas.addEventListener("pointercancel", releasePointer);

    // Expose drop / shake / reset actions cleanly via engine ref helpers
    const internalActions = {
      dropTestOrb: () => {
        const idx = orderSeqRef.current % TEST_ORB_PALETTE.length;
        const style = TEST_ORB_PALETTE[idx];
        const orb: LightJarOrb = {
          id: `test-${Date.now()}-${orderSeqRef.current}`,
          label: "Bola Uji",
          categoryKey: style.key,
          color: style.color,
          glowColor: style.glowColor,
          radius: 12.2,
          isToday: true,
          isTest: true,
        };
        const spawnX = 160 + (Math.random() - 0.5) * 44;
        const spawnY = prefersReduced
          ? Math.max(90, JAR_BOTTOM - 22 - (metaMap.size % 6) * 18)
          : 58;
        addOrbBody(orb, spawnX, spawnY, (Math.random() - 0.5) * 2.5, 2.2);
        syncOrbCount();
        if (prefersReduced) renderScene(performance.now() / 1000);
      },
      shakeJar: () => {
        shakeAnimRef.current = 1;
        metaMap.forEach((_, bodyId) => {
          const b = Matter.Composite.get(
            engine.world,
            bodyId,
            "body"
          ) as Matter.Body | null;
          if (!b) return;
          Matter.Body.setVelocity(b, {
            x: (Math.random() - 0.5) * 14,
            y: -6 - Math.random() * 9,
          });
        });
      },
      resetOrbs: () => {
        seedAllOrbs(initialOrbsRef.current);
        if (prefersReduced) renderScene(performance.now() / 1000);
      },
    };
    (canvas as HTMLCanvasElement & { __lumoJar?: typeof internalActions }).__lumoJar =
      internalActions;

    function renderScene(nowSec: number) {
      if (!ctx) return;
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      const isDark = document.documentElement.classList.contains("dark");
      const shakeX =
        shakeAnimRef.current > 0.01
          ? Math.sin(nowSec * 52) * 7.5 * shakeAnimRef.current
          : 0;

      drawGlassJarBackground(ctx, isDark, shakeX);

      // Draw every active physics orb inside jar
      ctx.save();
      ctx.translate(shakeX, 0);
      const pulse = Math.sin(nowSec * 2.6) * 0.5 + 0.5;
      metaMap.forEach((meta, bodyId) => {
        const b = Matter.Composite.get(
          engine.world,
          bodyId,
          "body"
        ) as Matter.Body | null;
        if (!b) return;
        drawOrb(ctx, b.position.x, b.position.y, meta.orb, meta.radius, isDark, pulse);
      });

      // Empty state subtle floating prompt inside jar
      if (metaMap.size === 0) {
        ctx.fillStyle = isDark
          ? "rgba(239, 234, 225, 0.52)"
          : "rgba(92, 81, 73, 0.58)";
        ctx.font = "600 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Ketuk + Jatuhkan Bola", 160, 178);
      }
      ctx.restore();

      drawGlassJarForeground(ctx, isDark, shakeX);
      ctx.restore();
    }

    let rafId: number | null = null;
    let isVisible = true;
    let isDocHidden = typeof document !== "undefined" ? document.hidden : false;
    let lastTimeMs = performance.now();

    const tick = () => {
      rafId = null;
      if (isDocHidden || !isVisible || prefersReduced) return;

      const nowMs = performance.now();
      const dtMs = Math.min(32, Math.max(8, nowMs - lastTimeMs));
      lastTimeMs = nowMs;

      // Gentle firefly drift in zero-gravity mode
      if (gravityRef.current === "zero") {
        const t = nowMs / 1000;
        metaMap.forEach((meta, bodyId) => {
          if (grabbedBody && grabbedBody.id === bodyId) return;
          const b = Matter.Composite.get(
            engine.world,
            bodyId,
            "body"
          ) as Matter.Body | null;
          if (!b) return;
          const phase = meta.createdOrder * 1.7;
          Matter.Body.applyForce(b, b.position, {
            x: Math.sin(t * 0.9 + phase) * 0.000018,
            y: Math.cos(t * 0.75 + phase) * 0.000018,
          });
        });
      }

      // Decay jar visual shake
      if (shakeAnimRef.current > 0) {
        shakeAnimRef.current = Math.max(0, shakeAnimRef.current - dtMs * 0.0024);
      }

      Matter.Engine.update(engine, dtMs);
      renderScene(nowMs / 1000);
      rafId = requestAnimationFrame(tick);
    };

    const startLoop = () => {
      if (prefersReduced) {
        renderScene(performance.now() / 1000);
        return;
      }
      if (rafId === null && !isDocHidden && isVisible) {
        lastTimeMs = performance.now();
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

    renderScene(performance.now() / 1000);
    startLoop();

    return () => {
      stopLoop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", releasePointer);
      canvas.removeEventListener("pointercancel", releasePointer);
      delete (canvas as HTMLCanvasElement & { __lumoJar?: unknown }).__lumoJar;
      Matter.Events.off(engine, "collisionStart", handleCollision);
      Matter.Composite.clear(engine.world, false);
      Matter.Engine.clear(engine);
      engineRef.current = null;
      metaMap.clear();
    };
  }, [forceMotion]);

  // React cleanly to action button tokens
  useEffect(() => {
    const canvas = canvasRef.current as
      | (HTMLCanvasElement & {
          __lumoJar?: {
            dropTestOrb: () => void;
            shakeJar: () => void;
            resetOrbs: () => void;
          };
        })
      | null;
    if (!canvas?.__lumoJar) return;

    if (dropToken > prevTokensRef.current.drop) {
      canvas.__lumoJar.dropTestOrb();
    }
    if (shakeToken > prevTokensRef.current.shake) {
      canvas.__lumoJar.shakeJar();
    }
    if (resetToken > prevTokensRef.current.reset) {
      canvas.__lumoJar.resetOrbs();
    }

    prevTokensRef.current = {
      drop: dropToken,
      shake: shakeToken,
      reset: resetToken,
    };
  }, [dropToken, shakeToken, resetToken]);

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_W}
      height={LOGICAL_H}
      role="img"
      aria-label="Toples bola cahaya interaktif berbasis fisika"
      style={{ touchAction: "none" }}
      className="w-full max-w-[320px] aspect-[320/300] mx-auto block bg-transparent select-none cursor-grab active:cursor-grabbing"
    />
  );
}
