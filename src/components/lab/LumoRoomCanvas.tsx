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
const LUMO_Y = 170;
const TAU = Math.PI * 2;

function getWibClockAngles(): { hourAngle: number; minuteAngle: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(new Date());
  const rawHour = Number(parts.find((p) => p.type === "hour")?.value ?? 9);
  const minute = Number(parts.find((p) => p.type === "minute")?.value ?? 0);
  const hour12 = rawHour % 12;
  return {
    hourAngle: ((hour12 + minute / 60) / 12) * TAU - Math.PI / 2,
    minuteAngle: (minute / 60) * TAU - Math.PI / 2,
  };
}

function drawRoomShell(
  ctx: CanvasRenderingContext2D,
  themeId: RoomThemeId
) {
  const theme = getRoomThemeMeta(themeId);

  const wallGrad = ctx.createLinearGradient(0, 0, 0, HORIZON_Y);
  wallGrad.addColorStop(0, theme.wallTop);
  wallGrad.addColorStop(1, theme.wallBottom);
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, LOGICAL_W, HORIZON_Y);

  const sideShadowL = ctx.createLinearGradient(0, 0, 32, 0);
  sideShadowL.addColorStop(
    0,
    theme.isDarkRoom ? "rgba(0,0,0,0.32)" : "rgba(92,68,48,0.12)"
  );
  sideShadowL.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = sideShadowL;
  ctx.fillRect(0, 0, 32, HORIZON_Y);

  const sideShadowR = ctx.createLinearGradient(LOGICAL_W - 32, 0, LOGICAL_W, 0);
  sideShadowR.addColorStop(0, "rgba(0,0,0,0)");
  sideShadowR.addColorStop(
    1,
    theme.isDarkRoom ? "rgba(0,0,0,0.32)" : "rgba(92,68,48,0.12)"
  );
  ctx.fillStyle = sideShadowR;
  ctx.fillRect(LOGICAL_W - 32, 0, 32, HORIZON_Y);

  ctx.fillStyle = theme.wainscot;
  ctx.fillRect(0, 114, LOGICAL_W, HORIZON_Y - 114);
  ctx.fillStyle = theme.trim;
  ctx.fillRect(0, 111, LOGICAL_W, 4);
  ctx.fillRect(0, HORIZON_Y - 6, LOGICAL_W, 6);

  const floorGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, LOGICAL_H);
  floorGrad.addColorStop(0, theme.floorTop);
  floorGrad.addColorStop(1, theme.floorBottom);
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, HORIZON_Y, LOGICAL_W, LOGICAL_H - HORIZON_Y);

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
  const y = 28;
  const w = 96;
  const h = 68;

  ctx.fillStyle = "#FFF8EE";
  ctx.strokeStyle = "rgba(92, 68, 48, 0.25)";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x - 6, y - 6, w + 12, h + 12, 10);
  ctx.fill();
  ctx.stroke();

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

  if (skyPhase === "night") {
    ctx.fillStyle = "#FFF3C4";
    ctx.beginPath();
    ctx.arc(x + 70, y + 20, 8.5, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#223044";
    ctx.beginPath();
    ctx.arc(x + 74, y + 17, 7, 0, TAU);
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
    ctx.arc(x + 68, skyPhase === "dusk" ? y + 48 : y + 22, 10, 0, TAU);
    ctx.fill();
  }

  const cx = x + 28 + Math.sin(t * 0.28) * 9;
  ctx.fillStyle =
    skyPhase === "night"
      ? "rgba(200, 215, 230, 0.16)"
      : weatherGroup === "rain" || weatherGroup === "storm"
      ? "rgba(120, 134, 148, 0.72)"
      : "rgba(255, 255, 255, 0.72)";
  ctx.beginPath();
  ctx.arc(cx, y + 22, 9, 0, TAU);
  ctx.arc(cx + 11, y + 18, 11, 0, TAU);
  ctx.arc(cx + 22, y + 23, 8.5, 0, TAU);
  ctx.fill();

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

  ctx.strokeStyle = "#FFF8EE";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();

  ctx.fillStyle = "#D2B295";
  ctx.beginPath();
  ctx.roundRect(x - 10, y + h + 3, w + 20, 7, 3);
  ctx.fill();
}

