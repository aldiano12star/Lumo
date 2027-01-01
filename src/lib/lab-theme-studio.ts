export const THEME_STUDIO_STORAGE_KEY = "lumo:lab:theme-studio:v1";

export type ThemePresetId =
  | "default"
  | "sage"
  | "ocean"
  | "lavender"
  | "amber"
  | "rose"
  | "custom";

export type RadiusScaleId = "sharp" | "balanced" | "soft";
export type FontScaleId = "compact" | "normal" | "comfortable";

export interface ThemeStudioConfig {
  presetId: ThemePresetId;
  customAccentHex: string;
  radiusScale: RadiusScaleId;
  fontScale: FontScaleId;
  grainEnabled: boolean;
  glassEnabled: boolean;
}

export interface ThemePresetMeta {
  id: Exclude<ThemePresetId, "custom">;
  label: string;
  lightHex: string;
  darkHex: string;
  amberHex: string;
}

export const THEME_STUDIO_PRESETS: readonly ThemePresetMeta[] = [
  { id: "default", label: "Terakota Lumo", lightHex: "#D86A4C", darkHex: "#E58267", amberHex: "#D98A2B" },
  { id: "sage", label: "Sage Tenang", lightHex: "#2E7D5B", darkHex: "#52B788", amberHex: "#C98B2B" },
  { id: "ocean", label: "Biru Fajar", lightHex: "#3E6B8E", darkHex: "#73A5C9", amberHex: "#D9922B" },
  { id: "lavender", label: "Senja Lavender", lightHex: "#6F5888", darkHex: "#A88FC4", amberHex: "#D8895C" },
  { id: "amber", label: "Madu Hangat", lightHex: "#B56D1B", darkHex: "#F0A848", amberHex: "#D86A4C" },
  { id: "rose", label: "Mawar Tanah", lightHex: "#B55563", darkHex: "#E08996", amberHex: "#D99A4E" },
] as const;

export const DEFAULT_THEME_STUDIO_CONFIG: ThemeStudioConfig = {
  presetId: "default",
  customAccentHex: "#D86A4C",
  radiusScale: "balanced",
  fontScale: "normal",
  grainEnabled: false,
  glassEnabled: false,
};

const VALID_PRESETS = new Set<string>([
  ...THEME_STUDIO_PRESETS.map((p) => p.id),
  "custom",
]);
const VALID_RADII = new Set<string>(["sharp", "balanced", "soft"]);
const VALID_FONTS = new Set<string>(["compact", "normal", "comfortable"]);

export function isValidHexColor(hex: string): boolean {
  return typeof hex === "string" && /^#[0-9a-fA-F]{6}$/.test(hex.trim());
}

function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.trim().replace("#", "");
  return {
    r: Number.parseInt(clean.slice(0, 2), 16),
    g: Number.parseInt(clean.slice(2, 4), 16),
    b: Number.parseInt(clean.slice(4, 6), 16),
  };
}

function adjustHexBrightness(hex: string, delta: number): string {
  const { r, g, b } = hexToRgb(hex);
  const clampByte = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  const toHex = (v: number) => clampByte(v).toString(16).padStart(2, "0");
  return `#${toHex(r + delta)}${toHex(g + delta)}${toHex(b + delta)}`;
}

/**
 * WCAG 2.1 relative luminance for #RRGGBB colors (0..1).
 */
