import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  computeEyeOffset,
  mapExpressionToMood,
  resolveMascotAccessory,
} from "@/lib/lumo-mascot";

describe("computeEyeOffset", () => {
  it("returns (0, 0) at center or on invalid inputs", () => {
    expect(computeEyeOffset({ x: 50, y: 50 }, { x: 50, y: 50 }, 4)).toEqual({
      x: 0,
      y: 0,
    });
    expect(
      computeEyeOffset({ x: Number.NaN, y: 10 }, { x: 0, y: 0 }, 4)
    ).toEqual({ x: 0, y: 0 });
    expect(
      computeEyeOffset({ x: 100, y: 100 }, { x: 0, y: 0 }, 0)
    ).toEqual({ x: 0, y: 0 });
  });

  it("tracks direction accurately and clamps magnitude within maxRadius", () => {
    const right = computeEyeOffset({ x: 500, y: 100 }, { x: 100, y: 100 }, 3.5);
    expect(right.x).toBeCloseTo(3.5, 4);
    expect(right.y).toBeCloseTo(0, 4);

    const up = computeEyeOffset({ x: 100, y: -500 }, { x: 100, y: 100 }, 3.5);
    expect(up.x).toBeCloseTo(0, 4);
    expect(up.y).toBeCloseTo(-3.5, 4);

    const diag = computeEyeOffset({ x: 999, y: 999 }, { x: 0, y: 0 }, 3.5);
    expect(Math.hypot(diag.x, diag.y)).toBeLessThanOrEqual(3.5001);
  });
});

describe("resolveMascotAccessory", () => {
  it("respects explicit override before auto rules", () => {
    expect(
      resolveMascotAccessory({
        mood: "happy",
        weatherGroup: "rain",
        isFocusing: true,
        override: "none",
      })
    ).toBe("none");

    expect(
      resolveMascotAccessory({
        mood: "calm",
        override: "crown",
      })
    ).toBe("crown");
  });

  it("maps focus, rain/storm, sleepy, and proud moods automatically", () => {
    expect(
      resolveMascotAccessory({ mood: "calm", isFocusing: true })
    ).toBe("glasses");
    expect(
      resolveMascotAccessory({ mood: "happy", weatherGroup: "rain" })
    ).toBe("umbrella");
    expect(
      resolveMascotAccessory({ mood: "happy", weatherGroup: "storm" })
    ).toBe("umbrella");
    expect(resolveMascotAccessory({ mood: "sleepy" })).toBe("sleepCap");
    expect(resolveMascotAccessory({ mood: "proud" })).toBe("crown");
    expect(resolveMascotAccessory({ mood: "calm" })).toBe("none");
  });

  it("maps legacy expressions into 6 mascot moods", () => {
    expect(mapExpressionToMood("IDLE")).toBe("calm");
    expect(mapExpressionToMood("HAPPY")).toBe("happy");
    expect(mapExpressionToMood("CHEER")).toBe("excited");
    expect(mapExpressionToMood("SLEEPY")).toBe("sleepy");
    expect(mapExpressionToMood("FOCUS")).toBe("focus");
    expect(mapExpressionToMood("BRIEFING")).toBe("proud");
  });
});

describe("public/icons/lumo-badge-96.png", () => {
  it("is a valid 96x96 RGBA transparent PNG", () => {
    const filePath = path.join(
      process.cwd(),
      "public",
      "icons",
      "lumo-badge-96.png"
    );
    const buf = fs.readFileSync(filePath);
    // PNG signature
    expect(Array.from(buf.subarray(0, 8))).toEqual([
      137, 80, 78, 71, 13, 10, 26, 10,
    ]);
    // IHDR chunk starts at offset 8 -> type at 12..16, width at 16..20, height at 20..24, bitDepth 24, colorType 25
    expect(buf.subarray(12, 16).toString("ascii")).toBe("IHDR");
    expect(buf.readUInt32BE(16)).toBe(96);
    expect(buf.readUInt32BE(20)).toBe(96);
    expect(buf[24]).toBe(8); // 8-bit
    expect(buf[25]).toBe(6); // RGBA (with alpha transparency)
  });
});
