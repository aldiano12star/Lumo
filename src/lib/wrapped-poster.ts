import {
  getTreeSpeciesMeta,
  type ForestStage,
  type MonthlyWrappedData,
  type TreeSpecies,
} from "@/lib/lab-memories";

export type WrappedPosterThemeId = "sunset" | "lantern" | "sage";

export interface WrappedPosterTheme {
  id: WrappedPosterThemeId;
  label: string;
  bgTop: string;
  bgBottom: string;
  cardFill: string;
  cardBorder: string;
  inkPrimary: string;
  inkSecondary: string;
  inkMuted: string;
  accent: string;
  accentSoft: string;
  isDark: boolean;
}

export const WRAPPED_POSTER_THEMES: readonly WrappedPosterTheme[] = [
  {
    id: "sunset",
    label: "Senja Terakota",
    bgTop: "#F8EFE3",
    bgBottom: "#EBD9C6",
    cardFill: "#FFFBF4",
    cardBorder: "#DECFC0",
    inkPrimary: "#241E1A",
    inkSecondary: "#5C5149",
    inkMuted: "#85786E",
    accent: "#D86A4C",
    accentSoft: "rgba(216, 106, 76, 0.14)",
    isDark: false,
  },
  {
    id: "lantern",
    label: "Malam Lentera",
    bgTop: "#242A23",
    bgBottom: "#171A16",
    cardFill: "#2B3129",
    cardBorder: "#40493C",
    inkPrimary: "#EFEAE1",
    inkSecondary: "#C5BEB3",
    inkMuted: "#938B7F",
    accent: "#F0A848",
    accentSoft: "rgba(240, 168, 72, 0.16)",
    isDark: true,
  },
  {
    id: "sage",
    label: "Fajar Sage",
    bgTop: "#EAF2EC",
    bgBottom: "#D4E4DA",
    cardFill: "#FAFCFA",
    cardBorder: "#C2D5C8",
    inkPrimary: "#1D2621",
    inkSecondary: "#4A5C52",
    inkMuted: "#718479",
    accent: "#2E7D5B",
    accentSoft: "rgba(46, 125, 91, 0.14)",
    isDark: false,
  },
] as const;

export function getWrappedTheme(id: WrappedPosterThemeId): WrappedPosterTheme {
  return (
    WRAPPED_POSTER_THEMES.find((t) => t.id === id) ?? WRAPPED_POSTER_THEMES[0]
  );
}

/**
 * Wraps arbitrary text into at most `maxLines` lines fitting `maxWidth`.
 * Safely breaks ultra-long single words at character level so text never overflows.
 */
