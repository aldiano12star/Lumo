"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import {
  Download,
  GitBranch,
  LayoutGrid,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import { useLab } from "@/components/lab/LabProvider";
import { CenterModal } from "@/components/ui/CenterModal";
import { toast } from "@/components/ui/Toast";
import {
  computeRadialTreeLayout,
  createStarterMindmaps,
  exportMindmapJson,
  loadMindmapStore,
  MAX_MINDMAP_NODES,
  MINDMAP_COLOR_META,
  parseImportMindmapJson,
  saveMindmapStore,
  type MindmapDoc,
  type MindmapNodeColor,
  type MindmapStoreState,
} from "@/lib/lab-study-tools";

const MindmapFlowCanvas = dynamic(
  () => import("@/components/lab/MindmapFlowCanvas"),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[380px] sm:h-[460px] rounded-2xl border border-edge bg-surface-container-low flex items-center justify-center">
        <span className="text-xs text-ink-muted">Memuat kanvas mindmap...</span>
      </div>
    ),
  }
);

const COLOR_OPTIONS = Object.keys(MINDMAP_COLOR_META) as MindmapNodeColor[];

export default function MindmapCard() {
  const { state, setFlag, playSfx } = useLab();
  const [store, setStore] = useState<MindmapStoreState | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [fitViewToken, setFitViewToken] = useState(0);

  // Modals
  const [nodeEditorOpen, setNodeEditorOpen] = useState(false);
  const [nodeDraftLabel, setNodeDraftLabel] = useState("");
  const [nodeDraftColor, setNodeDraftColor] =
    useState<MindmapNodeColor>("terracotta");
  const [editorMode, setEditorMode] = useState<"create" | "edit">("create");

  const [newDocOpen, setNewDocOpen] = useState(false);
  const [newDocTitle, setNewDocTitle] = useState("");

  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [importErr, setImportErr] = useState<string | null>(null);

  useEffect(() => {
    setStore(loadMindmapStore());
  }, []);

  const persistStore = useCallback((next: MindmapStoreState) => {
    setStore(next);
    saveMindmapStore(next);
  }, []);

  if (!state.flags.mindmapCanvas) {
    return (
      <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs flex items-center justify-between gap-3">
        <div className="min-w-0 flex-1 space-y-0.5">
          <h2 className="text-base font-bold text-ink truncate">
            Kanvas Mindmap
          </h2>
          <p className="text-xs text-ink-muted">
            Sedang dinonaktifkan lewat saklar sandbox.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setFlag("mindmapCanvas", true);
            playSfx("toggle");
          }}
          className="min-h-[44px] px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold cursor-pointer shrink-0"
        >
          Aktifkan
        </button>
      </section>
    );
  }

  const activeDoc: MindmapDoc | null = store
    ? store.docs.find((d) => d.id === store.activeDocId) ?? store.docs[0] ?? null
    : null;

  const selectedNode =
    activeDoc?.nodes.find((n) => n.id === selectedNodeId) ?? null;

  const updateActiveDoc = (updater: (doc: MindmapDoc) => MindmapDoc) => {
    if (!store || !activeDoc) return;
    const nextDoc = updater({ ...activeDoc, updatedAt: new Date().toISOString() });
    persistStore({
      ...store,
      docs: store.docs.map((d) => (d.id === activeDoc.id ? nextDoc : d)),
    });
  };

  function handleOpenAddNode() {
    if (!activeDoc) return;
    if (activeDoc.nodes.length >= MAX_MINDMAP_NODES) {
      toast.info(`Maksimal ${MAX_MINDMAP_NODES} node per peta konsep.`);
      return;
    }
    setEditorMode("create");
    setNodeDraftLabel("");
    setNodeDraftColor("sage");
    setNodeEditorOpen(true);
    playSfx("tap");
  }

  function handleOpenEditNode() {
    if (!selectedNode) {
      toast.info("Ketuk salah satu node di kanvas terlebih dulu.");
      return;
    }
    setEditorMode("edit");
    setNodeDraftLabel(selectedNode.label);
    setNodeDraftColor(selectedNode.color);
    setNodeEditorOpen(true);
    playSfx("tap");
  }

  function handleSaveNode(e: React.FormEvent) {
    e.preventDefault();
    if (!activeDoc) return;
    const clean = nodeDraftLabel.trim();
    if (!clean) {
      toast.info("Isi teks node terlebih dulu.");
      return;
    }

    if (editorMode === "edit" && selectedNode) {
      updateActiveDoc((doc) => ({
        ...doc,
        nodes: doc.nodes.map((n) =>
          n.id === selectedNode.id
            ? { ...n, label: clean.slice(0, 120), color: nodeDraftColor }
            : n
        ),
      }));
      playSfx("complete");
    } else {
      const parent =
        selectedNode ?? activeDoc.nodes.find((n) => n.isRoot) ?? activeDoc.nodes[0];
      const newId = `node-${Date.now()}`;
      updateActiveDoc((doc) => {
        const nextNodes = [
          ...doc.nodes,
          {
            id: newId,
            label: clean.slice(0, 120),
            color: nodeDraftColor,
            x: (parent?.x ?? 0) + 120,
            y: (parent?.y ?? 0) + 120,
          },
        ];
        const nextEdges = parent
          ? [...doc.edges, { id: `e-${parent.id}-${newId}`, source: parent.id, target: newId }]
          : doc.edges;
        return {
          ...doc,
          nodes: computeRadialTreeLayout(nextNodes, nextEdges),
          edges: nextEdges,
        };
      });
      setSelectedNodeId(newId);
      setFitViewToken((t) => t + 1);
      playSfx("habitStep", { step: 3, total: 5 });
    }

    setNodeEditorOpen(false);
  }

  function handleDeleteNode() {
    if (!activeDoc || !selectedNode) {
      toast.info("Ketuk node yang ingin dihapus.");
      return;
    }
    if (activeDoc.nodes.length <= 1) {
      toast.info("Minimal harus tersisa 1 node utama.");
      return;
    }
    updateActiveDoc((doc) => ({
      ...doc,
      nodes: doc.nodes.filter((n) => n.id !== selectedNode.id),
      edges: doc.edges.filter(
        (e) => e.source !== selectedNode.id && e.target !== selectedNode.id
      ),
    }));
    setSelectedNodeId(null);
    playSfx("tap");
    toast.info("Node dihapus.");
  }

  function handleAutoLayout() {
    if (!activeDoc) return;
    updateActiveDoc((doc) => ({
      ...doc,
      nodes: computeRadialTreeLayout(doc.nodes, doc.edges),
    }));
    setFitViewToken((t) => t + 1);
    playSfx("toggle");
  }

  function handleCreateDoc(e: React.FormEvent) {
    e.preventDefault();
    if (!store) return;
    const title = newDocTitle.trim();
    if (!title) {
      toast.info("Ketik judul peta konsep baru.");
      return;
    }
    const id = `map-${Date.now()}`;
    const doc: MindmapDoc = {
      id,
      title: title.slice(0, 80),
      nodes: [
        {
          id: `${id}-root`,
          label: title.slice(0, 60),
          color: "terracotta",
          x: 0,
          y: 0,
          isRoot: true,
        },
      ],
      edges: [],
      updatedAt: new Date().toISOString(),
    };
    persistStore({ docs: [doc, ...store.docs], activeDocId: id });
    setSelectedNodeId(`${id}-root`);
    setNewDocTitle("");
    setNewDocOpen(false);
    setFitViewToken((t) => t + 1);
    playSfx("complete");
  }

  function handleLoadPresets() {
    if (!store) return;
    const starters = createStarterMindmaps();
    const existingIds = new Set(store.docs.map((d) => d.id));
    const missing = starters.filter((s) => !existingIds.has(s.id));
    if (missing.length === 0) {
      persistStore({ ...store, activeDocId: starters[0].id });
      toast.info("Peta preset sudah tersedia.");
    } else {
      persistStore({
        docs: [...store.docs, ...missing],
        activeDocId: missing[0].id,
      });
      toast.success(`${missing.length} peta preset ditambahkan.`);
    }
    setFitViewToken((t) => t + 1);
    playSfx("toggle");
  }

  function handleExportJson() {
    if (!activeDoc) return;
    const blob = new Blob([exportMindmapJson(activeDoc)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `lumo-mindmap-${activeDoc.id}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    playSfx("complete");
    toast.success("Peta konsep diekspor (JSON).");
  }

  function handleImportJson() {
    if (!store) return;
    const res = parseImportMindmapJson(importText);
    if (!res.ok) {
      setImportErr(res.error);
      return;
    }
    const newDoc: MindmapDoc = {
      ...res.doc,
      id: `imp-${Date.now()}`,
      updatedAt: new Date().toISOString(),
    };
    persistStore({ docs: [newDoc, ...store.docs], activeDocId: newDoc.id });
    setImportOpen(false);
    setImportText("");
    setImportErr(null);
    setFitViewToken((t) => t + 1);
    playSfx("questWin");
    toast.success(`Peta "${newDoc.title}" berhasil diimpor!`);
  }

  return (
    <section className="rounded-3xl border border-edge bg-card p-4 sm:p-5 shadow-xs space-y-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <GitBranch className="h-5 w-5 text-primary shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-bold text-ink truncate">
              Kanvas Mindmap
            </h2>
            <p className="text-xs text-ink-muted truncate">
              {activeDoc
                ? `${activeDoc.nodes.length} node • Ketuk node lalu + Tambah Cabang`
                : "Peta konsep interaktif offline"}
            </p>
          </div>
        </div>
        <span className="px-2.5 py-1 rounded-full bg-success/15 text-success text-[10px] font-semibold whitespace-nowrap shrink-0">
          Gel. 3B
        </span>
      </div>

      {/* Doc Switcher & File Controls */}
      {store && (
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            aria-label="Pilih peta konsep"
            value={activeDoc?.id ?? ""}
            onChange={(e) => {
              persistStore({ ...store, activeDocId: e.target.value });
              setSelectedNodeId(null);
              setFitViewToken((t) => t + 1);
              playSfx("tap");
            }}
            className="flex-1 min-w-[160px] min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-primary"
          >
            {store.docs.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setNewDocOpen(true)}
            className="min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink cursor-pointer whitespace-nowrap"
          >
            + Peta
          </button>
          <button
            type="button"
            onClick={handleLoadPresets}
            className="min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low hover:bg-surface-container text-xs font-semibold text-ink-secondary hover:text-ink cursor-pointer whitespace-nowrap"
          >
            Preset
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            aria-label="Ekspor JSON Mindmap"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-surface-container-low flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
          >
            <Download className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setImportErr(null);
              setImportOpen(true);
            }}
            aria-label="Impor JSON Mindmap"
            className="min-h-[44px] min-w-[44px] rounded-xl border border-edge bg-surface-container-low flex items-center justify-center text-ink-secondary hover:text-ink cursor-pointer"
          >
            <Upload className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Interactive Canvas */}
      {activeDoc ? (
        <MindmapFlowCanvas
          nodes={activeDoc.nodes}
          edges={activeDoc.edges}
          selectedNodeId={selectedNodeId}
          fitViewToken={fitViewToken}
          onSelectNode={setSelectedNodeId}
          onMoveNode={(id, x, y) => {
            updateActiveDoc((doc) => ({
              ...doc,
              nodes: doc.nodes.map((n) => (n.id === id ? { ...n, x, y } : n)),
            }));
          }}
          onConnectEdge={(source, target) => {
            updateActiveDoc((doc) => {
              if (doc.edges.some((e) => e.source === source && e.target === target)) {
                return doc;
              }
              return {
                ...doc,
                edges: [
                  ...doc.edges,
                  { id: `e-${source}-${target}-${Date.now()}`, source, target },
                ],
              };
            });
            playSfx("toggle");
          }}
        />
      ) : null}

      {/* Mobile-Friendly Action Toolbar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        <button
          type="button"
          onClick={handleOpenAddNode}
          className="min-h-[44px] px-3 rounded-xl bg-primary text-primary-foreground text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" />
          <span>Cabang</span>
        </button>
        <button
          type="button"
          onClick={handleOpenEditNode}
          disabled={!selectedNode}
          className="min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <Pencil className="h-3.5 w-3.5 shrink-0" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          onClick={handleAutoLayout}
          className="min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-xs font-semibold text-ink flex items-center justify-center gap-1.5 cursor-pointer"
        >
          <LayoutGrid className="h-3.5 w-3.5 text-primary shrink-0" />
          <span>Auto-Tata</span>
        </button>
        <button
          type="button"
          onClick={handleDeleteNode}
          disabled={!selectedNode}
          className="min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-xs font-semibold text-danger flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-45"
        >
          <Trash2 className="h-3.5 w-3.5 shrink-0" />
          <span>Hapus</span>
        </button>
      </div>

      {/* Node Add/Edit Modal */}
      <CenterModal
        isOpen={nodeEditorOpen}
        title={editorMode === "edit" ? "Edit Node" : "Tambah Cabang Node"}
        onClose={() => setNodeEditorOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleSaveNode} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-semibold text-ink-secondary">
              Label Node
            </span>
            <textarea
              rows={2}
              maxLength={120}
              value={nodeDraftLabel}
              onChange={(e) => setNodeDraftLabel(e.target.value)}
              placeholder="Mis. Rumus Sudut Rangkap..."
              className="w-full px-3 py-2.5 rounded-xl border border-edge bg-surface-container-low text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary resize-none"
            />
          </label>
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-ink-secondary">Warna</p>
            <div className="flex flex-wrap gap-1.5">
              {COLOR_OPTIONS.map((c) => {
                const meta = MINDMAP_COLOR_META[c];
                return (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={nodeDraftColor === c}
                    onClick={() => setNodeDraftColor(c)}
                    className={`min-h-[44px] px-3 rounded-xl border text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                      nodeDraftColor === c
                        ? "border-primary bg-primary/10 text-primary"
                        : "border-edge bg-surface-container-low text-ink-secondary"
                    }`}
                  >
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: meta.dotHex }}
                    />
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-sm font-semibold cursor-pointer"
          >
            Simpan Node
          </button>
        </form>
      </CenterModal>

      {/* New Map Modal */}
      <CenterModal
        isOpen={newDocOpen}
        title="Peta Konsep Baru"
        onClose={() => setNewDocOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <form onSubmit={handleCreateDoc} className="space-y-3">
          <input
            type="text"
            maxLength={80}
            value={newDocTitle}
            onChange={(e) => setNewDocTitle(e.target.value)}
            placeholder="Mis. Bab Termokimia..."
            className="w-full min-h-[44px] px-3 rounded-xl border border-edge bg-surface-container-low text-sm text-ink focus:outline-none focus:ring-2 focus:ring-primary"
          />
          <button
            type="submit"
            className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-sm font-semibold cursor-pointer"
          >
            Buat Peta
          </button>
        </form>
      </CenterModal>

      {/* Import JSON Modal */}
      <CenterModal
        isOpen={importOpen}
        title="Impor JSON Mindmap"
        onClose={() => setImportOpen(false)}
        maxWidthClass="max-w-sm"
      >
        <div className="space-y-3">
          <textarea
            rows={4}
            value={importText}
            onChange={(e) => {
              setImportText(e.target.value);
              setImportErr(null);
            }}
            placeholder='Tempel isi JSON hasil ekspor {"doc": {...}}'
            className="w-full px-3 py-2.5 rounded-xl border border-edge bg-surface-container-low text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary resize-none"
          />
          {importErr && (
            <p className="text-xs font-medium text-danger">{importErr}</p>
          )}
          <button
            type="button"
            onClick={handleImportJson}
            className="w-full min-h-[44px] rounded-full bg-primary text-primary-foreground text-sm font-semibold cursor-pointer"
          >
            Impor Peta
          </button>
        </div>
      </CenterModal>
    </section>
  );
}
