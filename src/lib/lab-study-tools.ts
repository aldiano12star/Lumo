export const MINDMAP_STORAGE_KEY = "lumo:lab:mindmap:v1";
export const NOTES_STORAGE_KEY = "lumo:lab:notes:v1";
export const MAX_MINDMAP_NODES = 120;
export const MAX_MINDMAP_DOCS = 20;
export const MAX_STUDY_NOTES = 40;

// ==========================================
// 1. MINDMAP DATA, PRESETS & AUTO-LAYOUT
// ==========================================

export type MindmapNodeColor =
  | "terracotta"
  | "amber"
  | "sage"
  | "slate"
  | "plum";

export const MINDMAP_COLOR_META: Record<
  MindmapNodeColor,
  { label: string; dotHex: string; borderClass: string; bgClass: string }
> = {
  terracotta: {
    label: "Terakota",
    dotHex: "#D86A4C",
    borderClass: "border-[#D86A4C] dark:border-[#E58267]",
    bgClass: "bg-[#FDF0EB] dark:bg-[#3A251F]",
  },
  amber: {
    label: "Madu",
    dotHex: "#D98A2B",
    borderClass: "border-[#D98A2B] dark:border-[#F0A848]",
    bgClass: "bg-[#FCF3E1] dark:bg-[#382E1B]",
  },
  sage: {
    label: "Sage",
    dotHex: "#2E7D5B",
    borderClass: "border-[#2E7D5B] dark:border-[#52B788]",
    bgClass: "bg-[#E9F3EE] dark:bg-[#1E3128]",
  },
  slate: {
    label: "Biru Fajar",
    dotHex: "#5C809E",
    borderClass: "border-[#5C809E] dark:border-[#7AA0BE]",
    bgClass: "bg-[#ECF2F7] dark:bg-[#202E39]",
  },
  plum: {
    label: "Senja",
    dotHex: "#8B6A82",
    borderClass: "border-[#8B6A82] dark:border-[#B493AB]",
    bgClass: "bg-[#F4EDF2] dark:bg-[#332630]",
  },
};

export interface MindmapNodeItem {
  id: string;
  label: string;
  color: MindmapNodeColor;
  x: number;
  y: number;
  isRoot?: boolean;
}

export interface MindmapEdgeItem {
  id: string;
  source: string;
  target: string;
}

export interface MindmapDoc {
  id: string;
  title: string;
  nodes: MindmapNodeItem[];
  edges: MindmapEdgeItem[];
  updatedAt: string;
}

export interface MindmapStoreState {
  docs: MindmapDoc[];
  activeDocId: string;
}

const VALID_COLORS = new Set<string>(Object.keys(MINDMAP_COLOR_META));

export function isMindmapNodeColor(val: unknown): val is MindmapNodeColor {
  return typeof val === "string" && VALID_COLORS.has(val);
}

/**
 * Deterministic radial/tiered BFS layout so nodes never overlap or produce NaN.
 */
export function computeRadialTreeLayout(
  nodes: MindmapNodeItem[],
  edges: MindmapEdgeItem[]
): MindmapNodeItem[] {
  if (nodes.length === 0) return [];
  if (nodes.length === 1) {
    return [{ ...nodes[0], x: 0, y: 0 }];
  }

  const nodeIds = new Set(nodes.map((n) => n.id));
  const adjacency = new Map<string, string[]>();
  const inDegree = new Map<string, number>();

  for (const n of nodes) {
    adjacency.set(n.id, []);
    inDegree.set(n.id, 0);
  }
  for (const e of edges) {
    if (!nodeIds.has(e.source) || !nodeIds.has(e.target) || e.source === e.target) {
      continue;
    }
    adjacency.get(e.source)!.push(e.target);
    inDegree.set(e.target, (inDegree.get(e.target) ?? 0) + 1);
  }

  const explicitRoot = nodes.find((n) => n.isRoot);
  const zeroInRoot = nodes.find((n) => (inDegree.get(n.id) ?? 0) === 0);
  const root = explicitRoot ?? zeroInRoot ?? nodes[0];

  const depthMap = new Map<string, number>();
  const queue: string[] = [root.id];
  depthMap.set(root.id, 0);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    const currDepth = depthMap.get(curr) ?? 0;
    for (const next of adjacency.get(curr) ?? []) {
      if (!depthMap.has(next)) {
        depthMap.set(next, currDepth + 1);
        queue.push(next);
      }
    }
  }

  // Assign disconnected nodes to ring 1 so nothing stacks at origin
  for (const n of nodes) {
    if (!depthMap.has(n.id)) {
      depthMap.set(n.id, 1);
    }
  }

  const rings = new Map<number, MindmapNodeItem[]>();
  for (const n of nodes) {
    const d = depthMap.get(n.id) ?? 1;
    const list = rings.get(d) ?? [];
    list.push(n);
    rings.set(d, list);
  }

  const posMap = new Map<string, { x: number; y: number }>();
  posMap.set(root.id, { x: 0, y: 0 });

  rings.forEach((ringNodes, depth) => {
    if (depth === 0) return;
    const count = ringNodes.length;
    const radius = 195 + (depth - 1) * 165;
    ringNodes.forEach((node, idx) => {
      const angle = (Math.PI * 2 * idx) / count - Math.PI / 2;
      const x = Math.round(Math.cos(angle) * radius * 1.15);
      const y = Math.round(Math.sin(angle) * radius * 0.92);
      posMap.set(node.id, {
        x: Number.isFinite(x) ? x : 0,
        y: Number.isFinite(y) ? y : 0,
      });
    });
  });

  return nodes.map((n) => {
    const p = posMap.get(n.id) ?? { x: 0, y: 0 };
    return { ...n, x: p.x, y: p.y };
  });
}