export function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const safeText = text.trim();
  if (!safeText || maxLines <= 0) return [];
  const words = safeText.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  let truncated = false;

  const pushForceWrappedWord = (word: string) => {
    let chunk = "";
    for (let i = 0; i < word.length; i++) {
      const ch = word[i];
      const test = chunk + ch;
      if (ctx.measureText(test).width > maxWidth && chunk.length > 0) {
        lines.push(chunk);
        if (lines.length >= maxLines) {
          truncated = true;
          return false;
        }
        chunk = ch;
      } else {
        chunk = test;
      }
    }
    current = chunk;
    return true;
  };

  for (let wi = 0; wi < words.length; wi++) {
    const word = words[wi];
    const candidate = current ? `${current} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
      continue;
    }

    if (current) {
      lines.push(current);
      current = "";
      if (lines.length >= maxLines) {
        truncated = true;
        break;
      }
    }

    if (ctx.measureText(word).width <= maxWidth) {
      current = word;
    } else {
      const ok = pushForceWrappedWord(word);
      if (!ok) break;
    }
  }

  if (!truncated && current) {
    if (lines.length < maxLines) {
      lines.push(current);
    } else {
      truncated = true;
    }
  }

  if (truncated && lines.length > 0) {
    let last = lines[lines.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxWidth) {
      last = last.slice(0, -1).trimEnd();
    }
    lines[lines.length - 1] = `${last}…`;
  }

  return lines;
}

/**
 * Shared procedural tree illustration used both by ForestTreeCanvas and Wrapped PNG poster.
 */
export function drawProceduralTree(
  ctx: CanvasRenderingContext2D,
  options: {
    cx: number;
    groundY: number;
    scale: number;
    species: TreeSpecies;
    stage: ForestStage;
    isDark: boolean;
  }
) {
  const { cx, groundY, scale, species, stage, isDark } = options;
  const meta = getTreeSpeciesMeta(species);

  ctx.save();
  ctx.translate(cx, groundY);
  ctx.scale(scale, scale);

  // Soft ground shadow mound
  ctx.fillStyle = isDark
    ? "rgba(239, 234, 225, 0.08)"
    : "rgba(133, 120, 110, 0.16)";
  ctx.beginPath();
  ctx.ellipse(0, 6, 48, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm soil hill
  ctx.fillStyle = isDark ? "#4B3C31" : "#BFA085";
  ctx.beginPath();
  ctx.ellipse(0, 3, 38, 7.5, 0, Math.PI, 0, false);
  ctx.lineTo(38, 6);
  ctx.quadraticCurveTo(0, 13, -38, 6);
  ctx.closePath();
  ctx.fill();

  if (stage === 0) {
    // Empty peaceful tilled patch
    ctx.strokeStyle = isDark
      ? "rgba(239, 234, 225, 0.25)"
      : "rgba(92, 81, 73, 0.25)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 1, 20, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
    return;
  }

  if (stage === 1) {
    // Seed + tiny golden glow
    const glow = ctx.createRadialGradient(0, -4, 1, 0, -4, 18);
    glow.addColorStop(0, `${meta.glowHex}AA`);
    glow.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -4, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#6E4A32";
    ctx.beginPath();
    ctx.ellipse(0, -2, 6.5, 4.5, -0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = meta.foliagePrimary;
    ctx.beginPath();
    ctx.ellipse(3, -8, 4.5, 2.4, -0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (stage === 2) {
    // Sprout with two cheerful leaves
    ctx.strokeStyle = "#6B4F3B";
    ctx.lineWidth = 3.2;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(-2, -16, 0, -28);
    ctx.stroke();

    ctx.fillStyle = meta.foliagePrimary;
    ctx.beginPath();
    ctx.ellipse(-10, -25, 11, 5.8, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = meta.foliageSecondary;
    ctx.beginPath();
    ctx.ellipse(10, -28, 11, 5.8, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // Growth factor for stages 3, 4, 5
  const growth = stage === 3 ? 0.72 : stage === 4 ? 0.88 : 1.0;
  ctx.scale(growth, growth);

  // Species-specific pot for bonsai
  if (species === "bonsai") {
    ctx.fillStyle = isDark ? "#59605A" : "#8E8A82";
    ctx.beginPath();
    ctx.roundRect(-24, -6, 48, 13, 4);
    ctx.fill();
    ctx.fillStyle = isDark ? "#434944" : "#736F67";
    ctx.fillRect(-20, -9, 40, 4);
  }

  // Trunk
  ctx.strokeStyle = species === "bonsai" ? "#6D4F3B" : "#73533C";
  ctx.lineWidth = species === "pinus" ? 8 : 9;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (species === "bonsai") {
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.bezierCurveTo(-18, -22, 16, -42, -4, -66);
    ctx.stroke();
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-4, -36);
    ctx.quadraticCurveTo(-24, -40, -32, -52);
    ctx.moveTo(1, -46);
    ctx.quadraticCurveTo(22, -48, 30, -60);
    ctx.stroke();
  } else if (species === "pinus") {
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.lineTo(0, -76);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.quadraticCurveTo(-4, -34, 0, -64);
    ctx.stroke();
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-2, -38);
    ctx.lineTo(-22, -56);
    ctx.moveTo(1, -42);
    ctx.lineTo(22, -58);
    ctx.stroke();
  }

  // Full canopy ambient aura for stage 5
  if (stage === 5) {
    const aura = ctx.createRadialGradient(0, -66, 8, 0, -66, 66);
    aura.addColorStop(0, `${meta.glowHex}55`);
    aura.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -66, 66, 0, Math.PI * 2);
    ctx.fill();
  }

  // Canopy shapes per species
  if (species === "pinus") {
    const tiers = [
      { y: -22, w: 46, h: 32, c: meta.foliagePrimary },
      { y: -44, w: 38, h: 30, c: meta.foliageSecondary },
      { y: -66, w: 28, h: 28, c: meta.foliagePrimary },
      { y: -84, w: 19, h: 24, c: meta.foliageSecondary },
    ];
    for (const tier of tiers) {
      ctx.fillStyle = tier.c;
      ctx.beginPath();
      ctx.moveTo(0, tier.y - tier.h);
      ctx.quadraticCurveTo(tier.w * 0.55, tier.y - 4, tier.w, tier.y);
      ctx.quadraticCurveTo(0, tier.y + 8, -tier.w, tier.y);
      ctx.quadraticCurveTo(-tier.w * 0.55, tier.y - 4, 0, tier.y - tier.h);
      ctx.closePath();
      ctx.fill();
    }

    // Little glowing stars/fireflies around pinus
    const starPts =
      stage === 5
        ? [
            [-26, -64],
            [24, -56],
            [-14, -92],
            [18, -88],
            [0, -110],
          ]
        : [
            [-18, -68],
            [16, -60],
            [0, -108],
          ];
    for (const [sx, sy] of starPts) {
      ctx.fillStyle = meta.glowHex;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (species === "bonsai") {
    const pads = [
      { x: -30, y: -56, rx: 21, ry: 11, c: meta.foliagePrimary },
      { x: 28, y: -64, rx: 20, ry: 10.5, c: meta.foliagePrimary },
      { x: -2, y: -76, rx: 28, ry: 13.5, c: meta.foliageSecondary },
    ];
    for (const p of pads) {
      ctx.fillStyle = p.c;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // Round layered canopy for Lentera & Sakura
    const blobs = [
      { x: -24, y: -60, r: 23, c: meta.foliagePrimary },
      { x: 24, y: -60, r: 22, c: meta.foliagePrimary },
      { x: 0, y: -78, r: 28, c: meta.foliageSecondary },
      { x: -12, y: -72, r: 20, c: meta.foliagePrimary },
      { x: 14, y: -70, r: 20, c: meta.foliageSecondary },
    ];
    for (const b of blobs) {
      ctx.fillStyle = b.c;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (species === "lentera") {
      // Warm hanging lantern orbs
      const lanterns =
        stage === 5
          ? [
              [-22, -46],
              [0, -52],
              [22, -46],
              [-11, -70],
              [14, -68],
            ]
          : [
              [-20, -48],
              [18, -48],
              [0, -68],
            ];
      for (const [lx, ly] of lanterns) {
        const lg = ctx.createRadialGradient(lx, ly, 1, lx, ly, 10);
        lg.addColorStop(0, meta.glowHex);
        lg.addColorStop(1, "rgba(245, 194, 107, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(lx, ly, 10, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#FFF7E0";
        ctx.beginPath();
        ctx.arc(lx, ly, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    if (species === "sakura" && stage >= 4) {
      // Delicate falling sakura petals
      const petals = [
        [-34, -30],
        [32, -26],
        [-18, -14],
        [20, -10],
        [38, -50],
      ];
      ctx.fillStyle = meta.foliageSecondary;
      for (const [px, py] of petals) {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(0.5);
        ctx.beginPath();
        ctx.ellipse(0, 0, 3.8, 2.1, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  ctx.restore();
}

/**
 * Renders a crisp 1080×1350 (4:5 HD) Lumo Wrapped poster onto a Canvas element.
 * Uses explicit hex/rgba colors so output is 100% immune to CSS oklch() limitations.
 */
export function renderWrappedPosterToCanvas(
  canvas: HTMLCanvasElement,
  data: MonthlyWrappedData,
  species: TreeSpecies,
  themeId: WrappedPosterThemeId
): void {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const theme = getWrappedTheme(themeId);
  const meta = getTreeSpeciesMeta(species);

  // 1. Background gradient
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, theme.bgTop);
  bg.addColorStop(1, theme.bgBottom);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Soft decorative ambient circles in corners
  const orbTop = ctx.createRadialGradient(930, 140, 20, 930, 140, 320);
  orbTop.addColorStop(0, theme.accentSoft);
  orbTop.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = orbTop;
  ctx.beginPath();
  ctx.arc(930, 140, 320, 0, Math.PI * 2);
  ctx.fill();

  const orbBot = ctx.createRadialGradient(140, 1220, 20, 140, 1220, 300);
  orbBot.addColorStop(0, theme.accentSoft);
  orbBot.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = orbBot;
  ctx.beginPath();
  ctx.arc(140, 1220, 300, 0, Math.PI * 2);
  ctx.fill();

  const padX = 76;
  const innerW = W - padX * 2;

  // 2. Eyebrow & Header
  ctx.fillStyle = theme.accent;
  ctx.font = "700 26px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("LUMO WRAPPED", padX, 112);

  ctx.fillStyle = theme.inkPrimary;
  ctx.font = "800 62px system-ui, -apple-system, sans-serif";
  const headerLines = wrapCanvasText(ctx, data.monthFullLabel, innerW, 1);
  ctx.fillText(headerLines[0] ?? data.monthFullLabel, padX, 184);

  // Thin warm divider
  ctx.fillStyle = theme.accent;
  ctx.beginPath();
  ctx.roundRect(padX, 214, 92, 7, 4);
  ctx.fill();

  // 3. Centerpiece Hero Card (Tree + Persona)
  const heroY = 256;
  const heroH = 510;
  ctx.fillStyle = theme.cardFill;
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(padX, heroY, innerW, heroH, 40);
  ctx.fill();
  ctx.stroke();

  // Draw procedural tree centered inside hero card
  drawProceduralTree(ctx, {
    cx: W / 2,
    groundY: heroY + 258,
    scale: 1.95,
    species,
    stage: data.forestStage,
    isDark: theme.isDark,
  });

  // Forest stage pill
  const stageBadge = `${meta.shortLabel} · ${data.forestStageLabel}`;
  ctx.font = "700 22px system-ui, -apple-system, sans-serif";
  const badgeW = Math.min(innerW - 80, ctx.measureText(stageBadge).width + 48);
  ctx.fillStyle = theme.accentSoft;
  ctx.beginPath();
  ctx.roundRect((W - badgeW) / 2, heroY + 286, badgeW, 46, 23);
  ctx.fill();
  ctx.fillStyle = theme.accent;
  ctx.textAlign = "center";
  ctx.fillText(stageBadge, W / 2, heroY + 317);

  // Persona Title
  ctx.fillStyle = theme.inkPrimary;
  ctx.font = "800 40px system-ui, -apple-system, sans-serif";
  const titleLines = wrapCanvasText(ctx, data.personaTitle, innerW - 80, 1);
  ctx.fillText(titleLines[0] ?? data.personaTitle, W / 2, heroY + 382);

  // Persona Quote wrapped safely
  ctx.fillStyle = theme.inkSecondary;
  ctx.font = "500 24px system-ui, -apple-system, sans-serif";
  const quoteLines = wrapCanvasText(
    ctx,
    `"${data.personaQuote}"`,
    innerW - 104,
    2
  );
  quoteLines.forEach((line, idx) => {
    ctx.fillText(line, W / 2, heroY + 432 + idx * 34);
  });

  // 4. 2×2 Metrics Grid
  const gridY = 806;
  const gap = 24;
  const tileW = (innerW - gap) / 2;
  const tileH = 188;

  const tiles = [
    {
      label: "HARI AKTIF & STREAK",
      value: `${data.activeDays} Hari`,
      sub: `Streak terbaik: ${data.bestStreakInMonth} hari`,
    },
    {
      label: "HABIT FAVORIT",
      value: data.topHabitName,
      sub: `${data.totalHabitTicks} langkah tercatat`,
    },
    {
      label: "TUGAS & QUEST",
      value: `${data.tasksCompleted} Tugas`,
      sub: `${data.questsCompleted} Daily Quest tuntas`,
    },
    {
      label: "STATUS 80/20 & LEVEL",
      value:
        data.expenseRatioPct !== null
          ? `${data.expenseRatioPct}%`
          : `Lv. ${data.level}`,
      sub:
        data.expenseRatioPct !== null
          ? `${data.savingsStatusLabel} · Lv. ${data.level}`
          : `${data.savingsStatusLabel} · ${data.totalXp} XP`,
    },
  ];

  ctx.textAlign = "left";
  tiles.forEach((tile, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const tx = padX + col * (tileW + gap);
    const ty = gridY + row * (tileH + gap);

    ctx.fillStyle = theme.cardFill;
    ctx.strokeStyle = theme.cardBorder;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(tx, ty, tileW, tileH, 30);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = theme.inkMuted;
    ctx.font = "700 18px system-ui, -apple-system, sans-serif";
    ctx.fillText(tile.label, tx + 28, ty + 48);

    ctx.fillStyle = theme.inkPrimary;
    ctx.font = "800 34px system-ui, -apple-system, sans-serif";
    const valLines = wrapCanvasText(ctx, tile.value, tileW - 56, 2);
    valLines.forEach((ln, li) => {
      ctx.fillText(ln, tx + 28, ty + 98 + li * 38);
    });

    ctx.fillStyle = theme.accent;
    ctx.font = "600 20px system-ui, -apple-system, sans-serif";
    const subY = valLines.length > 1 ? ty + 162 : ty + 148;
    const subLines = wrapCanvasText(ctx, tile.sub, tileW - 56, 1);
    ctx.fillText(subLines[0] ?? tile.sub, tx + 28, subY);
  });

  // 5. Footer watermark
  ctx.fillStyle = theme.inkMuted;
  ctx.font = "600 22px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("Lumo Companion · Rekap Perjalanan Bulanan", W / 2, 1280);
}