function drawWallClock(ctx: CanvasRenderingContext2D) {
  const cx = 99;
  const cy = 50;
  const r = 13.5;

  ctx.fillStyle = "rgba(42, 30, 20, 0.14)";
  ctx.beginPath();
  ctx.arc(cx + 1, cy + 2, r + 2, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#8C6343";
  ctx.beginPath();
  ctx.arc(cx, cy, r + 2.2, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#FFFBF2";
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#7D5A40";
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * (r - 2.6), cy + Math.sin(a) * (r - 2.6), i % 3 === 0 ? 1.1 : 0.65, 0, TAU);
    ctx.fill();
  }

  const { hourAngle, minuteAngle } = getWibClockAngles();
  ctx.strokeStyle = "#3A2C22";
  ctx.lineCap = "round";
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(hourAngle) * 6.5, cy + Math.sin(hourAngle) * 6.5);
  ctx.stroke();

  ctx.strokeStyle = "#D86A4C";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(minuteAngle) * 9.2, cy + Math.sin(minuteAngle) * 9.2);
  ctx.stroke();

  ctx.fillStyle = "#3A2C22";
  ctx.beginPath();
  ctx.arc(cx, cy, 1.5, 0, TAU);
  ctx.fill();
}

function drawHangingIvy(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  const sway = Math.sin(t * 1.1) * 1.8;
  // Hanging rope & tiny pot
  ctx.strokeStyle = "#9C846C";
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(22, 16);
  ctx.stroke();

  ctx.fillStyle = "#D47A5D";
  ctx.beginPath();
  ctx.roundRect(14, 15, 16, 11, 3);
  ctx.fill();

  const vines = [
    [18, 25, 12 + sway, 46, 15 + sway * 1.2, 62],
    [26, 25, 31 + sway, 44, 29 + sway * 1.1, 58],
  ];
  ctx.strokeStyle = "#3F7356";
  ctx.lineWidth = 1.4;
  for (const [x0, y0, cx, cy, x1, y1] of vines) {
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo(cx, cy, x1, y1);
    ctx.stroke();
  }

  const leaves: Array<[number, number, string]> = [
    [12 + sway * 0.4, 31, "#529B7B"],
    [28 + sway * 0.4, 30, "#6CAE82"],
    [15 + sway * 0.8, 41, "#4F8766"],
    [31 + sway * 0.7, 40, "#5E9A74"],
    [14 + sway, 51, "#6CAE82"],
    [28 + sway * 0.9, 50, "#529B7B"],
    [15 + sway * 1.2, 60, "#4F8766"],
  ];
  for (const [lx, ly, col] of leaves) {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(lx, ly, 4.2, 2.7, 0.35, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

function drawTrophyShelf(ctx: CanvasRenderingContext2D) {
  const x = 236;
  const y = 39;
  const w = 70;

  ctx.fillStyle = "#8C6343";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 6, 2.5);
  ctx.fill();
  ctx.fillStyle = "#6F4C32";
  ctx.fillRect(x + 8, y + 6, 4, 4);
  ctx.fillRect(x + w - 12, y + 6, 4, 4);

  // Mini Gold Cup
  ctx.fillStyle = "#E8B04A";
  ctx.beginPath();
  ctx.roundRect(x + 12, y - 10, 10, 7, 2);
  ctx.fill();
  ctx.fillRect(x + 15.5, y - 3, 3, 3);
  ctx.fillRect(x + 13, y - 1.5, 8, 1.8);

  // Mini Sage Star Badge
  ctx.fillStyle = "#529B7B";
  ctx.beginPath();
  ctx.arc(x + 36, y - 6, 5.5, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#FFF3C4";
  ctx.beginPath();
  ctx.arc(x + 36, y - 6, 2.2, 0, TAU);
  ctx.fill();

  // Mini Terracotta Ribbon Medal
  ctx.fillStyle = "#D86A4C";
  ctx.beginPath();
  ctx.roundRect(x + 51, y - 12, 9, 9, 2);
  ctx.fill();
  ctx.fillStyle = "#F7DC94";
  ctx.fillRect(x + 53, y - 9, 5, 3);
}

function drawStarPoster(ctx: CanvasRenderingContext2D) {
  const x = 246;
  const y = 55;
  const w = 50;
  const h = 48;

  ctx.fillStyle = "#7D5A40";
  ctx.beginPath();
  ctx.roundRect(x - 4, y - 4, w + 8, h + 8, 5);
  ctx.fill();

  ctx.fillStyle = "#222E3D";
  ctx.fillRect(x, y, w, h);

  const pts: Array<[number, number]> = [
    [x + 10, y + 14],
    [x + 24, y + 10],
    [x + 36, y + 22],
    [x + 22, y + 34],
    [x + 13, y + 40],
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
    ctx.arc(px, py, 2, 0, TAU);
    ctx.fill();
  }
}

function drawBookshelf(ctx: CanvasRenderingContext2D) {
  const x = 22;
  const y = 66;
  const w = 54;
  const h = 86;

  ctx.fillStyle = "#8C6343";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();

  ctx.fillStyle = "#6F4C32";
  ctx.fillRect(x + 4, y + 5, w - 8, h - 10);

  const shelfColors = [
    ["#D86A4C", "#F0A848", "#5C809E", "#529B7B"],
    ["#5C809E", "#E58267", "#D9C4A9", "#529B7B"],
    ["#D98A2B", "#D86A4C", "#7AA0BE", "#8BA888"],
  ];

  for (let row = 0; row < 3; row++) {
    const sy = y + 29 + row * 25;
    const colors = shelfColors[row];
    let bx = x + 7;
    colors.forEach((col, bi) => {
      const bw = 8.2;
      const bh = 15 + ((row + bi) % 3) * 2;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.roundRect(bx, sy - bh - 2, bw, bh, 1.4);
      ctx.fill();
      bx += bw + 1.8;
    });

    ctx.fillStyle = "#A37854";
    ctx.fillRect(x + 3, sy - 2, w - 6, 4);
  }
}

function drawWovenRug(ctx: CanvasRenderingContext2D) {
  ctx.save();
  ctx.fillStyle = "#EFE2CF";
  ctx.beginPath();
  ctx.ellipse(LUMO_X, 202, 66, 17.5, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = "#D86A4C";
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(LUMO_X, 202, 55, 13.5, 0, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = "#D98A2B";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(LUMO_X, 202, 42, 9.8, 0, 0, TAU);
  ctx.stroke();
  ctx.restore();
}

function drawSlippersMat(ctx: CanvasRenderingContext2D) {
  const cx = 56;
  const cy = 223;

  ctx.fillStyle = "#D9BFA0";
  ctx.beginPath();
  ctx.roundRect(cx - 26, cy - 8, 52, 16, 6);
  ctx.fill();
  ctx.strokeStyle = "#B58D67";
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Pair of warm slippers
  for (const offset of [-9, 9]) {
    ctx.fillStyle = "#D86A4C";
    ctx.beginPath();
    ctx.ellipse(cx + offset, cy, 5.5, 4.2, -0.1, 0, TAU);
    ctx.fill();
    ctx.fillStyle = "#FBE9DD";
    ctx.beginPath();
    ctx.ellipse(cx + offset, cy - 1, 3.2, 2.2, -0.1, 0, TAU);
    ctx.fill();
  }
}

function drawTeaTable(ctx: CanvasRenderingContext2D, t: number) {
  const cx = 92;
  const topY = 186;

  ctx.fillStyle = "rgba(36, 26, 18, 0.16)";
  ctx.beginPath();
  ctx.ellipse(cx, 204, 18, 5, 0, 0, TAU);
  ctx.fill();

  // Legs
  ctx.strokeStyle = "#6F4E35";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - 10, topY + 2);
  ctx.lineTo(cx - 12, 203);
  ctx.moveTo(cx + 10, topY + 2);
  ctx.lineTo(cx + 12, 203);
  ctx.stroke();

  // Table top
  ctx.fillStyle = "#BC8E63";
  ctx.beginPath();
  ctx.ellipse(cx, topY, 17, 6.2, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#D8AE82";
  ctx.beginPath();
  ctx.ellipse(cx, topY - 1, 15, 4.5, 0, 0, TAU);
  ctx.fill();

  // Mug
  ctx.fillStyle = "#FFF7EB";
  ctx.beginPath();
  ctx.roundRect(cx - 5, topY - 11, 10, 9, 2);
  ctx.fill();
  ctx.strokeStyle = "#D86A4C";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx + 6, topY - 6.5, 2.8, -Math.PI / 2, Math.PI / 2);
  ctx.stroke();

  // Gentle tea steam
  ctx.strokeStyle = "rgba(255, 251, 244, 0.65)";
  ctx.lineWidth = 1.1;
  const drift = Math.sin(t * 2) * 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 2, topY - 13);
  ctx.quadraticCurveTo(cx - 4 + drift, topY - 18, cx - 1, topY - 22);
  ctx.moveTo(cx + 2, topY - 13);
  ctx.quadraticCurveTo(cx + 4 - drift, topY - 17, cx + 1, topY - 21);
  ctx.stroke();
}

function drawCodingDesk(ctx: CanvasRenderingContext2D, t: number) {
  const x = 218;
  const y = 136;
  const w = 86;

  ctx.fillStyle = "rgba(36, 26, 18, 0.16)";
  ctx.beginPath();
  ctx.ellipse(x + w / 2, 182, 43, 6, 0, 0, TAU);
  ctx.fill();

  ctx.fillStyle = "#6F4E35";
  ctx.fillRect(x + 8, y + 6, 6.5, 39);
  ctx.fillRect(x + w - 14.5, y + 6, 6.5, 39);

  ctx.fillStyle = "#B4845B";
  ctx.beginPath();
  ctx.roundRect(x, y, w, 11, 4);
  ctx.fill();
  ctx.fillStyle = "#CE9E74";
  ctx.beginPath();
  ctx.roundRect(x + 2, y, w - 4, 4.5, 3);
  ctx.fill();

  const lx = x + 16;
  ctx.fillStyle = "#4A4E52";
  ctx.beginPath();
  ctx.roundRect(lx, y - 21, 32, 21, 3);
  ctx.fill();

  const screenGlow = 0.85 + Math.sin(t * 2) * 0.1;
  ctx.fillStyle = `rgba(176, 220, 240, ${screenGlow})`;
  ctx.fillRect(lx + 2.5, y - 18.5, 27, 16);

  ctx.fillStyle = "#656A6E";
  ctx.beginPath();
  ctx.roundRect(lx - 4, y - 2, 40, 3.8, 2);
  ctx.fill();
}

function drawCozyBeanbag(ctx: CanvasRenderingContext2D) {
  const cx = 276;
  const cy = 204;

  ctx.fillStyle = "rgba(36, 26, 18, 0.18)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, 27, 7, 0, 0, TAU);
  ctx.fill();

  const bg = ctx.createRadialGradient(cx - 8, cy - 8, 4, cx, cy, 30);
  bg.addColorStop(0, "#E58267");
  bg.addColorStop(1, "#B8553D");
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy + 8);
  ctx.bezierCurveTo(cx - 28, cy - 10, cx - 10, cy - 22, cx + 6, cy - 18);
  ctx.bezierCurveTo(cx + 26, cy - 14, cx + 28, cy + 8, cx + 22, cy + 12);
  ctx.quadraticCurveTo(cx, cy + 17, cx - 24, cy + 8);
  ctx.closePath();
  ctx.fill();

  // Soft cushion seam highlight
  ctx.strokeStyle = "rgba(255, 243, 228, 0.45)";
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(cx - 4, cy - 4, 12, Math.PI * 1.1, Math.PI * 1.75);
  ctx.stroke();
}

function drawSleepingCat(
  ctx: CanvasRenderingContext2D,
  t: number,
  reduced: boolean
) {
  const cx = 212;
  const cy = 208;
  const breath = reduced ? 0 : Math.sin(t * 1.8) * 1.1;

  // Shadow
  ctx.fillStyle = "rgba(42, 30, 20, 0.16)";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 5, 16, 4.8, 0, 0, TAU);
  ctx.fill();

  // Curled tail
  ctx.strokeStyle = "#C97D45";
  ctx.lineWidth = 3.2;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(cx + 4, cy + 2, 11, -0.1, Math.PI * 0.72);
  ctx.stroke();

  // Body
  ctx.fillStyle = "#E6A165";
  ctx.beginPath();
  ctx.ellipse(cx, cy, 13.5, 7.6 + breath * 0.6, 0, 0, TAU);
  ctx.fill();

  // Gentle stripes
  ctx.strokeStyle = "#C2753D";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - 4, cy - 5.5 - breath * 0.4);
  ctx.lineTo(cx - 2, cy - 1);
  ctx.moveTo(cx + 2, cy - 5.5 - breath * 0.4);
  ctx.lineTo(cx + 4, cy - 1);
  ctx.stroke();

  // Head tucked left
  ctx.fillStyle = "#EBA86E";
  ctx.beginPath();
  ctx.arc(cx - 10, cy - 1, 6.2, 0, TAU);
  ctx.fill();

  // Little ears
  ctx.beginPath();
  ctx.moveTo(cx - 14.5, cy - 4);
  ctx.lineTo(cx - 13, cy - 9.5);
  ctx.lineTo(cx - 10, cy - 6);
  ctx.moveTo(cx - 9, cy - 6);
  ctx.lineTo(cx - 6.5, cy - 9.5);
  ctx.lineTo(cx - 5.5, cy - 4);
  ctx.fill();

  // Sleeping eyes
  ctx.strokeStyle = "#3A2C22";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 12.5, cy - 0.5);
  ctx.lineTo(cx - 10, cy - 0.5);
  ctx.stroke();
}

