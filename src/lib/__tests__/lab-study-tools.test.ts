import { describe, expect, it } from "vitest";
import {
  createStarterStudyNotes,
  extractStudySubjects,
  filterStudyNotes,
  parseRichStudyBlocks,
  STUDY_NOTES_AI_PROMPT,
  type StudyNoteDoc,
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

  it("exposes an AI prompt aligned strictly with supported parser syntax", () => {
    expect(STUDY_NOTES_AI_PROMPT).toContain("$...$");
    expect(STUDY_NOTES_AI_PROMPT).toContain("$$...$$");
    expect(STUDY_NOTES_AI_PROMPT).toContain("mermaid");
    expect(STUDY_NOTES_AI_PROMPT).toContain("flowchart");
    expect(STUDY_NOTES_AI_PROMPT).toContain("jangan pakai ###");
  });
});

describe("extractStudySubjects & filterStudyNotes", () => {
  const sampleNotes: StudyNoteDoc[] = [
    {
      id: "1",
      title: "Hukum Newton",
      subject: "Fisika",
      content: "Gaya sama dengan $F = m \\cdot a$.",
      updatedAt: "2027-01-01T08:00:00.000Z",
    },
    {
      id: "2",
      title: "Integral Tentu",
      subject: "matematika",
      content: "Luas di bawah kurva $\\int_a^b f(x)dx$.",
      updatedAt: "2027-01-03T10:00:00.000Z",
    },
    {
      id: "3",
      title: "Termodinamika",
      subject: "fisika",
      content: "Hukum kekekalan energi dan kalor.",
      updatedAt: "2027-01-02T09:00:00.000Z",
    },
    {
      id: "4",
      title: "Catatan Bebas",
      subject: "",
      content: "Ringkasan umum.",
      updatedAt: "2027-01-01T05:00:00.000Z",
    },
  ];

  it("deduplicates and sorts subjects case-insensitively with Umum fallback", () => {
    expect(extractStudySubjects(sampleNotes)).toEqual([
      "Fisika",
      "matematika",
      "Umum",
    ]);
  });

  it("filters by title, content, and subject while sorting newest first", () => {
    expect(filterStudyNotes(sampleNotes).map((n) => n.id)).toEqual([
      "2",
      "3",
      "1",
      "4",
    ]);
    expect(
      filterStudyNotes(sampleNotes, { subject: "fisika" }).map((n) => n.id)
    ).toEqual(["3", "1"]);
    expect(
      filterStudyNotes(sampleNotes, { query: "kalor" }).map((n) => n.id)
    ).toEqual(["3"]);
    expect(
      filterStudyNotes(sampleNotes, { query: "integral", subject: "fisika" })
    ).toEqual([]);
  });
});
