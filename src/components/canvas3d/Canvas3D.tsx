import React, { useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph3D, { type ForceGraph3DInstance } from '3d-force-graph';
import * as THREE from 'three';
import { Focus, Layers, Tag } from 'lucide-react';
import { useGraphStore } from '../../store/useGraphStore';
import type { EdgeData, GroupData, NodeData } from '../../types/graph';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { createTextPillSprite, disposeObjectTextures } from './spriteHelper';

interface Graph3DNode {
  id: string;
  nodeData: NodeData;
  color: string;
  groupId: string | null;
  val: number;
  x?: number;
  y?: number;
  z?: number;
  vx?: number;
  vy?: number;
  vz?: number;
}

interface Graph3DLink {
  id: string;
  source: string | Graph3DNode;
  target: string | Graph3DNode;
  edgeData: EdgeData;
  color: string;
}

function getEndpointId(endpoint: string | Graph3DNode): string {
  return typeof endpoint === 'string' ? endpoint : endpoint.id;
}

export function Canvas3D(): React.ReactElement {
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const searchQuery = useGraphStore((s) => s.searchQuery);
  const focusNode3DTrigger = useGraphStore((s) => s.focusNode3DTrigger);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const clearSelection = useGraphStore((s) => s.clearSelection);

  const { isMobile, isCoarsePointer } = useMediaQuery();
  const lowPowerGpu = isMobile || isCoarsePointer;

  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<ForceGraph3DInstance<Graph3DNode, Graph3DLink> | null>(null);
  const positionCacheRef = useRef<Map<string, { x: number; y: number; z: number }>>(new Map());

  const [showLabels, setShowLabels] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(
    selectedNodeIds.length === 1 ? selectedNodeIds[0] : null,
  );

  // Keep focusedNodeId synced when selection changes externally
  useEffect(() => {
    if (selectedNodeIds.length === 1) {
      setFocusedNodeId(selectedNodeIds[0]);
    } else if (selectedNodeIds.length === 0) {
      setFocusedNodeId(null);
    }
  }, [selectedNodeIds]);

  const groupMap = useMemo(() => new Map<string, GroupData>(groups.map((g) => [g.id, g])), [groups]);

  const { highlightNodes, highlightLinks } = useMemo(() => {
    const hNodes = new Set<string>();
    const hLinks = new Set<string>();
    const targetId = focusedNodeId;
    if (!targetId) return { highlightNodes: hNodes, highlightLinks: hLinks };

    hNodes.add(targetId);
    for (const edge of edges) {
      if (edge.sourceId === targetId || edge.targetId === targetId) {
        hLinks.add(edge.id);
        hNodes.add(edge.sourceId);
        hNodes.add(edge.targetId);
      }
    }
    return { highlightNodes: hNodes, highlightLinks: hLinks };
  }, [focusedNodeId, edges]);

  const highlightNodesRef = useRef(highlightNodes);
  const highlightLinksRef = useRef(highlightLinks);
  const focusedNodeIdRef = useRef(focusedNodeId);
  const showLabelsRef = useRef(showLabels);
  const searchQueryRef = useRef(searchQuery.trim().toLowerCase());

  highlightNodesRef.current = highlightNodes;
  highlightLinksRef.current = highlightLinks;
  focusedNodeIdRef.current = focusedNodeId;
  showLabelsRef.current = showLabels;
  searchQueryRef.current = searchQuery.trim().toLowerCase();

  // Initialize ForceGraph3D once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialW = container.clientWidth || window.innerWidth;
    const initialH = container.clientHeight || window.innerHeight;

    const fg = new ForceGraph3D<Graph3DNode, Graph3DLink>(container, {
      controlType: 'orbit',
      rendererConfig: {
        antialias: !lowPowerGpu,
        powerPreference: 'high-performance',
        alpha: false,
      },
    });

    fg.width(initialW)
      .height(initialH)
      .backgroundColor('#0B1120')
      .showNavInfo(false)
      .nodeResolution(lowPowerGpu ? 8 : 12)
      .nodeRelSize(6)
      .nodeVal((n) => n.val)
      .nodeOpacity(0.92)
      .linkOpacity(0.7)
      .linkCurvature((l) => (l.edgeData.type === 'relation' ? 0.18 : 0))
      .linkDirectionalArrowRelPos(1)
      .linkDirectionalArrowLength((l) => (l.edgeData.direction === 'none' ? 0 : 4.5))
      .linkDirectionalParticleColor((l) => l.color)
      .linkDirectionalParticleWidth(2)
      .onNodeClick((node) => {
        setFocusedNodeId(node.id);
        selectSingleNode(node.id, !isMobile);
        const x = node.x ?? 0;
        const y = node.y ?? 0;
        const z = node.z ?? 0;
        const distance = 140;
        const distRatio = 1 + distance / Math.hypot(x, y, z || 1);
        fg.cameraPosition(
          {
            x: x * distRatio || distance,
            y: y * distRatio || 35,
            z: z * distRatio || distance,
          },
          { x, y, z },
          800,
        );
      })
      .onBackgroundClick(() => {
        setFocusedNodeId(null);
        clearSelection();
      });

    // Mobile GPU pixel ratio cap & disable shadows
    const renderer = fg.renderer();
    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPowerGpu ? 1.25 : 2));
      renderer.shadowMap.enabled = false;
    }

    // Group cluster force: gently pull nodes sharing the same groupId together
    fg.d3Force('groupCluster', (alpha: number) => {
      const currentData = fg.graphData();
      const centroids = new Map<string, { x: number; y: number; z: number; count: number }>();

      for (const n of currentData.nodes) {
        if (!n.groupId) continue;
        const entry = centroids.get(n.groupId) ?? { x: 0, y: 0, z: 0, count: 0 };
        entry.x += n.x ?? 0;
        entry.y += n.y ?? 0;
        entry.z += n.z ?? 0;
        entry.count += 1;
        centroids.set(n.groupId, entry);
      }

      for (const c of centroids.values()) {
        c.x /= c.count;
        c.y /= c.count;
        c.z /= c.count;
      }

      const strength = 0.085 * alpha;
      for (const n of currentData.nodes) {
        if (!n.groupId) continue;
        const c = centroids.get(n.groupId);
        if (!c || c.count < 2) continue;
        n.vx = (n.vx ?? 0) + (c.x - (n.x ?? 0)) * strength;
        n.vy = (n.vy ?? 0) + (c.y - (n.y ?? 0)) * strength;
        n.vz = (n.vz ?? 0) + (c.z - (n.z ?? 0)) * strength;
      }
    });

    graphRef.current = fg;

    // Container-aware ResizeObserver (per Three.js guidance)
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      fg.width(Math.round(rect.width)).height(Math.round(rect.height));
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      const scene = fg.scene();
      if (scene) disposeObjectTextures(scene);
      fg._destructor();
      graphRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Update graph data when nodes/edges/groups change, preserving 3D positions
  useEffect(() => {
    const fg = graphRef.current;
    if (!fg) return;

    const currentData = fg.graphData();
    for (const existing of currentData.nodes) {
      if (typeof existing.x === 'number' && typeof existing.y === 'number' && typeof existing.z === 'number') {
        positionCacheRef.current.set(existing.id, {
          x: existing.x,
          y: existing.y,
          z: existing.z,
        });
      }
    }

    const degreeMap = new Map<string, number>();
    for (const edge of edges) {
      degreeMap.set(edge.sourceId, (degreeMap.get(edge.sourceId) ?? 0) + 1);
      degreeMap.set(edge.targetId, (degreeMap.get(edge.targetId) ?? 0) + 1);
    }

    const nodeIds = new Set(nodes.map((n) => n.id));
    const graphNodes: Graph3DNode[] = nodes.map((n) => {
      const cached = positionCacheRef.current.get(n.id);
      const grp = n.groupId ? groupMap.get(n.groupId) : undefined;
      const deg = degreeMap.get(n.id) ?? 0;
      return {
        id: n.id,
        nodeData: n,
        color: grp?.color ?? n.color,
        groupId: n.groupId ?? null,
        val: Math.max(1.2, 1 + deg * 0.45),
        x: cached?.x ?? (n.position2D.x - 400) * 0.28,
        y: cached?.y ?? -(n.position2D.y - 320) * 0.28,
        z: cached?.z ?? (Math.random() - 0.5) * 80,
      };
    });

    const graphLinks: Graph3DLink[] = edges
      .filter((e) => nodeIds.has(e.sourceId) && nodeIds.has(e.targetId))
      .map((e) => ({
        id: e.id,
        source: e.sourceId,
        target: e.targetId,
        edgeData: e,
        color: e.color || (e.type === 'hierarchy' ? '#38BDF8' : '#A855F7'),
      }));

    fg.graphData({ nodes: graphNodes, links: graphLinks });
  }, [nodes, edges, groupMap]);

  // Update visual styling (node labels, highlight dimming, link labels, particles)
  useEffect(() => {
    const fg = graphRef.current;
    if (!fg) return;

    const hasFocus = Boolean(focusedNodeId);
    const query = searchQueryRef.current;

    fg.nodeResolution(lowPowerGpu ? 8 : 12)
      .nodeThreeObjectExtend(true)
      .nodeThreeObject((node) => {
        const isHighlighted = hasFocus && highlightNodesRef.current.has(node.id);
        const isSearchMatch =
          query.length > 0 &&
          (node.nodeData.title.toLowerCase().includes(query) ||
            node.nodeData.tags.some((t) => t.toLowerCase().includes(query)));
        const dimmed =
          (hasFocus && !isHighlighted) || (query.length > 0 && !isSearchMatch);

        if (!showLabelsRef.current && !isHighlighted && !isSearchMatch) {
          return new THREE.Group();
        }

        const sprite = createTextPillSprite(node.nodeData.title, node.color, {
          fontSize: 26,
          scaleFactor: 0.13,
          dimmed,
        });
        sprite.position.set(0, 11, 0);
        return sprite;
      })
      .nodeColor((node) => {
        const isHighlighted = !hasFocus || highlightNodesRef.current.has(node.id);
        return isHighlighted ? node.color : '#334155';
      })
      .linkColor((link) => {
        const isHighlighted = !hasFocus || highlightLinksRef.current.has(link.id);
        return isHighlighted ? link.color : 'rgba(51, 65, 85, 0.22)';
      })
      .linkWidth((link) => {
        if (hasFocus && highlightLinksRef.current.has(link.id)) return 2.4;
        return link.edgeData.type === 'hierarchy' ? 1.5 : 1.0;
      })
      .linkDirectionalParticles((link) => {
        if (hasFocus && highlightLinksRef.current.has(link.id)) return 2;
        return lowPowerGpu ? 0 : link.edgeData.type === 'relation' ? 1 : 0;
      })
      .linkThreeObjectExtend(true)
      .linkThreeObject((link) => {
        const labelText = link.edgeData.label?.trim();
        if (!labelText || !showLabelsRef.current) return new THREE.Group();
        const dimmed = hasFocus && !highlightLinksRef.current.has(link.id);
        return createTextPillSprite(labelText, link.color, {
          fontSize: 22,
          scaleFactor: 0.11,
          dimmed,
          maxChars: 24,
        });
      })
      .linkPositionUpdate((sprite, { start, end }) => {
        if (!sprite || !start || !end) return;
        sprite.position.set(
          start.x + (end.x - start.x) / 2,
          start.y + (end.y - start.y) / 2 + 4,
          start.z + (end.z - start.z) / 2,
        );
      });

    // Refresh Three.js objects cleanly
    fg.refresh();
  }, [focusedNodeId, showLabels, searchQuery, lowPowerGpu, nodes, edges, groups]);

  // Fly camera to a specific node when triggered via Search or Inspector
  useEffect(() => {
    if (!focusNode3DTrigger || !graphRef.current) return;
    const fg = graphRef.current;
    const target = fg.graphData().nodes.find((n) => n.id === focusNode3DTrigger.nodeId);
    if (!target) return;

    setFocusedNodeId(target.id);
    const x = target.x ?? 0;
    const y = target.y ?? 0;
    const z = target.z ?? 0;
    const dist = 140;
    const ratio = 1 + dist / Math.hypot(x, y, z || 1);
    fg.cameraPosition(
      {
        x: x * ratio || dist,
        y: y * ratio || 35,
        z: z * ratio || dist,
      },
      { x, y, z },
      800,
    );
  }, [focusNode3DTrigger]);

  // Helper to show connected neighbor count when focused
  const focusedNeighborsCount = useMemo(() => {
    if (!focusedNodeId) return 0;
    const neighbors = new Set<string>();
    for (const e of edges) {
      if (e.sourceId === focusedNodeId) neighbors.add(getEndpointId(e.targetId));
      if (e.targetId === focusedNodeId) neighbors.add(getEndpointId(e.sourceId));
    }
    return neighbors.size;
  }, [focusedNodeId, edges]);

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0B1120]">
      <div ref={containerRef} className="h-full w-full" aria-label="Sơ đồ mối quan hệ 3D" />

      {/* 3D Controls HUD */}
      <div className="pointer-events-auto absolute left-3 top-3 z-10 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#0F172A]/90 px-2.5 py-1.5 shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={() => graphRef.current?.zoomToFit(600, 48)}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:bg-slate-800 hover:text-white"
        >
          <Focus className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
          Toàn cảnh
        </button>

        <button
          type="button"
          aria-pressed={showLabels}
          onClick={() => setShowLabels((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
            showLabels
              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300'
              : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Tag className="h-3.5 w-3.5" aria-hidden="true" />
          Nhãn 3D
        </button>

        {groups.length > 0 && (
          <button
            type="button"
            aria-pressed={showLegend}
            onClick={() => setShowLegend((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
              showLegend
                ? 'border-sky-500/50 bg-sky-500/15 text-sky-300'
                : 'border-transparent text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
          >
            <Layers className="h-3.5 w-3.5" aria-hidden="true" />
            Nhóm ({groups.length})
          </button>
        )}

        {focusedNodeId && (
          <button
            type="button"
            onClick={() => {
              setFocusedNodeId(null);
              clearSelection();
            }}
            className="rounded-lg bg-slate-800 px-2 py-1 text-xs text-slate-300 hover:bg-slate-700 hover:text-white"
          >
            Bỏ tập trung ({focusedNeighborsCount} liên kết)
          </button>
        )}
      </div>

      {/* Group Legend */}
      {showLegend && groups.length > 0 && (
        <div className="pointer-events-auto absolute bottom-20 left-3 z-10 max-w-[230px] rounded-xl border border-slate-700/80 bg-[#0F172A]/88 p-2.5 shadow-xl backdrop-blur-md md:bottom-4">
          <div className="font-mono-heading mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            Cụm nhóm 3D
          </div>
          <ul className="space-y-1">
            {groups.map((grp) => (
              <li key={grp.id} className="flex items-center gap-2 text-xs text-slate-200">
                <span
                  style={{ backgroundColor: grp.color }}
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                />
                <span className="truncate">{grp.name}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Subtle interaction tip */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full border border-slate-800/80 bg-[#0F172A]/80 px-3 py-1 text-[11px] text-slate-400 backdrop-blur-sm lg:block">
        Kéo để xoay · Cuộn để thu phóng · Bấm vào node để làm nổi bật &amp; bay camera tới
      </div>
    </div>
  );
}
