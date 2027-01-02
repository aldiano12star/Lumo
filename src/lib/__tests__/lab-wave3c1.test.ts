import { describe, expect, it } from "vitest";
import {
  buildThemeCssVariables,
  computeReadableForeground,
  DEFAULT_THEME_STUDIO_CONFIG,
  isValidHexColor,
} from "@/lib/lab-theme-studio";

describe("Live Theme Studio math", () => {
  it("validates hex colors and picks WCAG-readable foreground colors", () => {
    expect(isValidHexColor("#D86A4C")).toBe(true);
    expect(isValidHexColor("red")).toBe(false);
    expect(isValidHexColor("#12345")).toBe(false);

    // Bright yellow background requires dark ink
    expect(computeReadableForeground("#F7E36A")).toBe("#1C201B");
    // Dark navy background requires light ink
    expect(computeReadableForeground("#1E2A3B")).toBe("#FFFBF4");
  });

  it("builds valid CSS variables matching globals.css token names", () => {
    const vars = buildThemeCssVariables(
      { ...DEFAULT_THEME_STUDIO_CONFIG, presetId: "ocean" },
      false
    );
    expect(vars["--primary"]).toBe("#3E6B8E");
    expect(vars["--primary-hover"]).toBeDefined();
    expect(vars["--primary-foreground"]).toBe("#FFFBF4");
    expect(vars["--accent-amber"]).toBeDefined();
  });
});
