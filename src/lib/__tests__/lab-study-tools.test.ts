import { describe, expect, it } from "vitest";
import {
  computeRadialTreeLayout,
  createStarterMindmaps,
  exportMindmapJson,
  parseImportMindmapJson,
  parseRichStudyBlocks,
} from "@/lib/lab-study-tools";
import {
  computePeakFocusAnalytics,
  type FocusSessionLog,
} from "@/lib/lab-focus-analytics";

describe("Mindmap layout & JSON import", () => {
  it("computes finite non-overlapping coordinates via computeRadialTreeLayout", () => {
    const [doc] = createStarterMindmaps("2027-01-02T00:00:00.000Z");
    const laidOut = computeRadialTreeLayout(doc.nodes, doc.edges);

    expect(laidOut.length).toBe(doc.nodes.length);
    const coords = new Set<string>();
    for (const n of laidOut) {
      expect(Number.isFinite(n.x)).toBe(true);
      expect(Number.isFinite(n.y)).toBe(true);
      coords.add(`${n.x},${n.y}`);
    }
    expect(coords.size).toBe(laidOut.length);
  });

  it("validates mindmap JSON imports and rejects corrupt or oversized docs", () => {
    const [doc] = createStarterMindmaps("2027-01-02T00:00:00.000Z");
    const exported = exportMindmapJson(doc);
    const ok = parseImportMindmapJson(exported);
    expect(ok.ok).toBe(true);

    expect(parseImportMindmapJson("{broken").ok).toBe(false);
    expect(parseImportMindmapJson('{"title":"No nodes"}').ok).toBe(false);

    const tooMany = {
      id: "big",
      title: "Too Big",
      nodes: Array.from({ length: 125 }, (_, i) => ({
        id: `n-${i}`,
        label: `Node ${i}`,
        color: "sage",
        x: 0,
        y: 0,
      })),
      edges: [],
    };
    expect(parseImportMindmapJson(JSON.stringify(tooMany)).ok).toBe(false);
  });
});

describe("parseRichStudyBlocks", () => {
  it("separates headings, bullets, inline math, display math, and mermaid blocks safely", () => {
    const md = `# Judul
Paragraf dengan $x^2 + 1$ di dalamnya.
- Poin $a = b$
$$\\sin^2 x + \\cos^2 x = 1$$
\`\`\`mermaid
flowchart LR
  A --> B
\`\`\``;

    const blocks = parseRichStudyBlocks(md);
    expect(blocks[0]).toEqual({ type: "heading", level: 1, text: "Judul" });
    expect(blocks[1]).toEqual({
      type: "paragraph",
      segments: [
        { kind: "text", value: "Paragraf dengan " },
        { kind: "mathInline", latex: "x^2 + 1" },
        { kind: "text", value: " di dalamnya." },
      ],
    });
    expect(blocks[2].type).toBe("bullet");
    expect(blocks[3]).toEqual({
      type: "mathBlock",
      latex: "\\sin^2 x + \\cos^2 x = 1",
    });
    expect(blocks[4]).toEqual({
      type: "mermaid",
      code: "flowchart LR\n  A --> B",
    });
  });
});

describe("computePeakFocusAnalytics", () => {
  it("returns clean empty state with no sessions", () => {
    const res = computePeakFocusAnalytics([]);
    expect(res.goldenHour).toBeNull();
    expect(res.goldenBlock).toBeNull();
    expect(res.totalCompletedSessions).toBe(0);
    expect(res.totalFocusMinutes).toBe(0);
    expect(res.overallCompletionRate).toBe(0);
  });

  it("identifies golden WIB hour and calculates completion rate accurately", () => {
    const sessions: FocusSessionLog[] = [
      {
        id: "s1",
        startedAtIso: "2027-01-01T12:00:00Z",
        endedAtIso: "2027-01-01T12:25:00Z",
        wibHour: 19,
        durationMinutes: 25,
        plannedMinutes: 25,
        status: "completed",
      },
      {
        id: "s2",
        startedAtIso: "2027-01-02T12:00:00Z",
        endedAtIso: "2027-01-02T12:30:00Z",
        wibHour: 19,
        durationMinutes: 30,
        plannedMinutes: 30,
        status: "completed",
      },
      {
        id: "s3",
        startedAtIso: "2027-01-02T01:00:00Z",
        endedAtIso: "2027-01-02T01:05:00Z",
        wibHour: 8,
        durationMinutes: 5,
        plannedMinutes: 25,
        status: "aborted",
      },
    ];

    const res = computePeakFocusAnalytics(sessions);
    expect(res.goldenHour?.hour).toBe(19);
    expect(res.goldenHour?.totalMinutes).toBe(55);
    expect(res.goldenBlock?.id).toBe("night");
    expect(res.totalCompletedSessions).toBe(2);
    expect(res.totalAbortedSessions).toBe(1);
    expect(res.overallCompletionRate).toBe(67);
    expect(res.insightText).toContain("19:00–20:00 WIB");
  });
});
