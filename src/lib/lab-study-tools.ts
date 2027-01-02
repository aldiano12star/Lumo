export const NOTES_STORAGE_KEY = "lumo:lab:notes:v1";
export const MAX_STUDY_NOTES = 40;

/**
 * General AI prompt strictly aligned with the syntax supported by parseRichStudyBlocks
 * (# / ## headings, - bullets, inline $...$, display $$...$$, and optional ```mermaid flowcharts).
 */
export const STUDY_NOTES_AI_PROMPT = `Buatkan ringkasan materi belajar yang rapi dan siap tempel ke editor catatan Lumo.

Aturan format WAJIB:
- Gunakan heading tingkat 1 (# Judul) dan tingkat 2 (## Subjudul) saja (jangan pakai ###).
- Gunakan daftar poin diawali tanda strip dan spasi (- poin).
- Tulis rumus inline di antara satu tanda dolar ($...$) dalam satu baris.
- Tulis rumus blok terpisah di antara dua tanda dolar ($$...$$) dengan sintaks KaTeX standar tanpa macro kustom.
- Jika membantu alur konsep, tambahkan maksimal 1 diagram opsional di dalam blok \`\`\`mermaid menggunakan flowchart TD atau flowchart LR dengan label node sederhana dalam tanda kutip, contoh: A["Input x"] --> B["Hasil"].
- Jangan gunakan tabel Markdown, teks tebal bintang ganda, tag HTML mentah, ataupun kalimat pembuka dan penutup. Tulis langsung isi catatannya saja.

Materi yang ingin dirangkum: [tulis topik / bab di sini]`;

// ==========================================
// RICH STUDY NOTES (KATEX + MERMAID SAFE PARSER)
// ==========================================

export interface StudyNoteDoc {
  id: string;
  title: string;
  subject: string;
  content: string;
  updatedAt: string;
}

export type InlineTextSegment =
  | { kind: "text"; value: string }
  | { kind: "mathInline"; latex: string };

export type RichStudyBlock =
  | { type: "heading"; level: 1 | 2; text: string }
  | { type: "bullet"; segments: InlineTextSegment[] }
  | { type: "paragraph"; segments: InlineTextSegment[] }
  | { type: "mathBlock"; latex: string }
  | { type: "mermaid"; code: string };

function parseInlineMathSegments(line: string): InlineTextSegment[] {
  const segments: InlineTextSegment[] = [];
  const regex = /\$([^$\n]+?)\$/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(line)) !== null) {
    if (match.index > lastIndex) {
      segments.push({ kind: "text", value: line.slice(lastIndex, match.index) });
    }
    const expr = match[1].trim();
    if (expr) {
      segments.push({ kind: "mathInline", latex: expr });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < line.length) {
    segments.push({ kind: "text", value: line.slice(lastIndex) });
  }

  return segments.length > 0 ? segments : [{ kind: "text", value: line }];
}

/**
 * Splits study markdown into safe typed AST blocks (zero raw HTML passthrough).
 */
