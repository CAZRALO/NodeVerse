import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ForceGraph3D, { type ForceGraph3DInstance } from '3d-force-graph';
import * as THREE from 'three';
import {
  AlertTriangle,
  Focus,
  GitBranch,
  Globe2,
  Layers,
  Orbit,
  RotateCw,
  SlidersHorizontal,
  Sparkles,
  Tag,
  X,
} from 'lucide-react';
import { loadAllActiveAcrossBoards } from '../../db/localDb';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { DEFAULT_BOARD_ID, type BoardData, type EdgeData, type GroupData, type NodeData } from '../../types/graph';
import {
  compute3DGroupSpheres,
  computeCrossBoardBridges,
  computeNodeHierarchyMeta,
  stripMarkdownExcerpt,
} from '../../utils/graphGeometry';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { PresentationHud } from '../ui/PresentationHud';
import {
  createAmbientStarfield,
  createGlossyNodeObject,
  createGroupBubbleGroup,
  createTextPillSprite,
  disposeObjectTextures,
} from './spriteHelper';

type LayoutMode3D = 'force' | 'radial' | 'tree';

interface Graph3DNode {
  id: string;
  nodeData: NodeData;
  color: string;
  groupId: string | null;
  val: number;
  radius: number;
  degree: number;
  isRoot: boolean;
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

interface OrbitControlsLike {
  autoRotate?: boolean;
  autoRotateSpeed?: number;
}

export function Canvas3D(): React.ReactElement {
  const t = useI18n();
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';
  const resolvedTheme = useSettingsStore((s) => s.resolvedTheme);
  const storeNodes = useGraphStore((s) => s.nodes);
  const storeEdges = useGraphStore((s) => s.edges);
  const storeGroups = useGraphStore((s) => s.groups);
  const boards = useGraphStore((s) => s.boards);
  const activeBoardId = useGraphStore((s) => s.activeBoardId);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const searchQuery = useGraphStore((s) => s.searchQuery);
  const focusNode3DTrigger = useGraphStore((s) => s.focusNode3DTrigger);
  const presentationMode = useGraphStore((s) => s.presentationMode);
  const presentationOrder = useGraphStore((s) => s.presentationOrder);
  const presentationIndex = useGraphStore((s) => s.presentationIndex);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const clearSelection = useGraphStore((s) => s.clearSelection);
  const setViewMode = useGraphStore((s) => s.setViewMode);
  const switchBoard = useGraphStore((s) => s.switchBoard);

  const [scope, setScope] = useState<'board' | 'universe'>('board');
  const [universeData, setUniverseData] = useState<{
    boards: BoardData[];
    nodes: NodeData[];
    edges: EdgeData[];
    groups: GroupData[];
  } | null>(null);

  useEffect(() => {
    const onUniverseEvt = () => setScope('universe');
    window.addEventListener('nv-open-universe-3d', onUniverseEvt);
    return () => window.removeEventListener('nv-open-universe-3d', onUniverseEvt);
  }, []);

  useEffect(() => {
    if (scope !== 'universe') return;
    let cancelled = false;
    void loadAllActiveAcrossBoards().then((data) => {
      if (cancelled) return;
      const bridges = computeCrossBoardBridges(data.boards, data.nodes);
      const bridgeEdges: EdgeData[] = bridges.map((b, idx) => ({
        id: `universe-bridge-${idx}`,
        boardId: 'universe',
        sourceId: b.sourceNodeId,
        targetId: b.targetNodeId,
        label: b.reason,
        type: 'relation',
        direction: 'both',
        color: '#F43F5E',
        updatedAt: Date.now(),
      }));
      // Represent each board as a synthetic constellation group in Universe 3D
      const boardAsGroups: GroupData[] = data.boards.map((b) => ({
        id: `boardgrp-${b.id}`,
        name: `${b.icon ? `${b.icon} ` : ''}${b.name}`,
        color: b.color,
        collapsed: false,
        updatedAt: b.updatedAt,
      }));
      const nodesInConstellations = data.nodes.map((n) => ({
        ...n,
        groupId: `boardgrp-${n.boardId ?? DEFAULT_BOARD_ID}`,
      }));
      setUniverseData({
        boards: data.boards,
        nodes: nodesInConstellations,
        edges: [...data.edges, ...bridgeEdges],
        groups: boardAsGroups,
      });
    });
    return () => {
      cancelled = true;
    };
  }, [scope, boards, storeNodes, storeEdges]);

  const nodes = scope === 'universe' && universeData ? universeData.nodes : storeNodes;
  const edges = scope === 'universe' && universeData ? universeData.edges : storeEdges;
  const groups = scope === 'universe' && universeData ? universeData.groups : storeGroups;

  const { isMobile, isCoarsePointer } = useMediaQuery();
  const lowPowerGpu = isMobile || isCoarsePointer;
  const isMobileRef = useRef(isMobile);
  isMobileRef.current = isMobile;

  const containerRef = useRef<HTMLDivElement>(null);
  const graphRef = useRef<ForceGraph3DInstance<Graph3DNode, Graph3DLink> | null>(null);
  const positionCacheRef = useRef<Map<string, { x: number; y: number; z: number }>>(new Map());
  const customObjectsRef = useRef<Set<THREE.Object3D>>(new Set());
  const starfieldRef = useRef<THREE.Points | null>(null);
  const bubbleContainerRef = useRef<THREE.Group | null>(null);
  const bubbleMeshesRef = useRef<Map<string, THREE.Group>>(new Map());

  const [showLabels, setShowLabels] = useState(true);
  const [showLegend, setShowLegend] = useState(true);
  const [showBubbles, setShowBubbles] = useState(true);
  const [layoutMode, setLayoutMode] = useState<LayoutMode3D>('force');
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [focusedGroupId, setFocusedGroupId] = useState<string | null>(null);
  const [focusedNodeId, setFocusedNodeId] = useState<string | null>(
    selectedNodeIds.length === 1 ? selectedNodeIds[0] : null,
  );

  const hoveredIdRef = useRef<string | null>(null);
  const autoOrbitRef = useRef(autoOrbit);
  autoOrbitRef.current = autoOrbit;

  const showBubblesRef = useRef(showBubbles);
  showBubblesRef.current = showBubbles;

  const groupsRef = useRef(groups);
  groupsRef.current = groups;

  // Keep focusedNodeId synced when selection changes externally
  useEffect(() => {
    if (selectedNodeIds.length === 1) {
      setFocusedNodeId(selectedNodeIds[0]);
      setFocusedGroupId(null);
    } else if (selectedNodeIds.length === 0) {
      setFocusedNodeId(null);
    }
  }, [selectedNodeIds]);

  const groupMap = useMemo(() => new Map<string, GroupData>(groups.map((g) => [g.id, g])), [groups]);
  const nodeMap = useMemo(() => new Map<string, NodeData>(nodes.map((n) => [n.id, n])), [nodes]);
  const hierarchyMetaMap = useMemo(() => computeNodeHierarchyMeta(nodes, edges), [nodes, edges]);

  const { highlightNodes, highlightLinks } = useMemo(() => {
    const hNodes = new Set<string>();
    const hLinks = new Set<string>();
    if (focusedNodeId) {
      hNodes.add(focusedNodeId);
      for (const edge of edges) {
        if (edge.sourceId === focusedNodeId || edge.targetId === focusedNodeId) {
          hLinks.add(edge.id);
          hNodes.add(edge.sourceId);
          hNodes.add(edge.targetId);
        }
      }
      return { highlightNodes: hNodes, highlightLinks: hLinks };
    }

    if (focusedGroupId) {
      for (const n of nodes) {
        if (n.groupId === focusedGroupId) hNodes.add(n.id);
      }
      for (const edge of edges) {
        if (hNodes.has(edge.sourceId) && hNodes.has(edge.targetId)) {
          hLinks.add(edge.id);
        }
      }
    }

    return { highlightNodes: hNodes, highlightLinks: hLinks };
  }, [focusedNodeId, focusedGroupId, edges, nodes]);

  const highlightNodesRef = useRef(highlightNodes);
  const highlightLinksRef = useRef(highlightLinks);
  const showLabelsRef = useRef(showLabels);
  const searchQueryRef = useRef(searchQuery.trim().toLowerCase());

  highlightNodesRef.current = highlightNodes;
  highlightLinksRef.current = highlightLinks;
  showLabelsRef.current = showLabels;
  searchQueryRef.current = searchQuery.trim().toLowerCase();

  const disposeTrackedObjects = () => {
    for (const obj of customObjectsRef.current) {
      disposeObjectTextures(obj);
    }
    customObjectsRef.current.clear();
  };

  const updateGroupBubblesPosition = useCallback(() => {
    const fg = graphRef.current;
    const container = bubbleContainerRef.current;
    if (!fg || !container) return;

    if (!showBubblesRef.current) {
      container.visible = false;
      return;
    }

    const spheres = compute3DGroupSpheres(fg.graphData().nodes, groupsRef.current);
    const activeIds = new Set<string>();

    for (const s of spheres) {
      const meshGroup = bubbleMeshesRef.current.get(s.groupId);
      if (!meshGroup) continue;
      meshGroup.visible = true;
      meshGroup.position.set(s.x, s.y, s.z);
      meshGroup.scale.setScalar(s.radius);
      activeIds.add(s.groupId);
    }

    for (const [gid, meshGroup] of bubbleMeshesRef.current) {
      if (!activeIds.has(gid)) {
        meshGroup.visible = false;
      }
    }
    container.visible = activeIds.size > 0;
  }, []);

  // Initialize ForceGraph3D once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const initialW = container.clientWidth || window.innerWidth;
    const initialH = container.clientHeight || window.innerHeight;
    const isDark = resolvedTheme === 'dark';
    const bgHex = isDark ? '#090D16' : '#F4F7FB';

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
      .backgroundColor(bgHex)
      .showNavInfo(false)
      .onDagError(() => {})
      .nodeResolution(lowPowerGpu ? 8 : 14)
      .nodeRelSize(6)
      .nodeVal((n) => n.val)
      .nodeOpacity(0.95)
      .linkOpacity(0.75)
      .linkCurvature((l) => (l.edgeData.type === 'relation' ? 0.2 : 0))
      .linkDirectionalArrowRelPos(1)
      .linkDirectionalArrowLength((l) => (l.edgeData.direction === 'none' ? 0 : 4.5))
      .linkDirectionalParticleColor((l) => l.color)
      .linkDirectionalParticleWidth(2.2)
      .onNodeHover((node) => {
        const nextId = node ? node.id : null;
        if (hoveredIdRef.current !== nextId) {
          hoveredIdRef.current = nextId;
          setHoveredNodeId(nextId);
        }
        const dom = fg.renderer()?.domElement;
        if (dom) {
          dom.style.cursor = node ? 'pointer' : 'grab';
        }
      })
      .onNodeClick((node) => {
        setFocusedGroupId(null);
        setFocusedNodeId(node.id);
        selectSingleNode(node.id, !isMobileRef.current);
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
        setFocusedGroupId(null);
        clearSelection();
      })
      .onEngineTick(() => {
        updateGroupBubblesPosition();
      });

    // Mobile GPU pixel ratio cap, disable shadows, and guard WebGL context loss
    const renderer = fg.renderer();
    const domEl = renderer?.domElement;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      setWebglLost(true);
    };
    const handleContextRestored = () => {
      setWebglLost(false);
    };
    const handleUserPointerDown = () => {
      if (autoOrbitRef.current) {
        setAutoOrbit(false);
      }
    };