export function createStarterMindmaps(nowIso: string = new Date().toISOString()): MindmapDoc[] {
  const trigNodes = computeRadialTreeLayout(
    [
      { id: "trig-root", label: "Trigonometri\n& Fungsi", color: "terracotta", x: 0, y: 0, isRoot: true },
      { id: "trig-1", label: "Identitas Pythagoras\nsin²x + cos²x = 1", color: "amber", x: 0, y: 0 },
      { id: "trig-2", label: "Komposisi\n(f ∘ g)(x) = f(g(x))", color: "sage", x: 0, y: 0 },
      { id: "trig-3", label: "Fungsi Invers\nSimetris y = x", color: "slate", x: 0, y: 0 },
      { id: "trig-4", label: "Lingkaran\nPusat = 2× Keliling", color: "plum", x: 0, y: 0 },
    ],
    [
      { id: "e-t1", source: "trig-root", target: "trig-1" },
      { id: "e-t2", source: "trig-root", target: "trig-2" },
      { id: "e-t3", source: "trig-root", target: "trig-3" },
      { id: "e-t4", source: "trig-root", target: "trig-4" },
    ]
  );

  const jawaNodes = computeRadialTreeLayout(
    [
      { id: "jw-root", label: "Bahasa Jawa\nKelas XI", color: "amber", x: 0, y: 0, isRoot: true },
      { id: "jw-1", label: "Paugeran Sriwedari\nEjaan Baku Aksara", color: "terracotta", x: 0, y: 0 },
      { id: "jw-2", label: "Pasangan &\nSandhangan Swara", color: "sage", x: 0, y: 0 },
      { id: "jw-3", label: "Tembang Durma\n7 Gatra Semangat", color: "slate", x: 0, y: 0 },
      { id: "jw-4", label: "Pranatacara &\nKrama Inggil", color: "plum", x: 0, y: 0 },
    ],
    [
      { id: "e-j1", source: "jw-root", target: "jw-1" },
      { id: "e-j2", source: "jw-root", target: "jw-2" },
      { id: "e-j3", source: "jw-root", target: "jw-3" },
      { id: "e-j4", source: "jw-root", target: "jw-4" },
    ]
  );

  return [
    {
      id: "preset-trig-fungsi",
      title: "Peta Konsep Trigonometri & Fungsi",
      nodes: trigNodes,
      edges: [
        { id: "e-t1", source: "trig-root", target: "trig-1" },
        { id: "e-t2", source: "trig-root", target: "trig-2" },
        { id: "e-t3", source: "trig-root", target: "trig-3" },
        { id: "e-t4", source: "trig-root", target: "trig-4" },
      ],
      updatedAt: nowIso,
    },
    {
      id: "preset-b-jawa",
      title: "Peta Konsep Bahasa Jawa",
      nodes: jawaNodes,
      edges: [
        { id: "e-j1", source: "jw-root", target: "jw-1" },
        { id: "e-j2", source: "jw-root", target: "jw-2" },
        { id: "e-j3", source: "jw-root", target: "jw-3" },
        { id: "e-j4", source: "jw-root", target: "jw-4" },
      ],
      updatedAt: nowIso,
    },
  ];
}

