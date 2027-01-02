import { describe, expect, it } from "vitest";
import {
  COMMAND_PALETTE_ITEMS,
  parseLabTabParam,
  VALID_LAB_TABS,
} from "@/lib/command-palette";

describe("command-palette catalog", () => {
  it("contains unique IDs and non-empty keywords for every item", () => {
    const ids = new Set<string>();
    for (const item of COMMAND_PALETTE_ITEMS) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      expect(item.label.trim().length).toBeGreaterThan(0);
      expect(item.keywords.length).toBeGreaterThan(0);
    }
  });

  it("uses valid routes for all navigation items", () => {
    const hrefItems = COMMAND_PALETTE_ITEMS.filter((i) => i.href);
    expect(hrefItems.length).toBeGreaterThanOrEqual(10);
    for (const item of hrefItems) {
      expect(item.href!.startsWith("/")).toBe(true);
    }
  });

  it("validates /lab ?tab= query param safely", () => {
    for (const tab of VALID_LAB_TABS) {
      expect(parseLabTabParam(tab)).toBe(tab);
    }
    expect(parseLabTabParam(["games", "study"])).toBe("all");
    expect(parseLabTabParam("belajar")).toBe("study");
    expect(parseLabTabParam("zen")).toBe("relaksasi");
    expect(parseLabTabParam("rehat")).toBe("relaksasi");
    expect(parseLabTabParam("bubble")).toBe("relaksasi");
    expect(parseLabTabParam("memories")).toBe("data");
    expect(parseLabTabParam("integration")).toBe("bot");
    expect(parseLabTabParam("audio")).toBe("bot");
    expect(parseLabTabParam("telegram")).toBe("bot");
    expect(parseLabTabParam("sistem")).toBe("all");
    expect(parseLabTabParam("permainan")).toBe("all");
    expect(parseLabTabParam("hacker-tab")).toBe("all");
    expect(parseLabTabParam(undefined)).toBe("all");
    expect(parseLabTabParam(null)).toBe("all");
  });

  it("exposes the 3-slot BGM and mute commands without legacy noise presets", () => {
    const ids = COMMAND_PALETTE_ITEMS.map((item) => item.id);
    expect(ids).toContain("audio-mute");
    expect(ids).toContain("audio-next-track");
    expect(ids).toContain("bgm-idle-1");
    expect(ids).toContain("bgm-idle-2");
    expect(ids).toContain("bgm-focus-1");
    expect(ids).toContain("lab-relaksasi");
    expect(ids).not.toContain("preset-idle-cozy");
    expect(ids).not.toContain("preset-rain-focus");
    expect(ids).not.toContain("preset-night-calm");
  });
});
