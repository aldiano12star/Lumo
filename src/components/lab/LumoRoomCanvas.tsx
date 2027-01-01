"use client";

import { useEffect, useRef } from "react";
import {
  getRoomThemeMeta,
  type RoomItemId,
  type RoomThemeId,
} from "@/lib/lab-rpg";
import type { SkyPhase, WeatherGroup } from "@/lib/weather-sky";

export interface LumoRoomCanvasProps {
  equippedItems: RoomItemId[];
  themeId: RoomThemeId;
  skyPhase: SkyPhase;
  weatherGroup?: WeatherGroup | null;
  lampDimmed: boolean;
  pokeToken?: number;
  onPokeLumo?: () => void;
}

const LOGICAL_W = 340;
const LOGICAL_H = 240;
const HORIZON_Y = 148;
const LUMO_X = 170;
const LUMO_Y = 172;
const TAU = Math.PI * 2;

function drawRoomShell(
  ctx: CanvasRenderingContext2D,
  themeId: RoomThemeId
) {
  const theme = getRoomThemeMeta(themeId);

  // Back wall gradient
  const wallGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  wallGrad.addColorStop(0, theme.wallTop);
  wallGrad.addColorStop(1, theme.wallBottom);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, LOGICAL_W, HORIZON_Y);

  // Subtle side wall shading for cozy room depth
  const sideShadowL = ctx.createLinearGradient(0, 0, 32, 0);
  sideShadowL.addColorStop(0, theme.isDarkRoom ? "rgba(0,0,0,0.32)" : "rgba(92,68,48,0.12)");
  sideShadowL.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sideShadowL;
  ctx.fillRect(0, 0, 32, HORIZON_Y);

  const sideShadowR = ctx.createLinearGradient(LOGICAL_W - 32, 0, LOGICAL_W, 0);
  sideShadowR.addColorStop(0, "rgba(0,0,0,0)");
  sideShadowR.addColorStop(1, theme.isDarkRoom ? "rgba(0,0,0,0.32)" : "rgba(92,68,48,0.12)");
  ctx.fillStyle = sideShadowR;
  ctx.fillRect(LOGICAL_W - 32, 0, 32, HORIZON_Y);

  // Wainscot lower wall molding
  ctx.fillStyle = theme.wainscot;
  ctx.fillRect(0, 114, LOGICAL_W, HORIZON_Y - 114);
  ctx.fillStyle = theme.trim;
  ctx.fillRect(0, 111, LOGICAL_W, 4);
  ctx.fillRect(0, HORIZON_Y - 6, LOGICAL_W, 6);

  // Warm wooden floor gradient
  const floorGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, LOGICAL_H);
  floorGrad.addColorStop(0, theme.floorTop);
  floorGrad.addColorStop(1, theme.floorBottom);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, HORIZON_Y, LOGICAL_W, LOGICAL_H - HORIZON_Y);

  // Horizontal plank seams + gentle perspective lines
  ctx.strokeStyle = theme.plankLine;
  ctx.lineWidth = 1;
  for (const py of [166, 186, 208, 230]) {
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(LOGICAL_W, py);
    ctx.stroke();
  }
  const vanishX = LOGICAL_W / 2;
  for (let i = -4; i <= 4; i++) {
    ctx.beginPath();
    ctx.moveTo(vanishX + i * 38, HORIZON_Y);
    ctx.lineTo(vanishX + i * 62, LOGICAL_H);
    ctx.stroke();
  }
}