function normalizeMindmapDoc(raw: unknown, fallbackIso: string): MindmapDoc | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const id = typeof obj.id === "string" && obj.id.trim() ? obj.id.trim().slice(0, 64) : "";
  const title =
    typeof obj.title === "string" && obj.title.trim()
      ? obj.title.trim().slice(0, 80)
      : "";
  if (!id || !title || !Array.isArray(obj.nodes)) return null;

  const nodes: MindmapNodeItem[] = [];
  const nodeIds = new Set<string>();
  for (const n of obj.nodes) {
    if (nodes.length >= MAX_MINDMAP_NODES) break;
    if (!n || typeof n !== "object" || Array.isArray(n)) continue;
    const rn = n as Record<string, unknown>;
    const nid = typeof rn.id === "string" && rn.id.trim() ? rn.id.trim().slice(0, 64) : "";
    const label =
      typeof rn.label === "string" && rn.label.trim()
        ? rn.label.trim().slice(0, 120)
        : "";
    if (!nid || !label || nodeIds.has(nid)) continue;
    nodeIds.add(nid);
    nodes.push({
      id: nid,
      label,
      color: isMindmapNodeColor(rn.color) ? rn.color : "terracotta",
      x: typeof rn.x === "number" && Number.isFinite(rn.x) ? rn.x : 0,
      y: typeof rn.y === "number" && Number.isFinite(rn.y) ? rn.y : 0,
      isRoot: Boolean(rn.isRoot),
    });
  }
  if (nodes.length === 0) return null;

  const edges: MindmapEdgeItem[] = [];
  const edgeIds = new Set<string>();
  if (Array.isArray(obj.edges)) {
    for (const e of obj.edges) {
      if (!e || typeof e !== "object" || Array.isArray(e)) continue;
      const re = e as Record<string, unknown>;
      const eid =
        typeof re.id === "string" && re.id.trim()
          ? re.id.trim().slice(0, 80)
          : `${String(re.source)}->${String(re.target)}`;
      const source = typeof re.source === "string" ? re.source : "";
      const target = typeof re.target === "string" ? re.target : "";
      if (
        !nodeIds.has(source) ||
        !nodeIds.has(target) ||
        source === target ||
        edgeIds.has(eid)
      ) {
        continue;
      }
      edgeIds.add(eid);
      edges.push({ id: eid, source, target });
    }
  }

  return {
    id,
    title,
    nodes,
    edges,
    updatedAt:
      typeof obj.updatedAt === "string" && obj.updatedAt.trim()
        ? obj.updatedAt
        : fallbackIso,
  };
}

export function normalizeMindmapStore(raw: unknown): MindmapStoreState {
  const nowIso = new Date().toISOString();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    const docs = createStarterMindmaps(nowIso);
    return { docs, activeDocId: docs[0].id };
  }
  const obj = raw as Record<string, unknown>;
  const docs: MindmapDoc[] = [];
  const docIds = new Set<string>();
  if (Array.isArray(obj.docs)) {
    for (const item of obj.docs) {
      if (docs.length >= MAX_MINDMAP_DOCS) break;
      const doc = normalizeMindmapDoc(item, nowIso);
      if (!doc || docIds.has(doc.id)) continue;
      docIds.add(doc.id);
      docs.push(doc);
    }
  }
  if (docs.length === 0) {
    const starters = createStarterMindmaps(nowIso);
    return { docs: starters, activeDocId: starters[0].id };
  }
  const activeDocId =
    typeof obj.activeDocId === "string" && docIds.has(obj.activeDocId)
      ? obj.activeDocId
      : docs[0].id;
  return { docs, activeDocId };
}

export function loadMindmapStore(): MindmapStoreState {
  if (typeof window === "undefined") {
    return normalizeMindmapStore(null);
  }
  try {
    const raw = window.localStorage.getItem(MINDMAP_STORAGE_KEY);
    if (!raw) return normalizeMindmapStore(null);
    return normalizeMindmapStore(JSON.parse(raw));
  } catch {
    return normalizeMindmapStore(null);
  }
}

export function saveMindmapStore(store: MindmapStoreState): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(MINDMAP_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // Ignore storage quota issues
  }
}

export function exportMindmapJson(doc: MindmapDoc): string {
  return JSON.stringify({ version: 1, doc }, null, 2);
}

export function parseImportMindmapJson(
  rawJson: string
): { ok: true; doc: MindmapDoc } | { ok: false; error: string } {
  const trimmed = rawJson.trim();
  if (!trimmed) return { ok: false, error: "Teks JSON masih kosong." };

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    return { ok: false, error: "Format JSON tidak valid." };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "JSON harus berupa objek peta konsep." };
  }

  const candidate =
    "doc" in parsed && (parsed as Record<string, unknown>).doc
      ? (parsed as Record<string, unknown>).doc
      : parsed;

  if (
    candidate &&
    typeof candidate === "object" &&
    Array.isArray((candidate as Record<string, unknown>).nodes) &&
    ((candidate as Record<string, unknown>).nodes as unknown[]).length >
      MAX_MINDMAP_NODES
  ) {
    return {
      ok: false,
      error: `Maksimal ${MAX_MINDMAP_NODES} node per peta konsep.`,
    };
  }

  const doc = normalizeMindmapDoc(candidate, new Date().toISOString());
  if (!doc) {
    return {
      ok: false,
      error: "Struktur node/title peta konsep tidak valid.",
    };
  }

  return { ok: true, doc };
}

// ==========================================
// 2. RICH STUDY NOTES (KATEX + MERMAID SAFE PARSER)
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

export function saveNotesStore(notes: StudyNoteDoc[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(notes));
  } catch {
    // Ignore storage issues
  }
}