export function parseRichStudyBlocks(markdown: string): RichStudyBlock[] {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: RichStudyBlock[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i += 1;
      continue;
    }

    // Mermaid fenced code block
    if (trimmed.startsWith("```mermaid")) {
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1; // skip closing fence
      const code = codeLines.join("\n").trim();
      if (code) blocks.push({ type: "mermaid", code });
      continue;
    }

    // Display math block $$ ... $$ (single-line or multi-line)
    if (trimmed.startsWith("$$")) {
      if (trimmed.length > 4 && trimmed.endsWith("$$")) {
        const latex = trimmed.slice(2, -2).trim();
        if (latex) blocks.push({ type: "mathBlock", latex });
        i += 1;
        continue;
      }
      const mathLines: string[] = [];
      const firstRest = trimmed.slice(2).trim();
      if (firstRest) mathLines.push(firstRest);
      i += 1;
      while (i < lines.length) {
        const mLine = lines[i].trim();
        if (mLine.endsWith("$$")) {
          const lastPart = mLine.slice(0, -2).trim();
          if (lastPart) mathLines.push(lastPart);
          i += 1;
          break;
        }
        mathLines.push(lines[i]);
        i += 1;
      }
      const latex = mathLines.join("\n").trim();
      if (latex) blocks.push({ type: "mathBlock", latex });
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push({ type: "heading", level: 2, text: trimmed.slice(3).trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push({ type: "heading", level: 1, text: trimmed.slice(2).trim() });
      i += 1;
      continue;
    }

    if (trimmed.startsWith("- ")) {
      blocks.push({
        type: "bullet",
        segments: parseInlineMathSegments(trimmed.slice(2).trim()),
      });
      i += 1;
      continue;
    }

    blocks.push({
      type: "paragraph",
      segments: parseInlineMathSegments(trimmed),
    });
    i += 1;
  }

  return blocks;
}

export function createStarterStudyNotes(
  nowIso: string = new Date().toISOString()
): StudyNoteDoc[] {
  return [
    {
      id: "note-trig-fungsi",
      title: "Ringkasan Fungsi & Trigonometri",
      subject: "Matematika Wajib",
      updatedAt: nowIso,
      content: `# Identitas Utama
Identitas Pythagoras berasal dari lingkaran satuan dengan jari-jari $r = 1$:
$$\\sin^2\\theta + \\cos^2\\theta = 1$$

## Komposisi & Invers
- Jika $f(x)$ memiliki invers $f^{-1}(x)$, maka $(f \\circ f^{-1})(x) = x$.
- Alur pengerjaan fungsi komposisi $(f \\circ g)(x)$:

\`\`\`mermaid
flowchart LR
  A[Input x] --> B["Fungsi g(x)"]
  B --> C["Fungsi f(g(x))"]
\`\`\`

## Rumus Cepat Sudut Lingkaran
$$\\text{Sudut Pusat} = 2 \\times \\text{Sudut Keliling}$$`,
    },
    {
      id: "note-alur-ujian",
      title: "Alur Belajar Efektif Ujian",
      subject: "Strategi Belajar",
      updatedAt: nowIso,
      content: `# Target Konsistensi Ringan
Rumus progres pohon habit bulanan memakai target sehat $80\\%$:
$$\\text{Skor} = \\min\\left(100, \\frac{\\text{Selesai}}{0.8 \\times \\text{Target Bulan}} \\times 100\\right)$$

## Siklus Ingatan Anti-Lupa
- Baca ringkasan inti $15$ menit
- Ubah poin penting ke kartu FSRS
- Review ulang saat jadwal jatuh tempo

\`\`\`mermaid
flowchart LR
  P[Pahami Konsep] --> F[Buat Kartu FSRS]
  F --> R[Review Terjadwal]
  R --> M[Ingatan Kuat]
\`\`\``,
    },
  ];
}

export function normalizeNotesStore(raw: unknown): StudyNoteDoc[] {
  const nowIso = new Date().toISOString();
  if (!Array.isArray(raw)) return createStarterStudyNotes(nowIso);

  const notes: StudyNoteDoc[] = [];
  const ids = new Set<string>();
  for (const item of raw) {
    if (notes.length >= MAX_STUDY_NOTES) break;
    if (!item || typeof item !== "object" || Array.isArray(item)) continue;
    const obj = item as Record<string, unknown>;
    const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim().slice(0, 64) : "";
    const title =
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title.trim().slice(0, 80)
        : "";
    if (!id || !title || ids.has(id)) continue;
    ids.add(id);
    notes.push({
      id,
      title,
      subject:
        typeof obj.subject === "string" && obj.subject.trim()
          ? obj.subject.trim().slice(0, 40)
          : "Umum",
      content: typeof obj.content === "string" ? obj.content.slice(0, 10_000) : "",
      updatedAt:
        typeof obj.updatedAt === "string" && obj.updatedAt.trim()
          ? obj.updatedAt
          : nowIso,
    });
  }

  return notes.length > 0 ? notes : createStarterStudyNotes(nowIso);
}

export function loadNotesStore(): StudyNoteDoc[] {
  if (typeof window === "undefined") return createStarterStudyNotes();
  try {
    const raw = window.localStorage.getItem(NOTES_STORAGE_KEY);
    if (!raw) return createStarterStudyNotes();
    return normalizeNotesStore(JSON.parse(raw));
  } catch {
    return createStarterStudyNotes();
  }
}

export function extractStudySubjects(notes: readonly StudyNoteDoc[]): string[] {
  const byLower = new Map<string, string>();
  for (const note of notes) {
    const cleaned = note.subject.trim() || "Umum";
    const key = cleaned.toLowerCase();
    if (!byLower.has(key)) {
      byLower.set(key, cleaned);
    }
  }
  return Array.from(byLower.values()).sort((a, b) =>
    a.localeCompare(b, "id", { sensitivity: "base" })
  );
}

export interface StudyNotesFilterOptions {
  query?: string;
  subject?: string;
}

export function filterStudyNotes(
  notes: readonly StudyNoteDoc[],
  options: StudyNotesFilterOptions = {}
): StudyNoteDoc[] {
  const needle = (options.query ?? "").trim().toLowerCase();
  const subjectFilter = (options.subject ?? "").trim().toLowerCase();
  const filterBySubject = subjectFilter !== "" && subjectFilter !== "all";

  return notes
    .filter((note) => {
      const noteSubject = (note.subject.trim() || "Umum").toLowerCase();
      if (filterBySubject && noteSubject !== subjectFilter) {
        return false;
      }
      if (!needle) return true;
      return (
        note.title.toLowerCase().includes(needle) ||
        noteSubject.includes(needle) ||
        note.content.toLowerCase().includes(needle)
      );
    })
    .sort((a, b) => {
      const tA = Date.parse(a.updatedAt);
      const tB = Date.parse(b.updatedAt);
      const safeA = Number.isFinite(tA) ? tA : 0;
      const safeB = Number.isFinite(tB) ? tB : 0;
      return safeB - safeA;
    });
}

export function saveNotesStore(notes: StudyNoteDoc[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage issues
  }
}