function drawMonsteraPot(ctx: CanvasRenderingContext2D) {
  const cx = 38;
  const baseY = 192;

  ctx.fillStyle = "rgba(36, 26, 18, 0.18)";
  ctx.beginPath();
  ctx.ellipse(cx, baseY + 11, 18, 5, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = "#3E6B52";
  ctx.lineWidth = 2.2;
  ctx.lineCap = "round";
  const leaves = [
    { x: -13, y: -28, rx: 11.5, ry: 7.5, rot: -0.65, c: "#4F8766" },
    { x: 13, y: -24, rx: 11, ry: 7, rot: 0.55, c: "#5E9A74" },
    { x: 0, y: -38, rx: 12.5, ry: 8.5, rot: -0.1, c: "#6CAE82" },
  ];
  for (const lf of leaves) {
    ctx.beginPath();
    ctx.moveTo(cx, baseY - 10);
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

  const potGrad = ctx.createLinearGradient(cx - 15, baseY - 10, cx + 15, baseY + 11);
  potGrad.addColorStop(0, "#E07D5F");
  potGrad.addColorStop(1, "#B8573B");
  ctx.fillStyle = potGrad;
  ctx.beginPath();
  ctx.moveTo(cx - 15, baseY - 10);
  ctx.lineTo(cx + 15, baseY - 10);
  ctx.lineTo(cx + 11, baseY + 11);
  ctx.lineTo(cx - 11, baseY + 11);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#E89175";
  ctx.beginPath();
  ctx.roundRect(cx - 17, baseY - 14, 34, 5.5, 3);
  ctx.fill();
}

function drawDeskLamp(
  ctx: CanvasRenderingContext2D,
  hasDesk: boolean,
  lit: boolean,
  isDarkOrNight: boolean
) {
  const x = hasDesk ? 286 : 278;
  const baseY = hasDesk ? 136 : 182;

  ctx.fillStyle = "#8B6F47";
  ctx.beginPath();
  ctx.ellipse(x, baseY, hasDesk ? 7.5 : 11, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = "#A38558";
  ctx.lineWidth = hasDesk ? 2.4 : 3;
  ctx.beginPath();
  ctx.moveTo(x, baseY - 1);
  ctx.lineTo(x, baseY - (hasDesk ? 21 : 40));
  ctx.stroke();

  const shadeY = baseY - (hasDesk ? 25 : 44);

  if (lit) {
    const coneR = isDarkOrNight ? 94 : 60;
    const cone = ctx.createRadialGradient(x, shadeY + 8, 4, x, shadeY + 18, coneR);
    cone.addColorStop(
      0,
      isDarkOrNight ? "rgba(255, 224, 140, 0.54)" : "rgba(255, 220, 130, 0.32)"
    );
    cone.addColorStop(
      0.55,
      isDarkOrNight ? "rgba(240, 168, 72, 0.16)" : "rgba(240, 168, 72, 0.09)"
    );
    cone.addColorStop(1, "rgba(240, 168, 72, 0)");
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.arc(x, shadeY + 18, coneR, 0, TAU);
    ctx.fill();
  }

  ctx.fillStyle = lit ? "#F6C26B" : "#C9A57C";
  ctx.beginPath();
  ctx.moveTo(x - 7.5, shadeY - 7.5);
  ctx.lineTo(x + 7.5, shadeY - 7.5);
  ctx.lineTo(x + 12, shadeY + 5);
  ctx.lineTo(x - 12, shadeY + 5);
  ctx.closePath();
  ctx.fill();
}

function drawFairyLanterns(ctx: CanvasRenderingContext2D, t: number) {
  ctx.save();
  ctx.strokeStyle = "rgba(105, 86, 68, 0.52)";
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, 10);
  ctx.quadraticCurveTo(LOGICAL_W * 0.25, 30, LOGICAL_W * 0.5, 16);
  ctx.quadraticCurveTo(LOGICAL_W * 0.75, 30, LOGICAL_W, 10);
  ctx.stroke();

  const bulbs: Array<[number, number]> = [
    [42, 19],
    [84, 22],
    [126, 18],
    [214, 18],
    [256, 22],
    [298, 19],
  ];
  bulbs.forEach(([bx, by], i) => {
    const sway = Math.sin(t * 1.4 + i) * 1.4;
    const glow = ctx.createRadialGradient(bx, by + sway, 1, bx, by + sway, 13);
    glow.addColorStop(0, "rgba(255, 232, 160, 0.85)");
    glow.addColorStop(1, "rgba(240, 168, 72, 0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(bx, by + sway, 13, 0, TAU);
    ctx.fill();

    ctx.fillStyle = "#FFF7DF";
    ctx.beginPath();
    ctx.arc(bx, by + sway, 3.6, 0, TAU);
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
  const floatY = reduced ? 0 : Math.sin(t * 2.2) * 2.6;
  const isCheering = !reduced && pokeAge >= 0 && pokeAge < 0.7;
  const hopY = isCheering ? -Math.sin((pokeAge / 0.7) * Math.PI) * 14 : 0;
  const cx = LUMO_X;
  const cy = LUMO_Y + floatY + hopY;

  ctx.fillStyle = "rgba(48, 36, 26, 0.2)";
  ctx.beginPath();
  ctx.ellipse(cx, 198, 21 - Math.abs(hopY) * 0.4, 5, 0, 0, TAU);
  ctx.fill();

  const aura = ctx.createRadialGradient(cx, cy, 8, cx, cy, 40);
  aura.addColorStop(0, "rgba(246, 178, 107, 0.34)");
  aura.addColorStop(1, "rgba(246, 178, 107, 0)");
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, TAU);
  ctx.fill();

  const sy = cy - 33 + (reduced ? 0 : Math.sin(t * 3.1) * 1.2);
  ctx.fillStyle = "#F0A848";
  ctx.beginPath();
  ctx.arc(cx, sy, 3.6, 0, TAU);
  ctx.fill();

  const rx = 24;
  const ry = 24;
  const bottomY = cy + ry * 0.88;
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy + 2);
  ctx.bezierCurveTo(cx - rx, cy - ry - 2, cx - 13, cy - ry, cx, cy - ry);
  ctx.bezierCurveTo(cx + 13, cy - ry, cx + rx, cy - ry - 2, cx + rx, cy + 2);
  ctx.lineTo(cx + rx, bottomY - 3);
  ctx.quadraticCurveTo(cx + rx - 4, bottomY + 10, cx + 11, bottomY - 1);
  ctx.quadraticCurveTo(cx + 6, bottomY - 9, cx, bottomY + 2);
  ctx.quadraticCurveTo(cx - 6, bottomY - 9, cx - 11, bottomY - 1);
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

  ctx.fillStyle = "rgba(216, 106, 76, 0.45)";
  ctx.beginPath();
  ctx.ellipse(cx - 13, cy + 5, 4.4, 2.6, 0, 0, TAU);
  ctx.ellipse(cx + 13, cy + 5, 4.4, 2.6, 0, 0, TAU);
  ctx.fill();

  ctx.strokeStyle = "#241E1A";
  ctx.fillStyle = "#241E1A";
  ctx.lineCap = "round";
  if (isCheering) {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy - 1);
    ctx.quadraticCurveTo(cx - 7.5, cy - 6.5, cx - 3, cy - 1);
    ctx.moveTo(cx + 3, cy - 1);
    ctx.quadraticCurveTo(cx + 7.5, cy - 6.5, cx + 12, cy - 1);
    ctx.stroke();
  } else {
    const blinking = !reduced && t % 4.6 > 4.46;
    if (blinking) {
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(cx - 11, cy - 2);
      ctx.lineTo(cx - 4, cy - 2);
      ctx.moveTo(cx + 4, cy - 2);
      ctx.lineTo(cx + 11, cy - 2);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx - 7.5, cy - 2, 3.2, 0, TAU);
      ctx.arc(cx + 7.5, cy - 2, 3.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = "#FFFBF4";
      ctx.beginPath();
      ctx.arc(cx - 8.5, cy - 3.2, 1, 0, TAU);
      ctx.arc(cx + 6.5, cy - 3.2, 1, 0, TAU);
      ctx.fill();
    }
  }

  ctx.strokeStyle = "#241E1A";
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(cx - 5, cy + 7);
  ctx.quadraticCurveTo(cx, cy + (isCheering ? 12.5 : 10.5), cx + 5, cy + 7);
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

      // 15 non-overlapping cozy room layers (back -> front)
      drawRoomShell(ctx, p.themeId);
      if (has("sky_window")) drawSkyWindow(ctx, p.skyPhase, p.weatherGroup, nowSec);
      if (has("wall_clock")) drawWallClock(ctx);
      if (has("trophy_shelf")) drawTrophyShelf(ctx);
      if (has("star_poster")) drawStarPoster(ctx);
      if (has("bookshelf")) drawBookshelf(ctx);
      if (has("hanging_ivy")) drawHangingIvy(ctx, nowSec);

      if (has("woven_rug")) drawWovenRug(ctx);
      if (has("slippers_mat")) drawSlippersMat(ctx);
      if (has("coding_desk")) drawCodingDesk(ctx, nowSec);
      if (has("monstera_pot")) drawMonsteraPot(ctx);
      if (has("tea_table")) drawTeaTable(ctx, nowSec);
      if (has("cozy_beanbag")) drawCozyBeanbag(ctx);

      drawLumoInRoom(ctx, nowSec, nowSec - pokeAtRef.current, prefersReduced);

      if (has("sleeping_cat")) drawSleepingCat(ctx, nowSec, prefersReduced);
      if (has("desk_lamp")) {
        drawDeskLamp(ctx, has("coding_desk"), !p.lampDimmed, isDarkOrNight);
      }
      if (has("fairy_lanterns")) drawFairyLanterns(ctx, nowSec);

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