function drawSkyWindow(
  ctx: CanvasRenderingContext2D,
  skyPhase: SkyPhase,
  weatherGroup: WeatherGroup | null | undefined,
  t: number
) {
  const x = 122;
  const y = 26;
  const w = 96;
  const h = 76;

  // Window frame outer
  ctx.fillStyle = "#FFF8EE";
  ctx.strokeStyle = "rgba(92, 68, 48, 0.25)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fill();
  ctx.stroke();

  // Clip sky inside pane
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 6);
  ctx.clip();

  const sg = ctx.createLinearGradient(0, y, 0, y + h);
  if (skyPhase === "dawn") {
    sg.addColorStop(0, "#EFA986");
    sg.addColorStop(1, "#FDE3B8");
  } else if (skyPhase === "day") {
    sg.addColorStop(0, "#7FB6D9");
    sg.addColorStop(1, "#D8EEF9");
  } else if (skyPhase === "dusk") {
    sg.addColorStop(0, "#6E5D7E");
    sg.addColorStop(0.55, "#D98A6C");
    sg.addColorStop(1, "#F7C88B");
  } else {
    sg.addColorStop(0, "#192231");
    sg.addColorStop(1, "#30415A");
  }
  ctx.fillStyle = sg;
  ctx.fillRect(x, y, w, h);

  // Sun / moon / stars
  if (skyPhase === "night") {
    ctx.fillStyle = "#FFF3C4";
    ctx.beginPath();
    ctx.arc(x + 70, y + 20, 9, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#223044";
    ctx.beginPath();
    ctx.arc(x + 74, y + 17, 7.5, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 248, 220, 0.85)";
    for (const [sx, sy] of [
      [140, 44],
      [162, 38],
      [152, 58],
      [182, 62],
    ]) {
      const tw = 1.2 + Math.sin(t * 2 + sx) * 0.5;
      ctx.beginPath();
      ctx.arc(sx, sy, tw, 0, TAU);
      ctx.fill();
    }
  } else if (weatherGroup !== "rain" && weatherGroup !== "storm") {
    ctx.fillStyle = skyPhase === "dusk" ? "#FFD285" : "#FFF6CC";
    ctx.beginPath();
    ctx.arc(x + 68, skyPhase === "dusk" ? y + 52 : y + 24, 11, 0, TAU);
    ctx.fill();
  }

  // Soft drifting cloud
  const cx = x + 28 + Math.sin(t * 0.28) * 10;
  ctx.fillStyle =
    skyPhase === "night"
      ? "rgba(200, 215, 230, 0.16)"
      : weatherGroup === "rain" || weatherGroup === "storm"
      ? "rgba(120, 134, 148, 0.72)"
      : "rgba(255, 255, 255, 0.72)";
  ctx.beginPath();
  ctx.arc(cx, y + 24, 10, 0, TAU);
  ctx.arc(cx + 12, y + 20, 12, 0, TAU);
  ctx.arc(cx + 24, y + 25, 9, 0, TAU);
  ctx.fill();

  // Rain streaks if raining/storm
  if (weatherGroup === "rain" || weatherGroup === "storm") {
    ctx.strokeStyle = "rgba(215, 232, 248, 0.78)";
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 8; i++) {
      const rx = x + 10 + i * 11;
      const ry = y + ((t * 58 + i * 19) % h);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 3, ry + 9);
      ctx.stroke();
    }
  }

  ctx.restore();

  // Cross mullions
  ctx.strokeStyle = "#FFF8EE";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();

  // Cozy wooden sill
  ctx.fillStyle = "#D2B295";
  ctx.beginPath();
  ctx.roundRect(x - 10, y + h + 3, w + 20, 8, 3);
  ctx.fill();
}

function drawStarPoster(ctx: CanvasRenderingContext2D) {
  const x = 248;
  const y = 38;
  const w = 52;
  const h = 64;

  // Frame
  ctx.fillStyle = "#7D5A40";
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 5);
  ctx.fill();

  // Night navy canvas
  ctx.fillStyle = "#222E3D";
  ctx.fillRect(x, y, w, h);

  // Constellation lines
  const pts: Array<[number, number]> = [
    [x + 12, y + 18],
    [x + 26, y + 12],
    [x + 38, y + 26],
    [x + 24, y + 40],
    [x + 14, y + 50],
  ];
  ctx.strokeStyle = "rgba(244, 213, 141, 0.45)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.fillStyle = "#F7DC94";
  for (const [px, py] of pts) {
    ctx.beginPath();
    ctx.arc(px, py, 2.2, 0, TAU);
    ctx.fill();
  }
}

