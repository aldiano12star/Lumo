"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";
import {
  Check,
  Copy,
  Eye,
  Plus,
  Search,
  Sigma,
  Trash2,
  X,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { MermaidDiagramView } from "@/components/lab/MermaidDiagramView";
import { CenterModal } from "@/components/ui/CenterModal";
import { toast } from "@/components/ui/Toast";
import {
  extractStudySubjects,
  filterStudyNotes,
  loadNotesStore,
  MAX_STUDY_NOTES,
  parseRichStudyBlocks,
  saveNotesStore,
  STUDY_NOTES_AI_PROMPT,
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
  const [searchQuery, setSearchQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("ALL");
  const [promptCopied, setPromptCopied] = useState(false);
  const [promptModalOpen, setPromptModalOpen] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const loaded = loadNotesStore();
    setNotes(loaded);
    setActiveNoteId(loaded[0]?.id ?? "");

    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const persistNotes = useCallback((next: StudyNoteDoc[]) => {
    setNotes(next);
    saveNotesStore(next);
  }, []);

  const subjects = useMemo(
    () => (notes ? extractStudySubjects(notes) : []),
    [notes]
  );

  const filteredNotes = useMemo(
    () =>
      notes
        ? filterStudyNotes(notes, {
            query: searchQuery,
            subject: subjectFilter === "ALL" ? "" : subjectFilter,
          })
        : [],
    [notes, searchQuery, subjectFilter]
  );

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

  function markCopied() {
    setPromptCopied(true);
    playSfx("toggle");
    toast.success("Prompt AI tersalin! Tinggal tempel ke AI pilihanmu.");
    if (copyTimerRef.current !== null) {
      window.clearTimeout(copyTimerRef.current);
    }
    copyTimerRef.current = window.setTimeout(() => {
      setPromptCopied(false);
      copyTimerRef.current = null;
    }, 2200);
  }

  async function handleCopyPrompt() {
    if (
      typeof navigator !== "undefined" &&
      navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function"
    ) {
      try {
        await navigator.clipboard.writeText(STUDY_NOTES_AI_PROMPT);
        markCopied();
        return;
      } catch {
        // Fallback to manual copy modal when browser blocks clipboard access
      }
    }
    setPromptModalOpen(true);
    toast.info("Clipboard diblokir browser — salin manual dari kotak teks ya.");
  }

  function handleAddNote() {
    if (!notes) return;
    if (notes.length >= MAX_STUDY_NOTES) {
      toast.info(`Maksimal ${MAX_STUDY_NOTES} catatan lokal.`);
      return;
    }
    const id = `note-${Date.now()}`;
    const defaultSubject =
      subjectFilter !== "ALL" && subjectFilter.trim() ? subjectFilter : "Umum";
    const created: StudyNoteDoc = {
      id,
      title: `Catatan Baru ${notes.length + 1}`,
      subject: defaultSubject,
      content: `# Judul Catatan\nTulis rumus inline seperti $a^2 + b^2 = c^2$ di sini.\n`,
      updatedAt: new Date().toISOString(),
    };
    const next = [created, ...notes];
    persistNotes(next);
    setActiveNoteId(id);
    setSearchQuery("");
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
    updateActiveNote({
      content: `${activeNote.content.trimEnd()}\n\n${snippet}\n`,
    });
    setViewMode((prev) => (prev === "preview" ? "split" : prev));
    playSfx("tap");
  }

  const hasActiveFilter = searchQuery.trim() !== "" || subjectFilter !== "ALL";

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

      {/* Top Actions: New Note + Copy/View AI Prompt */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleAddNote}
          className="min-h-[44px] px-3.5 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Catatan Baru</span>
        </button>

        <button
          type="button"
          onClick={() => void handleCopyPrompt()}
          className={`min-h-[44px] px-3.5 rounded-full border text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${
            promptCopied
              ? "border-success/40 bg-success/15 text-success"
              : "border-edge bg-surface-container-low hover:bg-surface-container text-ink"
          }`}
        >
          {promptCopied ? (
            <>
              <Check className="h-4 w-4 shrink-0" />
              <span>Prompt Tersalin!</span>
            </>
          ) : (
            <>
              <Copy className="h-4 w-4 text-primary shrink-0" />
              <span>Salin Prompt AI</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setPromptModalOpen(true);
            playSfx("tap");
          }}
          className="min-h-[44px] px-3 rounded-full border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink-secondary hover:text-ink flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <Eye className="h-4 w-4 shrink-0" />
          <span>Lihat Prompt</span>
        </button>
      </div>

      {/* Search & Subject Filter (Scales cleanly to 40+ notes on 375px) */}
      {notes && (
        <div className="space-y-2">
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_170px] gap-2">
            <div className="relative flex items-center">
              <Search className="h-4 w-4 text-ink-muted pointer-events-none absolute left-3" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, mapel, atau isi..."
                aria-label="Cari catatan rumus"
                className="w-full min-h-[44px] pl-9 pr-10 rounded-xl border border-edge bg-surface-container-low text-xs text-ink placeholder:text-ink-muted focus:outline-none focus:ring-2 focus:ring-primary"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Bersihkan pencarian catatan"
                  className="absolute right-0 min-h-[44px] min-w-[44px] flex items-center justify-center text-ink-muted hover:text-ink cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              aria-label="Filter mata pelajaran catatan"
              className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-primary"
            >
              <option value="ALL">Semua Mapel ({notes.length})</option>
              {subjects.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          {/* Compact Bounded Vertical Note List */}
          <div className="rounded-2xl border border-edge bg-surface-container-low/60 overflow-hidden">
            {filteredNotes.length === 0 ? (
              <div className="px-3.5 py-5 text-center space-y-2.5">
                <p className="text-xs text-ink-muted">
                  Tidak ada catatan yang cocok dengan pencarianmu.
                </p>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      setSubjectFilter("ALL");
                      playSfx("tap");
                    }}
                    className="min-h-[44px] px-4 rounded-full border border-edge bg-card hover:bg-surface-container text-xs font-semibold text-primary cursor-pointer"
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            ) : (
              <ul
                aria-label="Daftar catatan rumus"
                className="max-h-[220px] overflow-y-auto divide-y divide-edge/50"
              >
                {filteredNotes.map((n) => {
                  const isActive = activeNote?.id === n.id;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        aria-pressed={isActive}
                        onClick={() => {
                          setActiveNoteId(n.id);
                          playSfx("tap");
                        }}
                        className={`w-full min-h-[46px] px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors cursor-pointer ${
                          isActive
                            ? "bg-primary/12 text-ink"
                            : "hover:bg-surface-container/60 text-ink-secondary"
                        }`}
                      >
                        <span className="min-w-0 flex-1 flex flex-col gap-0.5">
                          <span
                            className={`text-xs truncate ${
                              isActive ? "font-bold text-primary" : "font-semibold text-ink"
                            }`}
                          >
                            {n.title}
                          </span>
                          <span className="text-[10px] text-ink-muted truncate">
                            {n.subject || "Umum"}
                          </span>
                        </span>
                        {isActive && (
                          <span className="px-2 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-semibold whitespace-nowrap shrink-0">
                            Aktif
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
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
              insertSnippet(
                '```mermaid\nflowchart LR\n  A["Mulai"] --> B["Selesai"]\n```'
              )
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
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={activeNote.title}
                  onChange={(e) => updateActiveNote({ title: e.target.value })}
                  aria-label="Judul catatan"
                  placeholder="Judul catatan"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm font-bold text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <input
                  type="text"
                  maxLength={40}
                  value={activeNote.subject}
                  onChange={(e) => updateActiveNote({ subject: e.target.value })}
                  aria-label="Mata pelajaran catatan"
                  placeholder="Mapel (mis. Fisika)"
                  className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-xs font-medium text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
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
                  <p
                    key={idx}
                    className="text-xs text-ink-secondary leading-relaxed"
                  >
                    {renderInlineSegments(block.segments)}
                  </p>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* AI Prompt Preview / Manual Copy Fallback Modal */}
      <CenterModal
        isOpen={promptModalOpen}
        title="Prompt AI Catatan Rumus"
        onClose={() => setPromptModalOpen(false)}
        closeLabel="Tutup prompt AI"
        maxWidthClass="max-w-md"
        headerIcon={<Copy className="h-5 w-5 text-primary shrink-0" />}
        footer={
          <button
            type="button"
            onClick={() => void handleCopyPrompt()}
            className="w-full min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground hover:bg-primary-hover text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            {promptCopied ? (
              <>
                <Check className="h-4 w-4 shrink-0" />
                <span>Prompt Tersalin!</span>
              </>
            ) : (
              <>
                <Copy className="h-4 w-4 shrink-0" />
                <span>Salin Prompt</span>
              </>
            )}
          </button>
        }
      >
        <div className="space-y-2.5">
          <p className="text-xs text-ink-secondary leading-relaxed">
            Tempel prompt ini ke AI pilihanmu, lalu ganti bagian{" "}
            <strong className="text-ink">[tulis topik / bab di sini]</strong>.
            Hasilnya langsung cocok dengan renderer KaTeX &amp; Mermaid Lumo.
          </p>
          <textarea
            readOnly
            rows={11}
            value={STUDY_NOTES_AI_PROMPT}
            onFocus={(e) => e.currentTarget.select()}
            aria-label="Teks prompt AI untuk catatan rumus"
            className="w-full px-3 py-2.5 rounded-xl border border-edge bg-surface-container-low text-xs text-ink leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary resize-none"
          />
        </div>
      </CenterModal>
    </section>
  );
}
