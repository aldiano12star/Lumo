"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import { Plus, Sigma, Trash2 } from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { MermaidDiagramView } from "@/components/lab/MermaidDiagramView";
import { toast } from "@/components/ui/Toast";
import {
  loadNotesStore,
  MAX_STUDY_NOTES,
  parseRichStudyBlocks,
  saveNotesStore,
  type InlineTextSegment,
  type StudyNoteDoc,
} from "@/lib/lab-study-tools";

function renderKatexSafe(latex: string, displayMode: boolean): string {
  return katex.renderToString(latex, {
    displayMode,
    throwOnError: false,
    strict: false,
    trust: false, // Block javascript: URLs and raw HTML injections
  });
}

function renderInlineSegments(segments: InlineTextSegment[]) {
  return segments.map((seg, idx) => {
    if (seg.kind === "text") {
      return <span key={idx}>{seg.value}</span>;
    }
    return (
      <span
        key={idx}
        className="inline-block align-middle px-0.5"
        dangerouslySetInnerHTML={{ __html: renderKatexSafe(seg.latex, false) }}
      />
    );
  });
}

type ViewMode = "preview" | "edit" | "split";

export default function FormulaNotesCard() {
  const { state, setFlag, playSfx } = useLab();
  const [notes, setNotes] = useState<StudyNoteDoc[] | null>(null);
  const [activeNoteId, setActiveNoteId] = useState<string>("");
  const [viewMode, setViewMode] = useState<ViewMode>("preview");

  useEffect(() => {
    const loaded = loadNotesStore();
    setNotes(loaded);
    setActiveNoteId(loaded[0]?.id ?? "");
  }, []);

  const persistNotes = useCallback((next: StudyNoteDoc[]) => {
    setNotes(next);
    saveNotesStore(next);
  }, []);

  const activeNote =
    notes?.find((n) => n.id === activeNoteId) ?? notes?.[0] ?? null;

  const parsedBlocks = useMemo(() => {
    if (!activeNote) return [];
    return parseRichStudyBlocks(activeNote.content);
  }, [activeNote]);

  if (!state.flags.formulaNotes) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Catatan Rumus &amp; Diagram
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("formulaNotes", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  function handleAddNote() {
    if (!notes) return;
    if (notes.length >= MAX_STUDY_NOTES) {
      toast.info(`Maksimal ${MAX_STUDY_NOTES} catatan lokal.`);
      return;
    }
    const id = `note-${Date.now()}`;
    const created: StudyNoteDoc = {
      id,
      title: `Catatan Baru ${notes.length + 1}`,
      subject: "Umum",
      content: `# Judul Catatan\nTulis rumus inline seperti $a^2 + b^2 = c^2$ di sini.\n`,
      updatedAt: new Date().toISOString(),
    };
    const next = [created, ...notes];
    persistNotes(next);
    setActiveNoteId(id);
    setViewMode("edit");
    playSfx("complete");
  }

  function handleDeleteNote() {
    if (!notes || !activeNote) return;
    if (notes.length <= 1) {
      toast.info("Minimal harus tersisa 1 catatan.");
      return;
    }
    const next = notes.filter((n) => n.id !== activeNote.id);
    persistNotes(next);
    setActiveNoteId(next[0]?.id ?? "");
    playSfx("tap");
    toast.info("Catatan dihapus.");
  }

  function updateActiveNote(patch: Partial<StudyNoteDoc>) {
    if (!notes || !activeNote) return;
    const next = notes.map((n) =>
      n.id === activeNote.id
        ? { ...n, ...patch, updatedAt: new Date().toISOString() }
        : n
    );
    persistNotes(next);
  }

  function insertSnippet(snippet: string) {
    if (!activeNote) return;
    updateActiveNote({ content: `${activeNote.content.trimEnd()}\n\n${snippet}\n` });
    setViewMode((prev) => (prev === "preview" ? "split" : prev));
    playSfx("tap");
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Sigma className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Catatan Rumus &amp; Diagram
            </h2>
            <p className="text-xs text-ink-muted truncate">
              KaTeX + Mermaid strict • 100% aman XSS &amp; offline
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 3B
        </span>
      </div>

      {/* Note Switcher Pills */}
      {notes && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          <button
            type="button"
            onClick={handleAddNote}
            className="min-h-[44px] px-3 rounded-full bg-primary text-primary-foreground text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4 shrink-0" />
            <span>Baru</span>
          </button>

          {notes.map((n) => (
            <button
              key={n.id}
              type="button"
              aria-pressed={activeNote?.id === n.id}
              onClick={() => {
                setActiveNoteId(n.id);
                playSfx("tap");
              }}
              className={`min-h-[44px] px-3 rounded-full border text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer ${
                activeNote?.id === n.id
                  ? "border-primary bg-primary/10 text-primary"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {n.title}
            </button>
          ))}
        </div>
      )}

      {/* View Mode Segmented Switch */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-1.5 flex-1">
          {(
            [
              { id: "preview", label: "Pratinjau" },
              { id: "edit", label: "Edit" },
              { id: "split", label: "Bagi 2" },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              aria-pressed={viewMode === m.id}
              onClick={() => {
                setViewMode(m.id);
                playSfx("toggle");
              }}
              className={`min-h-[44px] px-2 rounded-xl border text-xs font-semibold cursor-pointer ${
                viewMode === m.id
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-edge bg-surface-container-low text-ink-secondary hover:text-ink"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleDeleteNote}
          aria-label="Hapus catatan aktif"
          className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-surface-container-low flex items-center justify-center text-ink-muted hover:text-danger cursor-pointer shrink-0"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {/* Snippet Chips */}
      {viewMode !== "preview" && activeNote && (
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => insertSnippet("$$\\frac{a}{b} = c$$")}
            className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low text-[11px] font-semibold text-ink cursor-pointer"
          >
            + Rumus $$
          </button>
          <button
            type="button"
            onClick={() => insertSnippet("Contoh inline $x^2 + y^2 = r^2$")}
            className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low text-[11px] font-semibold text-ink cursor-pointer"
          >
            + Inline $
          </button>
          <button
            type="button"
            onClick={() =>
              insertSnippet("```mermaid\nflowchart LR\n  A[Mulai] --> B[Selesai]\n```")
            }
            className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low text-[11px] font-semibold text-ink cursor-pointer"
          >
            + Flowchart Mermaid
          </button>
        </div>
      )}

      {/* Content Panes */}
      {activeNote && (
        <div
          className={`grid gap-3 ${
            viewMode === "split" ? "grid-cols-1 md:grid-cols-2" : "grid-cols-1"
          }`}
        >
          {(viewMode === "edit" || viewMode === "split") && (
            <div className="space-y-2">
              <input
                type="text"
                maxLength={80}
                value={activeNote.title}
                onChange={(e) => updateActiveNote({ title: e.target.value })}
                aria-label="Judul catatan"
                className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <textarea
                rows={10}
                value={activeNote.content}
                onChange={(e) => updateActiveNote({ content: e.target.value })}
                aria-label="Isi catatan rumus dan diagram"
                className="w-full px-3 py-2.5 rounded-xl border border-edge bg-surface-container-low text-xs font-mono text-ink leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary resize-y"
              />
            </div>
          )}

          {(viewMode === "preview" || viewMode === "split") && (
            <div className="rounded-2xl border border-edge bg-surface-container-low/70 p-4 space-y-3 overflow-x-auto">
              {parsedBlocks.map((block, idx) => {
                if (block.type === "heading") {
                  return block.level === 1 ? (
                    <h3 key={idx} className="text-base font-bold text-ink">
                      {block.text}
                    </h3>
                  ) : (
                    <h4 key={idx} className="text-sm font-bold text-primary">
                      {block.text}
                    </h4>
                  );
                }

                if (block.type === "bullet") {
                  return (
                    <p
                      key={idx}
                      className="text-xs text-ink leading-relaxed pl-3 relative before:content-['•'] before:absolute before:left-0 before:text-primary"
                    >
                      {renderInlineSegments(block.segments)}
                    </p>
                  );
                }

                if (block.type === "mathBlock") {
                  return (
                    <div
                      key={idx}
                      className="rounded-xl bg-card border border-edge/70 px-3 py-2.5 overflow-x-auto text-ink"
                      dangerouslySetInnerHTML={{
                        __html: renderKatexSafe(block.latex, true),
                      }}
                    />
                  );
                }

                if (block.type === "mermaid") {
                  return <MermaidDiagramView key={idx} code={block.code} />;
                }

                return (
                  <p key={idx} className="text-xs text-ink-secondary leading-relaxed">
                    {renderInlineSegments(block.segments)}
                  </p>
                );
              })}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