function drawBookshelf(ctx: CanvasRenderingContext2D) {
  const x = 28;
  const y = 44;
  const w = 68;
  const h = 108;

  // Oak cabinet body
  ctx.fillStyle = "#8C6343";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();

  ctx.fillStyle = "#6F4C32";
  ctx.fillRect(x + 5, y + 6, w - 10, h - 12);

  // 3 shelves + colorful warm books
  const shelfColors = [
    ["#D86A4C", "#F0A848", "#5C809E", "#529B7B", "#E5B98A"],
    ["#5C809E", "#E58267", "#D9C4A9", "#529B7B"],
    ["#D98A2B", "#D86A4C", "#7AA0BE", "#8BA888", "#E5B98A"],
  ];

  for (let row = 0; row < 3; row++) {
    const sy = y + 36 + row * 32;
    const colors = shelfColors[row];
    let bx = x + 9;
    colors.forEach((col, bi) => {
      const bw = bi % 2 === 0 ? 8 : 9.5;
      const bh = 20 + ((row + bi) % 3) * 2.5;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(bx, sy - bh - 2, bw, bh, 1.5);
      ctx.fill();
      bx += bw + 1.8;
    });

    ctx.fillStyle = "#A37854";
    ctx.fillRect(x + 4, sy - 2, w - 8, 5);
  }
}

