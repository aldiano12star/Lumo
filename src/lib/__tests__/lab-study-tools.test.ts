import { describe, expect, it } from "vitest";
import {
  createStarterStudyNotes,
  parseRichStudyBlocks,
} from "@/lib/lab-study-tools";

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

  it("provides valid starter study notes with math and mermaid blocks", () => {
    const notes = createStarterStudyNotes("2027-01-02T00:00:00.000Z");
    expect(notes.length).toBeGreaterThanOrEqual(2);
    for (const note of notes) {
      expect(note.title.trim().length).toBeGreaterThan(0);
      const blocks = parseRichStudyBlocks(note.content);
      expect(blocks.some((b) => b.type === "mathBlock")).toBe(true);
      expect(blocks.some((b) => b.type === "mermaid")).toBe(true);
    }
  });
});