    if (renderer) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, lowPowerGpu ? 1.25 : 2));
      renderer.shadowMap.enabled = false;
      domEl?.addEventListener('webglcontextlost', handleContextLost);
      domEl?.addEventListener('webglcontextrestored', handleContextRestored);
      domEl?.addEventListener('pointerdown', handleUserPointerDown);
    }

    // Soft atmospheric fog & 3-point dimensional scene lighting
    const scene = fg.scene();
    if (scene) {
      scene.fog = new THREE.FogExp2(bgHex, 0.00072);
      const ambient = new THREE.AmbientLight(0xffffff, isDark ? 0.72 : 0.92);
      const keyLight = new THREE.DirectionalLight(0xffffff, isDark ? 0.95 : 0.75);
      keyLight.position.set(160, 220, 180);
      const rimLight = new THREE.DirectionalLight(isDark ? 0x38bdf8 : 0x6366f1, 0.45);
      rimLight.position.set(-180, -90, -160);
      scene.add(ambient, keyLight, rimLight);

      const bubbleContainer = new THREE.Group();
      scene.add(bubbleContainer);
      bubbleContainerRef.current = bubbleContainer;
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

    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      fg.width(Math.round(rect.width)).height(Math.round(rect.height));
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      domEl?.removeEventListener('webglcontextlost', handleContextLost);
      domEl?.removeEventListener('webglcontextrestored', handleContextRestored);
      domEl?.removeEventListener('pointerdown', handleUserPointerDown);
      disposeTrackedObjects();
      if (starfieldRef.current) {
        scene?.remove(starfieldRef.current);
        disposeObjectTextures(starfieldRef.current);
        starfieldRef.current = null;
      }
      if (bubbleContainerRef.current) {
        scene?.remove(bubbleContainerRef.current);
        disposeObjectTextures(bubbleContainerRef.current);
        bubbleContainerRef.current = null;
      }
      bubbleMeshesRef.current.clear();
      if (scene) disposeObjectTextures(scene);
      fg._destructor();
      graphRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Dynamically update 3D background, fog, and cosmic starfield when Light/Dark theme changes
  useEffect(() => {
    const fg = graphRef.current;
    if (!fg) return;
    const isDark = resolvedTheme === 'dark';
    const bgHex = isDark ? '#090D16' : '#F4F7FB';
    fg.backgroundColor(bgHex);
    const scene = fg.scene();
    if (scene) {
      scene.fog = new THREE.FogExp2(bgHex, 0.00072);
      if (starfieldRef.current) {
        scene.remove(starfieldRef.current);
        disposeObjectTextures(starfieldRef.current);
        starfieldRef.current = null;
      }
      const stars = createAmbientStarfield(resolvedTheme, lowPowerGpu);
      starfieldRef.current = stars;
      scene.add(stars);
    }
  }, [resolvedTheme, lowPowerGpu]);

  // Rebuild translucent 3D group bubble meshes when groups, theme, or visibility toggle changes
  useEffect(() => {
    const container = bubbleContainerRef.current;
    if (!container) return;

    for (const mesh of bubbleMeshesRef.current.values()) {
      container.remove(mesh);
      disposeObjectTextures(mesh);
    }
    bubbleMeshesRef.current.clear();

    if (showBubbles) {
      for (const grp of groups) {
        const bubble = createGroupBubbleGroup(grp.color, resolvedTheme);
        bubble.visible = false;
        container.add(bubble);
        bubbleMeshesRef.current.set(grp.id, bubble);
      }
    }

    updateGroupBubblesPosition();
  }, [groups, resolvedTheme, showBubbles, updateGroupBubblesPosition]);

  // Switch between Free Force, Radial DAG, and Top-Down 3D Tree layouts
  useEffect(() => {
    const fg = graphRef.current;
    if (!fg) return;

    if (layoutMode === 'force') {
      fg.dagMode(null as unknown as 'td').dagLevelDistance(50);
    } else if (layoutMode === 'radial') {
      fg.dagMode('radialout').dagLevelDistance(58);
    } else {
      fg.dagMode('td').dagLevelDistance(62);
    }

    fg.d3ReheatSimulation();
    const timer = window.setTimeout(() => {
      graphRef.current?.zoomToFit(600, 48);
    }, 450);

    return () => window.clearTimeout(timer);
  }, [layoutMode]);

  // Auto-orbit toggle (respects prefers-reduced-motion)
  useEffect(() => {
    const fg = graphRef.current;
    if (!fg) return;
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const controls = fg.controls() as OrbitControlsLike | undefined;
    if (!controls) return;

    if (reduced && autoOrbit) {
      setAutoOrbit(false);
      controls.autoRotate = false;
      return;
    }

    controls.autoRotate = autoOrbit && !reduced;
    controls.autoRotateSpeed = 0.85;
  }, [autoOrbit]);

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

    const nodeIds = new Set(nodes.map((n) => n.id));
    const boardIdxMap = new Map(boards.map((b, i) => [b.id, i]));
    const totalBoards = Math.max(1, boards.length);

    const graphNodes: Graph3DNode[] = nodes.map((n) => {
      const cached = positionCacheRef.current.get(n.id);
      const grp = n.groupId ? groupMap.get(n.groupId) : undefined;
      const meta = hierarchyMetaMap.get(n.id);
      const deg = meta?.connectionCount ?? 0;
      const isRoot = Boolean(meta?.isRoot);
      const val = isRoot ? Math.max(2.6, 1.8 + deg * 0.45) : Math.max(1.2, 1 + deg * 0.42);
      const radius = Math.cbrt(val) * 5.2;

      let sectorOffsetX = 0;
      let sectorOffsetY = 0;
      if (scope === 'universe' && totalBoards > 1) {
        const bIdx = boardIdxMap.get(n.boardId ?? DEFAULT_BOARD_ID) ?? 0;
        const angle = (bIdx / totalBoards) * Math.PI * 2;
        sectorOffsetX = Math.cos(angle) * 210;
        sectorOffsetY = Math.sin(angle) * 160;
      }

      return {
        id: n.id,
        nodeData: n,
        color: grp?.color ?? n.color,
        groupId: n.groupId ?? null,
        val,
        radius,
        degree: deg,
        isRoot,
        x: cached?.x ?? (n.position2D.x - 400) * 0.25 + sectorOffsetX,
        y: cached?.y ?? -(n.position2D.y - 320) * 0.25 + sectorOffsetY,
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
        color: e.color || (e.type === 'hierarchy' ? '#0EA5E9' : '#A855F7'),
      }));

    fg.graphData({ nodes: graphNodes, links: graphLinks });
  }, [nodes, edges, groupMap, hierarchyMetaMap, scope, boards]);

  // Update glossy custom objects and dispose previous custom textures/halos before refreshing
  useEffect(() => {
    const fg = graphRef.current;
    if (!fg) return;

    disposeTrackedObjects();

    const hasFocus = Boolean(focusedNodeId || focusedGroupId);
    const query = searchQueryRef.current;
    const isDark = resolvedTheme === 'dark';
    const dimLinkColor = isDark ? 'rgba(51, 65, 85, 0.22)' : 'rgba(148, 163, 184, 0.28)';

    fg.nodeResolution(lowPowerGpu ? 8 : 14)
      .nodeThreeObjectExtend(false)
      .nodeThreeObject((node) => {
        const isHighlighted = hasFocus && highlightNodesRef.current.has(node.id);
        const isSearchMatch =
          query.length > 0 &&
          (node.nodeData.title.toLowerCase().includes(query) ||
            node.nodeData.tags.some((t) => t.toLowerCase().includes(query)));
        const dimmed =
          (hasFocus && !isHighlighted) || (query.length > 0 && !isSearchMatch);

        const group = createGlossyNodeObject({
          color: node.color,
          radius: node.radius,
          isRoot: node.isRoot,
          isHub: node.degree >= 3,
          isFocused: focusedNodeId === node.id || isHighlighted,
          isSearchMatch,
          isDimmed: dimmed,
          lowPowerGpu,
          theme: resolvedTheme,
        });

        if (showLabelsRef.current || isHighlighted || isSearchMatch || node.isRoot) {
          const sprite = createTextPillSprite(node.nodeData.title, node.color, {
            fontSize: node.isRoot ? 24 : 21,
            scaleFactor: 0.14,
            dimmed,
            theme: resolvedTheme,
            accentDot: true,
            isRoot: node.isRoot,
          });
          sprite.position.set(0, node.radius + 6.5, 0);
          group.add(sprite);
        }

        customObjectsRef.current.add(group);
        return group;
      })
      .linkColor((link) => {
        const isHighlighted = !hasFocus || highlightLinksRef.current.has(link.id);
        return isHighlighted ? link.color : dimLinkColor;
      })
      .linkWidth((link) => {
        if (hasFocus && highlightLinksRef.current.has(link.id)) return 2.6;
        return link.edgeData.type === 'hierarchy' ? 1.6 : 1.05;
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
        const sprite = createTextPillSprite(labelText, link.color, {
          fontSize: 18,
          scaleFactor: 0.115,
          dimmed,
          maxChars: 24,
          theme: resolvedTheme,
          accentDot: false,
        });
        customObjectsRef.current.add(sprite);
        return sprite;
      })
      .linkPositionUpdate((sprite, { start, end }) => {
        if (!sprite || !start || !end) return;
        sprite.position.set(
          start.x + (end.x - start.x) / 2,
          start.y + (end.y - start.y) / 2 + 4,
          start.z + (end.z - start.z) / 2,
        );
      });

    fg.refresh();
  }, [
    focusedNodeId,
    focusedGroupId,
    showLabels,
    searchQuery,
    lowPowerGpu,
    resolvedTheme,
    nodes,
    edges,
    groups,
  ]);

  // Fly camera to active node during 3D Presentation Mode
  useEffect(() => {
    if (!presentationMode || presentationOrder.length === 0 || !graphRef.current) return;
    const fg = graphRef.current;
    const nodeId = presentationOrder[presentationIndex];
    const target = fg.graphData().nodes.find((n) => n.id === nodeId);
    if (!target) return;

    setFocusedGroupId(null);
    setFocusedNodeId(target.id);
    const x = target.x ?? 0;
    const y = target.y ?? 0;
    const z = target.z ?? 0;
    const dist = 130;
    const ratio = 1 + dist / Math.hypot(x, y, z || 1);
    fg.cameraPosition(
      {
        x: x * ratio || dist,
        y: y * ratio || 35,
        z: z * ratio || dist,
      },
      { x, y, z },
      750,
    );
  }, [presentationMode, presentationIndex, presentationOrder]);

  // Fly camera to a specific node when triggered via Search or Inspector
  useEffect(() => {
    if (!focusNode3DTrigger || !graphRef.current) return;
    const fg = graphRef.current;
    const target = fg.graphData().nodes.find((n) => n.id === focusNode3DTrigger.nodeId);
    if (!target) return;

    setFocusedGroupId(null);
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

  const focusedNeighborsCount = useMemo(() => {
    if (!focusedNodeId) return 0;
    const neighbors = new Set<string>();
    for (const e of edges) {
      if (e.sourceId === focusedNodeId) neighbors.add(e.targetId);
      if (e.targetId === focusedNodeId) neighbors.add(e.sourceId);
    }
    return neighbors.size;
  }, [focusedNodeId, edges]);

  const activeCardNodeId = hoveredNodeId ?? focusedNodeId;
  const activeCardNode = activeCardNodeId ? nodeMap.get(activeCardNodeId) ?? null : null;
  const activeCardMeta = activeCardNode ? hierarchyMetaMap.get(activeCardNode.id) : undefined;
  const activeCardGroup = activeCardNode?.groupId ? groupMap.get(activeCardNode.groupId) : undefined;
  const activeCardExcerpt = activeCardNode
    ? stripMarkdownExcerpt(activeCardNode.description, 110)
    : '';
  const focusedGroup = focusedGroupId ? groupMap.get(focusedGroupId) ?? null : null;

  const handleGroupLegendClick = (grp: GroupData) => {
    setFocusedNodeId(null);
    if (focusedGroupId === grp.id) {
      setFocusedGroupId(null);
      graphRef.current?.zoomToFit(600, 48);
    } else {
      setFocusedGroupId(grp.id);
      graphRef.current?.zoomToFit(650, 56, (n) => n.groupId === grp.id);
    }
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[var(--nv-canvas)]">
      <div ref={containerRef} className="h-full w-full" aria-label={t.canvas3d.ariaLabel} />

      {webglLost && (
        <div
          role="alert"
          className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[var(--nv-canvas)]/95 p-6 text-center"
        >
          <AlertTriangle className="mb-3 h-8 w-8 text-amber-500" aria-hidden="true" />
          <p className="text-sm font-semibold text-[var(--nv-text)]">
            {t.canvas3d.webglLostTitle}
          </p>
          <p className="mt-1 text-xs text-[var(--nv-text-muted)]">
            {t.canvas3d.webglLostDesc}
          </p>
          <button
            type="button"
            onClick={() => setViewMode('2d')}
            className="mt-4 rounded-xl bg-sky-500 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-600"
          >
            {t.canvas3d.backTo2d}
          </button>
        </div>
      )}

      {/* 3D Studio HUD */}
      <div className="pointer-events-auto absolute left-3 top-3 z-10 flex max-w-[calc(100%-24px)] flex-wrap items-center gap-1 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] px-2 py-1.5 shadow-lg backdrop-blur-xl">
        {/* Board vs Universe Scope Switcher */}
        {boards.length >= 2 && (
          <>
            <div className="flex items-center rounded-xl bg-[var(--nv-muted)] p-0.5">
              <button
                type="button"
                aria-pressed={scope === 'board'}
                onClick={() => {
                  positionCacheRef.current.clear();
                  setScope('board');
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                  scope === 'board'
                    ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                    : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                }`}
              >
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{isVi ? 'Bảng này' : 'Board'}</span>
              </button>
              <button
                type="button"
                aria-pressed={scope === 'universe'}
                onClick={() => {
                  positionCacheRef.current.clear();
                  setScope('universe');
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                  scope === 'universe'
                    ? 'bg-[var(--nv-surface)] text-purple-400 shadow-sm'
                    : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                }`}
              >
                <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{isVi ? 'Vũ trụ 3D' : 'Universe'}</span>
              </button>
            </div>
            <span className="mx-0.5 h-4 w-px bg-[var(--nv-border)]" aria-hidden="true" />
          </>
        )}

        {/* 3D Layout Mode Switcher */}
        <div
          role="group"
          aria-label={t.canvas3d.layoutSwitchAria}
          className="flex items-center rounded-xl bg-[var(--nv-muted)] p-0.5"
        >
          {(
            [
              { id: 'force', label: t.canvas3d.layoutForce, icon: Orbit },
              { id: 'radial', label: t.canvas3d.layoutRadial, icon: Sparkles },
              { id: 'tree', label: t.canvas3d.layoutTree, icon: GitBranch },
            ] as const
          ).map(({ id, label, icon: Icon }) => {
            const active = layoutMode === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => setLayoutMode(id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition ${
                  active
                    ? 'bg-[var(--nv-surface)] text-[var(--nv-accent)] shadow-sm'
                    : 'text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{label}</span>
              </button>
            );
          })}
        </div>

        <span className="mx-0.5 h-4 w-px bg-[var(--nv-border)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => graphRef.current?.zoomToFit(600, 48)}
          className="inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium text-[var(--nv-text)] transition hover:bg-[var(--nv-hover)]"
        >
          <Focus className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
          <span className="hidden sm:inline">{t.canvas3d.fitAll}</span>
        </button>

        <button
          type="button"
          aria-pressed={autoOrbit}
          onClick={() => setAutoOrbit((v) => !v)}
          title={t.canvas3d.autoOrbitTooltip}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-medium transition ${
            autoOrbit
              ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
              : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
          }`}
        >
          <RotateCw
            className={`h-3.5 w-3.5 ${autoOrbit ? 'animate-spin' : ''}`}
            style={autoOrbit ? { animationDuration: '5s' } : undefined}
            aria-hidden="true"
          />
          <span className="hidden md:inline">{t.canvas3d.autoOrbit}</span>
        </button>

        <button
          type="button"
          aria-pressed={showLabels}
          onClick={() => setShowLabels((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-medium transition ${
            showLabels
              ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
              : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
          }`}
        >
          <Tag className="h-3.5 w-3.5" aria-hidden="true" />
          <span className="hidden sm:inline">{t.canvas3d.labels3d}</span>
        </button>

        {groups.length > 0 && (
          <>
            <button
              type="button"
              aria-pressed={showBubbles}
              onClick={() => setShowBubbles((v) => !v)}
              title={t.canvas3d.bubblesTooltip}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-medium transition ${
                showBubbles
                  ? 'border-sky-500/45 bg-sky-500/15 text-[var(--nv-accent)]'
                  : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
              }`}
            >
              <Orbit className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">{t.canvas3d.bubbles}</span>
            </button>

            <button
              type="button"
              aria-pressed={showLegend}
              onClick={() => setShowLegend((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-medium transition ${
                showLegend
                  ? 'border-sky-500/45 bg-sky-500/15 text-[var(--nv-accent)]'
                  : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
              }`}
            >
              <Layers className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.canvas3d.groupsCount(groups.length)}</span>
            </button>
          </>
        )}

        {focusedNodeId && (
          <button
            type="button"
            onClick={() => {
              setFocusedNodeId(null);
              clearSelection();
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--nv-muted)] px-2.5 py-1 text-xs font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
          >
            <span>{t.canvas3d.clearFocus(focusedNeighborsCount)}</span>
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}

        {!focusedNodeId && focusedGroup && (
          <button
            type="button"
            onClick={() => {
              setFocusedGroupId(null);
              graphRef.current?.zoomToFit(600, 48);
            }}
            className="inline-flex items-center gap-1 rounded-xl bg-[var(--nv-muted)] px-2.5 py-1 text-xs font-medium text-[var(--nv-text)] hover:bg-[var(--nv-hover)]"
          >
            <span
              style={{ backgroundColor: focusedGroup.color }}
              className="h-2 w-2 rounded-full"
              aria-hidden="true"
            />
            <span>{t.canvas3d.clearGroupFocus(focusedGroup.name)}</span>
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Interactive Group Legend */}
      {showLegend && groups.length > 0 && (
        <div className="pointer-events-auto absolute bottom-20 left-3 z-10 w-[228px] rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] p-3 shadow-lg backdrop-blur-xl md:bottom-4">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="font-mono-heading text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-muted)]">
              {t.canvas3d.legendTitle}
            </span>
            <span className="text-[10px] text-[var(--nv-text-subtle)]">{t.canvas3d.legendHint}</span>
          </div>
          <ul className="space-y-1">
            {groups.map((grp) => {
              const active = focusedGroupId === grp.id;
              return (
                <li key={grp.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleGroupLegendClick(grp)}
                    className={`flex w-full items-center gap-2 rounded-xl px-2 py-1 text-left text-xs transition ${
                      active
                        ? 'bg-[var(--nv-pressed-bg)] font-semibold text-[var(--nv-pressed-text)] ring-1 ring-[var(--nv-pressed-border)]'
                        : 'text-[var(--nv-text)] hover:bg-[var(--nv-hover)]'
                    }`}
                  >
                    <span
                      style={{ backgroundColor: grp.color }}
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                    />
                    <span className="truncate">{grp.name}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* 3D Floating Hover / Focus Info Card */}
      {activeCardNode && (
        <div className="pointer-events-auto absolute bottom-20 right-3 z-10 hidden w-72 rounded-2xl border border-[var(--nv-border)] bg-[var(--nv-chrome)] p-3.5 shadow-xl backdrop-blur-xl sm:block md:bottom-4">
          <div className="flex items-start justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2">
              <span
                style={{ backgroundColor: activeCardGroup?.color ?? activeCardNode.color }}
                className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/20"
              />
              <h3 className="truncate text-sm font-semibold text-[var(--nv-text)]">
                {activeCardNode.title}
              </h3>
            </div>
            {activeCardMeta?.isRoot && (
              <span
                style={{
                  color: activeCardNode.color,
                  borderColor: `${activeCardNode.color}44`,
                  backgroundColor: `${activeCardNode.color}18`,
                }}
                className="shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase"
              >
                {t.canvas2d.rootBadge}
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--nv-text-muted)]">
            {activeCardGroup && (
              <span className="inline-flex items-center gap-1 rounded-md bg-[var(--nv-muted)] px-1.5 py-0.5">
                <Layers className="h-3 w-3" aria-hidden="true" />
                {activeCardGroup.name}
              </span>
            )}
            <span className="font-mono">
              {t.canvas3d.hoverConnections(activeCardMeta?.connectionCount ?? 0)}
            </span>
          </div>

          {activeCardExcerpt && (
            <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--nv-text-muted)]">
              {activeCardExcerpt}
            </p>
          )}

          {activeCardNode.tags.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1">
              {activeCardNode.tags.slice(0, 3).map((tag) => (
                <span
                  key={tag}
                  className="rounded-md border border-[var(--nv-border)] bg-[var(--nv-muted)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--nv-text-muted)]"
                >
                  #{tag}
                </span>
              ))}
            </div>
          )}

          <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[var(--nv-border)] pt-2">
            <span className="text-[10px] text-[var(--nv-text-subtle)]">
              {t.canvas3d.hoverClickHint}
            </span>
            {scope === 'universe' &&
            activeCardNode.boardId &&
            activeCardNode.boardId !== activeBoardId ? (
              <button
                type="button"
                onClick={() => {
                  const targetBoardId = activeCardNode.boardId!;
                  setScope('board');
                  void switchBoard(targetBoardId);
                }}
                className="inline-flex items-center gap-1 rounded-lg bg-purple-500/20 px-2 py-1 text-[11px] font-semibold text-purple-300 transition hover:bg-purple-500/30"
              >
                <Globe2 className="h-3 w-3" aria-hidden="true" />
                {isVi ? 'Mở bảng này' : 'Open board'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => selectSingleNode(activeCardNode.id, true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[var(--nv-muted)] px-2 py-1 text-[11px] font-semibold text-[var(--nv-accent)] transition hover:bg-[var(--nv-hover)]"
              >
                <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
                {t.canvas3d.inspectAction}
              </button>
            )}
          </div>
        </div>
      )}

      <PresentationHud />

      {/* Subtle interaction tip */}
      <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full border border-[var(--nv-border)] bg-[var(--nv-chrome)] px-3.5 py-1 text-[11px] text-[var(--nv-text-muted)] shadow-sm backdrop-blur-md xl:block">
        {t.canvas3d.hint}
      </div>
    </div>
  );
}