function drawWovenRug(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.fillStyle = "#EFE2CF";
  ctx.beginPath();
  ctx.ellipse(LUMO_X, 200, 74, 20, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = "#D86A4C";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(LUMO_X, 200, 62, 15.5, 0, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = "#D98A2B";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(LUMO_X, 200, 48, 11.5, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawCodingDesk(ctx: CanvasRenderingContext2D, t: number) {
  const x = 224;
  const y = 136;
  const w = 88;

  // Shadow under desk
  ctx.fillStyle = "rgba(36, 26, 18, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x + w / 2, 186, 46, 7, 0, 0, TAU);
  ctx.fill();

  // Legs
  ctx.fillStyle = "#6F4E35";
  ctx.fillRect(x + 8, y + 6, 7, 42);
  ctx.fillRect(x + w - 15, y + 6, 7, 42);

  // Desk tabletop
  ctx.fillStyle = "#B4845B";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 12, 4);
  ctx.fill();
  ctx.fillStyle = "#CE9E74";
  ctx.beginPath();
  ctx.roundRect(x + 2, y, w - 4, 5, 3);
  ctx.fill();

  // Mini glowing laptop
  const lx = x + 20;
  ctx.fillStyle = "#4A4E52";
  ctx.beginPath();
  ctx.roundRect(lx, y - 22, 34, 22, 3);
  ctx.fill();

  const screenGlow = 0.85 + Math.sin(t * 2) * 0.1;
  ctx.fillStyle = `rgba(176, 220, 240, ${screenGlow})`;
  ctx.fillRect(lx + 2.5, y - 19.5, 29, 17);

  ctx.fillStyle = "#656A6E";
  ctx.beginPath();
  ctx.roundRect(lx - 4, y - 2, 42, 4, 2);
  ctx.fill();
}

function drawMonsteraPot(ctx: CanvasRenderingContext2D) {
  const cx = 62;
  const baseY = 194;

  // Floor shadow
  ctx.fillStyle = "rgba(36, 26, 18, 0.18)";
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 12, 22, 6, 0, 0, TAU);
  ctx.fill();

  // Leaves behind pot rim
  ctx.strokeStyle = "#3E6B52";
  ctx.lineWidth = 2.4;
  ctx.lineCap = "round";
  const leaves = [
    { x: -16, y: -32, rx: 14, ry: 9, rot: -0.65, c: "#4F8766" },
    { x: 15, y: -28, rx: 13, ry: 8.5, rot: 0.55, c: "#5E9A74" },
    { x: 0, y: -44, rx: 14.5, ry: 10, rot: -0.1, c: "#6CAE82" },
  ];
  for (const lf of leaves) {
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 12);
    ctx.lineTo(cx + lf.x, baseY + lf.y);
    ctx.stroke();

    ctx.save();
    ctx.translate(cx + lf.x, baseY + lf.y);
    ctx.rotate(lf.rot);
    ctx.fillStyle = lf.c;
    ctx.beginPath();
    ctx.ellipse(0, 0, lf.rx, lf.ry, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Terracotta pot
  const potGrad = ctx.createLinearGradient(cx - 18, baseY - 12, cx + 18, baseY + 12);
  potGrad.addColorStop(0, "#E07D5F");
  potGrad.addColorStop(1, "#B8573B");
  ctx.fillStyle = potGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 18, baseY - 12);
  ctx.lineTo(cx + 18, baseY - 12);
  ctx.lineTo(cx + 13, baseY + 12);
  ctx.lineTo(cx - 13, baseY + 12);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#E89175";
  ctx.beginPath();
  ctx.roundRect(cx - 20, baseY - 16, 40, 6, 3);
  ctx.fill();
}

function drawDeskLamp(
  ctx: CanvasRenderingContext2D,
  hasDesk: boolean,
  lit: boolean,
  isDarkOrNight: boolean
) {
  const x = hasDesk ? 294 : 284;
  const baseY = hasDesk ? 136 : 186;

  // Stand / base
  ctx.fillStyle = "#8B6F47";
  ctx.beginPath();
  ctx.ellipse(x, baseY, hasDesk ? 8 : 12, 3.5, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#A38558";
  ctx.lineWidth = hasDesk ? 2.5 : 3.2;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 1);
  ctx.lineTo(x, baseY - (hasDesk ? 22 : 42));
  ctx.stroke();

  const shadeY = baseY - (hasDesk ? 26 : 46);

  if (lit) {
    // Soft warm golden light cone
    const coneR = isDarkOrNight ? 96 : 62;
    const cone = ctx.createRadialGradient(x, shadeY + 8, 4, x, shadeY + 18, coneR);
    cone.addColorStop(0, isDarkOrNight ? "rgba(255, 224, 140, 0.56)" : "rgba(255, 220, 130, 0.34)");
    cone.addColorStop(0.55, isDarkOrNight ? "rgba(240, 168, 72, 0.18)" : "rgba(240, 168, 72, 0.1)");
    cone.addColorStop(1, "rgba(240, 168, 72, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.arc(x, shadeY + 18, coneR, 0, TAU);
    ctx.fill();
  }

  // Brass lamp shade
  ctx.fillStyle = lit ? "#F6C26B" : "#C9A57C";
  ctx.beginPath();
  ctx.moveTo(x - 8, shadeY - 8);
  ctx.lineTo(x + 8, shadeY - 8);
  ctx.lineTo(x + 13, shadeY + 5);
  ctx.lineTo(x - 13, shadeY + 5);
  ctx.closePath();
  ctx.fill();
}

function drawFairyLanterns(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  ctx.strokeStyle = "rgba(105, 86, 68, 0.55)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(LOGICAL_W * 0.25, 36, LOGICAL_W * 0.5, 20);
  ctx.quadraticCurveTo(LOGICAL_W * 0.75, 36, LOGICAL_W, 12);
  ctx.stroke();

  const bulbs: Array<[number, number]> = [
    [40, 22],
    [86, 26],
    [130, 23],
    [210, 23],
    [254, 26],
    [300, 22],
  ];
  bulbs.forEach(([bx, by], i) => {
    const sway = Math.sin(t * 1.4 + i) * 1.5;
    const glow = ctx.createRadialGradient(bx, by + sway, 1, bx, by + sway, 14);
    glow.addColorStop(0, "rgba(255, 232, 160, 0.85)");
    glow.addColorStop(1, "rgba(240, 168, 72, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by + sway, 14, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#FFF7DF";
    ctx.beginPath();
    ctx.arc(bx, by + sway, 3.8, 0, TAU);
    ctx.fill();
  });
  ctx.restore();
}

function drawLumoInRoom(
  ctx: CanvasRenderingContext2D,
  t: number,
  pokeAge: number,
  reduced: boolean
) {
  const floatY = reduced ? 0 : Math.sin(t * 2.2) * 2.8;
  const isCheering = !reduced && pokeAge >= 0 && pokeAge < 0.7;
  const hopY = isCheering ? -Math.sin((pokeAge / 0.7) * Math.PI) * 14 : 0;
  const cx = LUMO_X;
  const cy = LUMO_Y + floatY + hopY;

  // Floor contact shadow
  ctx.fillStyle = "rgba(48, 36, 26, 0.2)";
  ctx.beginPath();
  ctx.ellipse(cx, 198, 22 - Math.abs(hopY) * 0.4, 5, 0, 0, TAU);
  ctx.fill();

  // Ambient aura
  const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 42);
  aura.addColorStop(0, "rgba(246, 178, 107, 0.34)");
  aura.addColorStop(1, "rgba(246, 178, 107, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, 42, 0, TAU);
  ctx.fill();

  // Floating spark orb above head
  const sy = cy - 34 + (reduced ? 0 : Math.sin(t * 3.1) * 1.2);
  ctx.fillStyle = "#F0A848";
  ctx.beginPath();
  ctx.arc(cx, sy, 3.8, 0, TAU);
  ctx.fill();

  // Wisp body
  const rx = 25;
  const ry = 25;
  const bottomY = cy + ry * 0.88;
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy + 2);
  ctx.bezierCurveTo(cx - rx, cy - ry - 2, cx - 14, cy - ry, cx, cy - ry);
  ctx.bezierCurveTo(cx + 14, cy - ry, cx + rx, cy - ry - 2, cx + rx, cy + 2);
  ctx.lineTo(cx + rx, bottomY - 3);
  ctx.quadraticCurveTo(cx + rx - 4, bottomY + 10, cx + 12, bottomY - 1);
  ctx.quadraticCurveTo(cx + 6, bottomY - 9, cx, bottomY + 2);
  ctx.quadraticCurveTo(cx - 6, bottomY - 9, cx - 12, bottomY - 1);
  ctx.quadraticCurveTo(cx - rx + 4, bottomY + 10, cx - rx, bottomY - 3);
  ctx.closePath();

  const bGrad = ctx.createLinearGradient(cx, cy - ry, cx, cy + ry);
  bGrad.addColorStop(0, "#FFF9EE");
  bGrad.addColorStop(0.6, "#F8DAC0");
  bGrad.addColorStop(1, "#EC9B80");
  ctx.fillStyle = bGrad;
  ctx.fill();
  ctx.strokeStyle = "rgba(216, 106, 76, 0.28)";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Cheeks
  ctx.fillStyle = "rgba(216, 106, 76, 0.45)";
  ctx.beginPath();
  ctx.ellipse(cx - 14, cy + 5, 4.6, 2.8, 0, 0, TAU);
  ctx.ellipse(cx + 14, cy + 5, 4.6, 2.8, 0, 0, TAU);
  ctx.fill();

  // Eyes & smile
  ctx.strokeStyle = "#241E1A";
  ctx.fillStyle = "#241E1A";
  ctx.lineCap = "round";
  if (isCheering) {
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx - 13, cy - 1);
    ctx.quadraticCurveTo(cx - 8, cy - 7, cx - 3, cy - 1);
    ctx.moveTo(cx + 3, cy - 1);
    ctx.quadraticCurveTo(cx + 8, cy - 7, cx + 13, cy - 1);
    ctx.stroke();
  } else {
    const blinking = !reduced && t % 4.6 > 4.46;
    if (blinking) {
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 12, cy - 2);
      ctx.lineTo(cx - 4, cy - 2);
      ctx.moveTo(cx + 4, cy - 2);
      ctx.lineTo(cx + 12, cy - 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx - 8, cy - 2, 3.4, 0, TAU);
      ctx.arc(cx + 8, cy - 2, 3.4, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#FFFBF4";
      ctx.beginPath();
      ctx.arc(cx - 9, cy - 3.2, 1.1, 0, TAU);
      ctx.arc(cx + 7, cy - 3.2, 1.1, 0, TAU);
      ctx.fill();
    }
  }

  ctx.strokeStyle = "#241E1A";
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy + 7);
  ctx.quadraticCurveTo(cx, cy + (isCheering ? 13 : 11), cx + 5, cy + 7);
  ctx.stroke();
}

export function LumoRoomCanvas({
  equippedItems,
  themeId,
  skyPhase,
  weatherGroup = null,
  lampDimmed,
  pokeToken = 0,
  onPokeLumo,
}: LumoRoomCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const propsRef = useRef({
    equippedItems,
    themeId,
    skyPhase,
    weatherGroup,
    lampDimmed,
  });
  const pokeAtRef = useRef(-10);
  const prevPokeRef = useRef(pokeToken);
  const drawOnceRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    propsRef.current = {
      equippedItems,
      themeId,
      skyPhase,
      weatherGroup,
      lampDimmed,
    };
    drawOnceRef.current?.();
  }, [equippedItems, themeId, skyPhase, weatherGroup, lampDimmed]);

  useEffect(() => {
    if (pokeToken > prevPokeRef.current) {
      pokeAtRef.current = performance.now() / 1000;
      drawOnceRef.current?.();
    }
    prevPokeRef.current = pokeToken;
  }, [pokeToken]);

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

    const renderFrame = (nowSec: number) => {
      const p = propsRef.current;
      const has = (id: RoomItemId) => p.equippedItems.includes(id);
      const theme = getRoomThemeMeta(p.themeId);
      const isDarkOrNight =
        theme.isDarkRoom || p.skyPhase === "night" || p.skyPhase === "dusk";

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, LOGICAL_W, LOGICAL_H);

      // Ordered cozy room layers (back → front)
      drawRoomShell(ctx, p.themeId);
      if (has("sky_window")) drawSkyWindow(ctx, p.skyPhase, p.weatherGroup, nowSec);
      if (has("star_poster")) drawStarPoster(ctx);
      if (has("bookshelf")) drawBookshelf(ctx);
      if (has("woven_rug")) drawWovenRug(ctx);
      if (has("coding_desk")) drawCodingDesk(ctx, nowSec);
      if (has("monstera_pot")) drawMonsteraPot(ctx);

      drawLumoInRoom(ctx, nowSec, nowSec - pokeAtRef.current, prefersReduced);

      if (has("desk_lamp")) {
        drawDeskLamp(ctx, has("coding_desk"), !p.lampDimmed, isDarkOrNight);
      }
      if (has("fairy_lanterns")) drawFairyLanterns(ctx, nowSec);

      // Gentle time-of-day / lamp-dim ambiance tint
      if (p.lampDimmed) {
        ctx.fillStyle = "rgba(18, 16, 14, 0.28)";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      } else if (p.skyPhase === "night" && !theme.isDarkRoom) {
        ctx.fillStyle = "rgba(24, 32, 48, 0.16)";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      } else if (p.skyPhase === "dusk") {
        ctx.fillStyle = "rgba(216, 110, 72, 0.08)";
        ctx.fillRect(0, 0, LOGICAL_W, LOGICAL_H);
      }

      ctx.restore();
    };

    let rafId: number | null = null;
    let isVisible = true;
    let isDocHidden = typeof document !== "undefined" ? document.hidden : false;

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

    const onVisibility = () => {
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

    drawOnceRef.current = () => renderFrame(performance.now() / 1000);
    observer?.observe(canvas);
    document.addEventListener("visibilitychange", onVisibility);

    renderFrame(performance.now() / 1000);
    start();

    return () => {
      drawOnceRef.current = null;
      stop();
      observer?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  const handleTapCanvas = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const lx = ((e.clientX - rect.left) / Math.max(1, rect.width)) * LOGICAL_W;
    const ly = ((e.clientY - rect.top) / Math.max(1, rect.height)) * LOGICAL_H;
    // Trigger poke if tapping anywhere near Lumo in the center
    if (Math.hypot(lx - LUMO_X, ly - LUMO_Y) <= 56) {
      pokeAtRef.current = performance.now() / 1000;
      onPokeLumo?.();
      drawOnceRef.current?.();
    }
  };

  return (
    <canvas
      ref={canvasRef}
      width={LOGICAL_W}
      height={LOGICAL_H}
      onPointerDown={handleTapCanvas}
      role="img"
      aria-label="Kamar interaktif Lumo. Ketuk Lumo di tengah ruangan untuk menyapa."
      className="w-full max-w-[340px] aspect-[340/240] mx-auto block rounded-2xl border border-edge bg-transparent shadow-xs cursor-pointer select-none"
    />
  );
}
