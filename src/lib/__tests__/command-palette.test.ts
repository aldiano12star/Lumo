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
    expect(parseLabTabParam("memories")).toBe("data");
    expect(parseLabTabParam("integration")).toBe("audio");
    expect(parseLabTabParam("sistem")).toBe("all");
    expect(parseLabTabParam("permainan")).toBe("all");
    expect(parseLabTabParam("hacker-tab")).toBe("all");
    expect(parseLabTabParam(undefined)).toBe("all");
    expect(parseLabTabParam(null)).toBe("all");
  });
});