export function computeRelativeLuminance(hex: string): number {
  if (!isValidHexColor(hex)) return 0.5;
  const { r, g, b } = hexToRgb(hex);
  const channel = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/**
 * Chooses crisp readable text color (#FFFBF4 or #1C201B) maximizing WCAG contrast ratio.
 */
export function computeReadableForeground(bgHex: string): "#FFFBF4" | "#1C201B" {
  const lumBg = computeRelativeLuminance(bgHex);
  const lumLight = computeRelativeLuminance("#FFFBF4");
  const lumDark = computeRelativeLuminance("#1C201B");

  const contrastLight = (Math.max(lumBg, lumLight) + 0.05) / (Math.min(lumBg, lumLight) + 0.05);
  const contrastDark = (Math.max(lumBg, lumDark) + 0.05) / (Math.min(lumBg, lumDark) + 0.05);

  return contrastDark >= contrastLight ? "#1C201B" : "#FFFBF4";
}

export function isDefaultThemeStudioConfig(config: ThemeStudioConfig): boolean {
  return (
    config.presetId === "default" &&
    config.radiusScale === "balanced" &&
    config.fontScale === "normal" &&
    !config.grainEnabled &&
    !config.glassEnabled
  );
}

/**
 * Builds inline CSS variables matching exact Lumo tokens in src/app/globals.css.
 */
export function buildThemeCssVariables(
  config: ThemeStudioConfig,
  isDark: boolean
): Record<string, string> {
  const preset =
    config.presetId === "custom"
      ? null
      : THEME_STUDIO_PRESETS.find((p) => p.id === config.presetId) ??
        THEME_STUDIO_PRESETS[0];

  const primary = preset
    ? isDark
      ? preset.darkHex
      : preset.lightHex
    : isValidHexColor(config.customAccentHex)
    ? config.customAccentHex.trim()
    : "#D86A4C";

  const hover = isDark
    ? adjustHexBrightness(primary, 18)
    : adjustHexBrightness(primary, -18);

  const vars: Record<string, string> = {
    "--primary": primary,
    "--primary-hover": hover,
    "--primary-foreground": computeReadableForeground(primary),
  };

  if (preset) {
    vars["--accent-amber"] = preset.amberHex;
  }

  return vars;
}

const FONT_SCALE_PCT: Record<FontScaleId, string> = {
  compact: "95%",
  normal: "100%",
  comfortable: "106%",
};

const MANAGED_CSS_VARS = [
  "--primary",
  "--primary-hover",
  "--primary-foreground",
  "--accent-amber",
] as const;

export function clearThemeStudioFromDom(): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  for (const v of MANAGED_CSS_VARS) {
    root.style.removeProperty(v);
  }
  root.style.removeProperty("font-size");
  root.removeAttribute("data-lumo-radius");
  root.removeAttribute("data-lumo-grain");
  root.removeAttribute("data-lumo-glass");
}

export function applyThemeStudioToDom(
  config: ThemeStudioConfig,
  isDark: boolean
): void {
  if (typeof document === "undefined") return;
  if (isDefaultThemeStudioConfig(config)) {
    clearThemeStudioFromDom();
    return;
  }

  const root = document.documentElement;
  if (config.presetId !== "default") {
    const vars = buildThemeCssVariables(config, isDark);
    for (const [k, v] of Object.entries(vars)) {
      root.style.setProperty(k, v);
    }
  } else {
    for (const v of MANAGED_CSS_VARS) {
      root.style.removeProperty(v);
    }
  }

  if (config.fontScale !== "normal") {
    root.style.fontSize = FONT_SCALE_PCT[config.fontScale];
  } else {
    root.style.removeProperty("font-size");
  }

  if (config.radiusScale !== "balanced") {
    root.setAttribute("data-lumo-radius", config.radiusScale);
  } else {
    root.removeAttribute("data-lumo-radius");
  }

  if (config.grainEnabled) {
    root.setAttribute("data-lumo-grain", "true");
  } else {
    root.removeAttribute("data-lumo-grain");
  }

  if (config.glassEnabled) {
    root.setAttribute("data-lumo-glass", "true");
  } else {
    root.removeAttribute("data-lumo-glass");
  }
}

export function normalizeThemeStudioConfig(raw: unknown): ThemeStudioConfig {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { ...DEFAULT_THEME_STUDIO_CONFIG };
  }
  const obj = raw as Record<string, unknown>;
  return {
    presetId:
      typeof obj.presetId === "string" && VALID_PRESETS.has(obj.presetId)
        ? (obj.presetId as ThemePresetId)
        : "default",
    customAccentHex:
      typeof obj.customAccentHex === "string" &&
      isValidHexColor(obj.customAccentHex)
        ? obj.customAccentHex.trim().toUpperCase()
        : "#D86A4C",
    radiusScale:
      typeof obj.radiusScale === "string" && VALID_RADII.has(obj.radiusScale)
        ? (obj.radiusScale as RadiusScaleId)
        : "balanced",
    fontScale:
      typeof obj.fontScale === "string" && VALID_FONTS.has(obj.fontScale)
        ? (obj.fontScale as FontScaleId)
        : "normal",
    grainEnabled: Boolean(obj.grainEnabled),
    glassEnabled: Boolean(obj.glassEnabled),
  };
}

export function loadThemeStudioConfig(): ThemeStudioConfig {
  if (typeof window === "undefined") return { ...DEFAULT_THEME_STUDIO_CONFIG };
  try {
    const raw = window.localStorage.getItem(THEME_STUDIO_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_THEME_STUDIO_CONFIG };
    return normalizeThemeStudioConfig(JSON.parse(raw));
  } catch {
    return { ...DEFAULT_THEME_STUDIO_CONFIG };
  }
}

export function saveThemeStudioConfig(config: ThemeStudioConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      THEME_STUDIO_STORAGE_KEY,
      JSON.stringify(config)
    );
  } catch {
    // Ignore storage issues
  }
}
