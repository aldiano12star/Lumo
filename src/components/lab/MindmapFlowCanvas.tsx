"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Background,
  BackgroundVariant,
  Controls,
  Handle,
  Position,
  ReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
  type OnNodesChange,
  type ReactFlowInstance,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import {
  MINDMAP_COLOR_META,
  type MindmapEdgeItem,
  type MindmapNodeColor,
  type MindmapNodeItem,
} from "@/lib/lab-study-tools";

interface LumoNodeData extends Record<string, unknown> {
  label: string;
  color: MindmapNodeColor;
  isRoot?: boolean;
}

type LumoFlowNode = Node<LumoNodeData, "lumoNode">;

function LumoCustomNode({ data, selected }: NodeProps<LumoFlowNode>) {
  const meta = MINDMAP_COLOR_META[data.color] ?? MINDMAP_COLOR_META.terracotta;
  return (
    <div
      className={`min-w-[116px] max-w-[190px] rounded-2xl border-2 px-3 py-2 text-center shadow-xs transition-shadow ${
        meta.bgClass
      } ${meta.borderClass} ${selected ? "ring-2 ring-primary ring-offset-2 ring-offset-surface" : ""}`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-2.5 !h-2.5 !bg-primary !border-card"
      />
      <p
        className={`text-xs leading-snug whitespace-pre-line break-words text-ink ${
          data.isRoot ? "font-extrabold" : "font-semibold"
        }`}
      >
        {data.label}
      </p>
      <Handle
        type="source"
        position={Position.Bottom}
        className="!w-2.5 !h-2.5 !bg-primary !border-card"
      />
    </div>
  );
}

const NODE_TYPES = {
  lumoNode: LumoCustomNode,
};

export interface MindmapFlowCanvasProps {
  nodes: MindmapNodeItem[];
  edges: MindmapEdgeItem[];
  selectedNodeId: string | null;
  fitViewToken: number;
  onSelectNode: (id: string | null) => void;
  onMoveNode: (id: string, x: number, y: number) => void;
  onConnectEdge: (source: string, target: string) => void;
}

export default function MindmapFlowCanvas({
  nodes,
  edges,
  selectedNodeId,
  fitViewToken,
  onSelectNode,
  onMoveNode,
  onConnectEdge,
}: MindmapFlowCanvasProps) {
  const rfRef = useRef<ReactFlowInstance<LumoFlowNode, Edge> | null>(null);
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const syncTheme = () => {
      setIsDark(document.documentElement.classList.contains("dark"));
    };
    syncTheme();
    const obs =
      typeof MutationObserver !== "undefined"
        ? new MutationObserver(syncTheme)
        : null;
    obs?.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => obs?.disconnect();
  }, []);

  useEffect(() => {
    if (fitViewToken <= 0) return;
    const t = window.setTimeout(() => {
      void rfRef.current?.fitView({ padding: 0.24, duration: 220 });
    }, 60);
    return () => window.clearTimeout(t);
  }, [fitViewToken]);

  const [localNodes, setLocalNodes] = useState<LumoFlowNode[]>([]);

  useEffect(() => {
    setLocalNodes(
      nodes.map((n) => ({
        id: n.id,
        type: "lumoNode",
        position: { x: n.x, y: n.y },
        selected: n.id === selectedNodeId,
        data: {
          label: n.label,
          color: n.color,
          isRoot: n.isRoot,
        },
      }))
    );
  }, [nodes, selectedNodeId]);

  const flowEdges: Edge[] = useMemo(
    () =>
      edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        type: "smoothstep",
        style: {
          stroke: isDark ? "#B8B0A4" : "#85786E",
          strokeWidth: 2,
        },
      })),
    [edges, isDark]
  );

  const handleNodesChange: OnNodesChange<LumoFlowNode> = (changes) => {
    setLocalNodes((prev) => changes.applyTo(prev));
    for (const ch of changes.toArray()) {
      if (ch.type === "select" && ch.selected) {
        onSelectNode(ch.id);
      }
    }
  };

  const handleConnect = (conn: Connection) => {
    if (conn.source && conn.target && conn.source !== conn.target) {
      onConnectEdge(conn.source, conn.target);
    }
  };

  return (
    <div
      style={{ touchAction: "none" }}
      className="w-full h-[380px] sm:h-[460px] rounded-2xl border border-edge overflow-hidden bg-surface-container-low"
    >
      <ReactFlow<LumoFlowNode, Edge>
        nodes={localNodes}
        edges={flowEdges}
        nodeTypes={NODE_TYPES}
        onInit={(inst) => {
          rfRef.current = inst;
          window.setTimeout(() => {
            void inst.fitView({ padding: 0.24 });
          }, 50);
        }}
        onNodesChange={handleNodesChange}
        onNodeDragStop={(_, node) =>
          onMoveNode(node.id, Math.round(node.position.x), Math.round(node.position.y))
        }
        onNodeClick={(_, node) => onSelectNode(node.id)}
        onPaneClick={() => onSelectNode(null)}
        onConnect={handleConnect}
        fitView
        minZoom={0.35}
        maxZoom={1.8}
        proOptions={{ hideAttribution: true }}
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={18}
          size={1.2}
          color={isDark ? "#3D4539" : "#D6C9B8"}
        />
        <Controls
          showInteractive={false}
          className="!bg-card !border-edge !rounded-xl !overflow-hidden"
        />
      </ReactFlow>
    </div>
  );
}
