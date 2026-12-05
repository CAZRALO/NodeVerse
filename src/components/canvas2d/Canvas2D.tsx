import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  useReactFlow,
  useViewport,
  type Connection,
  type Node,
  type NodeChange,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import {
  ChevronsDownUp,
  ChevronsUpDown,
  CopyPlus,
  CornerDownRight,
  Crosshair,
  Eye,
  GitFork,
  GraduationCap,
  Grid3X3,
  LayoutGrid,
  Minimize2,
  RotateCcw,
  Shield,
  Spline,
  Tag,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH, type LayoutDirection } from '../../types/graph';
import {
  computeHiddenBySubtreeCollapse,
  computeNodeHierarchyMeta,
  computeSmartHandles,
  findNextTreeNavigationNode,
  pointInPolygon,
  type TreeArrowKey,
} from '../../utils/graphGeometry';
import { useMediaQuery } from '../../utils/useMediaQuery';
import {
  ENSURE_NODE_VISIBLE_2D_EVENT,
  FOCUS_NODE_2D_EVENT,
  ensureNodeVisible2D,
} from '../../utils/nodeNavigation';
import { PresentationHud } from '../ui/PresentationHud';
import { CanvasContextMenu, type ContextMenuTarget } from './CanvasContextMenu';
import { GroupNode, type GroupFlowNode } from './GroupNode';
import { MindNode, type MindFlowNode } from './MindNode';
import { MultiSelectBar } from './MultiSelectBar';
import { RelationEdge, type RelationFlowEdge } from './RelationEdge';

const nodeTypes = {
  mindNode: MindNode,
  groupNode: GroupNode,
};

const edgeTypes = {
  relationEdge: RelationEdge,
};

const ZoomBadge = memo(function ZoomBadge({
  onFit,
  tooltip,
}: {
  onFit: () => void;
  tooltip: string;
}): React.ReactElement {
  const { zoom } = useViewport();
  return (
    <button
      type="button"
      onClick={onFit}
      title={tooltip}
      className="font-mono-heading rounded-xl px-2 py-1 text-[11px] font-semibold text-[var(--nv-text-muted)] transition hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]"
    >
      {Math.round(zoom * 100)}%
    </button>
  );
});

export function Canvas2D({
  onOpenAiExpand,
}: {
  onOpenAiExpand?: (nodeId: string) => void;
} = {}): React.ReactElement {
  const t = useI18n();
  const locale = useSettingsStore((s) => s.locale);
  const isVi = locale === 'vi';
  const resolvedTheme = useSettingsStore((s) => s.resolvedTheme);
  const edgeCurveStyle = useSettingsStore((s) => s.edgeCurveStyle);
  const canvasGridStyle = useSettingsStore((s) => s.canvasGridStyle);
  const nodeDensity = useSettingsStore((s) => s.nodeDensity);
  const mindmapStyle = useSettingsStore((s) => s.mindmapStyle);
  const preferredLayoutDirection = useSettingsStore((s) => s.preferredLayoutDirection);
  const toggleEdgeCurveStyle = useSettingsStore((s) => s.toggleEdgeCurveStyle);
  const cycleCanvasGridStyle = useSettingsStore((s) => s.cycleCanvasGridStyle);
  const toggleNodeDensity = useSettingsStore((s) => s.toggleNodeDensity);
  const toggleMindmapStyle = useSettingsStore((s) => s.toggleMindmapStyle);
  const nodes = useGraphStore((s) => s.nodes);
  const edges = useGraphStore((s) => s.edges);
  const groups = useGraphStore((s) => s.groups);
  const viewMode = useGraphStore((s) => s.viewMode);
  const selectedNodeIds = useGraphStore((s) => s.selectedNodeIds);
  const selectedEdgeId = useGraphStore((s) => s.selectedEdgeId);
  const selectedGroupId = useGraphStore((s) => s.selectedGroupId);
  const editingNodeId = useGraphStore((s) => s.editingNodeId);
  const lassoMode = useGraphStore((s) => s.lassoMode);
  const searchQuery = useGraphStore((s) => s.searchQuery);
  const activeTagFilter = useGraphStore((s) => s.activeTagFilter);
  const fitViewTrigger = useGraphStore((s) => s.fitViewTrigger);
  const readOnlyPreview = useGraphStore((s) => s.readOnlyPreview);
  const presentationMode = useGraphStore((s) => s.presentationMode);
  const presentationOrder = useGraphStore((s) => s.presentationOrder);
  const presentationIndex = useGraphStore((s) => s.presentationIndex);
  const studyMode = useGraphStore((s) => s.studyMode);
  const revealedStudyNodeIds = useGraphStore((s) => s.revealedStudyNodeIds);

  const addNode = useGraphStore((s) => s.addNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const addSiblingNode = useGraphStore((s) => s.addSiblingNode);
  const reparentNode = useGraphStore((s) => s.reparentNode);
  const toggleSubtreeCollapse = useGraphStore((s) => s.toggleSubtreeCollapse);
  const moveNodes = useGraphStore((s) => s.moveNodes);
  const commitNodePositions = useGraphStore((s) => s.commitNodePositions);
  const captureDragSnapshot = useGraphStore((s) => s.captureDragSnapshot);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const addEdge = useGraphStore((s) => s.addEdge);
  const deleteEdge = useGraphStore((s) => s.deleteEdge);
  const moveGroup = useGraphStore((s) => s.moveGroup);
  const commitGroupMove = useGraphStore((s) => s.commitGroupMove);
  const setAllGroupsCollapsed = useGraphStore((s) => s.setAllGroupsCollapsed);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const setSelectedNodes = useGraphStore((s) => s.setSelectedNodes);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const selectEdge = useGraphStore((s) => s.selectEdge);
  const selectGroup = useGraphStore((s) => s.selectGroup);
  const clearSelection = useGraphStore((s) => s.clearSelection);
  const setEditingNodeId = useGraphStore((s) => s.setEditingNodeId);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const setActiveTagFilter = useGraphStore((s) => s.setActiveTagFilter);
  const undo = useGraphStore((s) => s.undo);
  const redo = useGraphStore((s) => s.redo);
  const copySelectedNodes = useGraphStore((s) => s.copySelectedNodes);
  const pasteClipboard = useGraphStore((s) => s.pasteClipboard);
  const duplicateNodes = useGraphStore((s) => s.duplicateNodes);
  const exitReadOnlyPreview = useGraphStore((s) => s.exitReadOnlyPreview);
  const cloneReadOnlyPreviewToNewBoard = useGraphStore((s) => s.cloneReadOnlyPreviewToNewBoard);
  const toggleStudyMode = useGraphStore((s) => s.toggleStudyMode);
  const toggleRevealStudyNode = useGraphStore((s) => s.toggleRevealStudyNode);
  const revealAllStudyNodes = useGraphStore((s) => s.revealAllStudyNodes);
  const resetStudyReveal = useGraphStore((s) => s.resetStudyReveal);
  const applyAutoLayout = useGraphStore((s) => s.applyAutoLayout);
  const announce = useGraphStore((s) => s.announce);

  const { screenToFlowPosition, fitView, setCenter, getViewport, getNodes, zoomIn, zoomOut } = useReactFlow();
  const { isDesktop, isMobile } = useMediaQuery();

  const containerRef = useRef<HTMLDivElement>(null);
  const tagPopoverRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [focusNeighborhood, setFocusNeighborhood] = useState(false);
  const [tagMenuOpen, setTagMenuOpen] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
  const [dropTargetNodeId, setDropTargetNodeId] = useState<string | null>(null);
  const dropTargetRef = useRef<string | null>(null);
  const lassoPointsRef = useRef<Array<{ x: number; y: number }>>([]);
  const isDrawingLassoRef = useRef(false);

  // Trigger fitView when requested (initial load, auto-layout, toolbar button)
  useEffect(() => {
    if (fitViewTrigger === 0 || viewMode !== '2d') return;
    const timer = requestAnimationFrame(() => {
      void fitView({ padding: 0.18, duration: 350 });
    });
    return () => cancelAnimationFrame(timer);
  }, [fitViewTrigger, fitView, viewMode]);

  // Smoothly pan & zoom to active node during Presentation Mode
  useEffect(() => {
    if (!presentationMode || viewMode !== '2d' || presentationOrder.length === 0) return;
    const targetId = presentationOrder[presentationIndex];
    const node = nodes.find((n) => n.id === targetId);
    if (!node) return;
    void setCenter(
      node.position2D.x + DEFAULT_NODE_WIDTH / 2,
      node.position2D.y + DEFAULT_NODE_HEIGHT / 2,
      { zoom: 1.15, duration: 500 },
    );
  }, [presentationMode, presentationIndex, presentationOrder, nodes, viewMode, setCenter]);

  // Smoothly pan to a node when navigated from Outline, Backlinks, Search, or AI Citations
  useEffect(() => {
    if (viewMode !== '2d') return;
    const onFocusEvt = (e: Event) => {
      const nodeId = (e as CustomEvent<{ nodeId?: string }>).detail?.nodeId;
      if (!nodeId) return;
      const target = useGraphStore.getState().nodes.find((n) => n.id === nodeId);
      if (!target) return;
      void setCenter(
        target.position2D.x + DEFAULT_NODE_WIDTH / 2,
        target.position2D.y + DEFAULT_NODE_HEIGHT / 2,
        { zoom: 1.05, duration: 380 },
      );
    };
    window.addEventListener(FOCUS_NODE_2D_EVENT, onFocusEvt);
    return () => window.removeEventListener(FOCUS_NODE_2D_EVENT, onFocusEvt);
  }, [viewMode, setCenter]);

  // Gently pan only if a newly created node falls outside the comfortable viewport area
  useEffect(() => {
    if (viewMode !== '2d') return;
    const onEnsureEvt = (e: Event) => {
      const nodeId = (e as CustomEvent<{ nodeId?: string }>).detail?.nodeId;
      if (!nodeId || !containerRef.current) return;
      const target = useGraphStore.getState().nodes.find((n) => n.id === nodeId);
      if (!target) return;
      const rect = containerRef.current.getBoundingClientRect();
      const vp = getViewport();
      const screenX = target.position2D.x * vp.zoom + vp.x;
      const screenY = target.position2D.y * vp.zoom + vp.y;
      const nodeW = DEFAULT_NODE_WIDTH * vp.zoom;
      const nodeH = DEFAULT_NODE_HEIGHT * vp.zoom;
      const outOfBounds =
        screenX < 36 ||
        screenY < 56 ||
        screenX + nodeW > rect.width - 36 ||
        screenY + nodeH > rect.height - 64;
      if (outOfBounds) {
        void setCenter(
          target.position2D.x + DEFAULT_NODE_WIDTH / 2,
          target.position2D.y + DEFAULT_NODE_HEIGHT / 2,
          { zoom: vp.zoom, duration: 280 },
        );
      }
    };
    window.addEventListener(ENSURE_NODE_VISIBLE_2D_EVENT, onEnsureEvt);
    return () => window.removeEventListener(ENSURE_NODE_VISIBLE_2D_EVENT, onEnsureEvt);
  }, [viewMode, getViewport, setCenter]);

  useEffect(() => {
    if (!tagMenuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (tagPopoverRef.current && !tagPopoverRef.current.contains(e.target as Node)) {
        setTagMenuOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setTagMenuOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [tagMenuOpen]);

  const handleApplyMeasuredLayout = useCallback(
    (dir: LayoutDirection) => {
      const measuredMap = new Map<string, { width: number; height: number }>();
      for (const fn of getNodes()) {
        const w = fn.measured?.width;
        const h = fn.measured?.height;
        if (typeof w === 'number' && typeof h === 'number' && w > 0 && h > 0) {
          measuredMap.set(fn.id, { width: w, height: h });
        }
      }
      applyAutoLayout(dir, measuredMap.size > 0 ? measuredMap : undefined);
    },
    [getNodes, applyAutoLayout],
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const revealedStudySet = useMemo(() => new Set(revealedStudyNodeIds), [revealedStudyNodeIds]);

  const allBoardTags = useMemo(() => {
    const counts = new Map<string, number>();
    for (const n of nodes) {
      for (const tag of n.tags) {
        const clean = tag.trim();
        if (!clean) continue;
        counts.set(clean, (counts.get(clean) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12);
  }, [nodes]);

  const { hiddenNodeIds: subtreeHiddenIds, hiddenCounts: subtreeHiddenCounts } = useMemo(
    () => computeHiddenBySubtreeCollapse(nodes, edges),
    [nodes, edges],
  );

  const collapsedGroupIds = useMemo(
    () => new Set(groups.filter((g) => g.collapsed).map((g) => g.id)),
    [groups],
  );

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);
  const groupById = useMemo(() => new Map(groups.map((g) => [g.id, g])), [groups]);
  const selectedNodeSet = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);
  const singleSelectedId = selectedNodeIds.length === 1 ? selectedNodeIds[0] : null;
  const hierarchyMetaMap = useMemo(() => computeNodeHierarchyMeta(nodes, edges), [nodes, edges]);

  const { focusNodeSet, focusEdgeSet } = useMemo(() => {
    const fNodes = new Set<string>();
    const fEdges = new Set<string>();
    if (!focusNeighborhood || !singleSelectedId) {
      return { focusNodeSet: fNodes, focusEdgeSet: fEdges };
    }
    fNodes.add(singleSelectedId);
    for (const edge of edges) {
      if (edge.sourceId === singleSelectedId || edge.targetId === singleSelectedId) {
        fEdges.add(edge.id);
        fNodes.add(edge.sourceId);
        fNodes.add(edge.targetId);
      }
    }
    return { focusNodeSet: fNodes, focusEdgeSet: fEdges };
  }, [focusNeighborhood, singleSelectedId, edges]);

  const handleToggleFocusOnNode = useCallback(
    (nodeId: string) => {
      if (focusNeighborhood && selectedNodeIds.length === 1 && selectedNodeIds[0] === nodeId) {
        setFocusNeighborhood(false);
      } else {
        selectSingleNode(nodeId, false);
        setFocusNeighborhood(true);
      }
    },
    [focusNeighborhood, selectedNodeIds, selectSingleNode],
  );

  const groupMemberCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const node of nodes) {
      if (node.groupId) {
        counts.set(node.groupId, (counts.get(node.groupId) ?? 0) + 1);
      }
    }
    return counts;
  }, [nodes]);

  const allGroupsCollapsed =
    groups.length > 0 && groups.every((g) => g.collapsed);

  const focusActive = focusNeighborhood && Boolean(singleSelectedId);

  const flowNodes = useMemo<Array<GroupFlowNode | MindFlowNode>>(() => {
    const groupFlowNodes: GroupFlowNode[] = groups.map((grp) => ({
      id: `group-${grp.id}`,
      type: 'groupNode',
      position: grp.position2D ?? { x: 100, y: 100 },
      selected: selectedGroupId === grp.id,
      zIndex: grp.collapsed ? 5 : 0,
      data: {
        group: grp,
        memberCount: groupMemberCounts.get(grp.id) ?? 0,
      },
    }));

    const visibleMindNodes: MindFlowNode[] = nodes
      .filter((n) => !(n.groupId && collapsedGroupIds.has(n.groupId)) && !subtreeHiddenIds.has(n.id))
      .map((node) => {
        const matchesQuery =
          normalizedQuery.length > 0 &&
          (node.title.toLowerCase().includes(normalizedQuery) ||
            (node.description ?? '').toLowerCase().includes(normalizedQuery) ||
            node.tags.some((t) => t.toLowerCase().includes(normalizedQuery)));

        const matchesTag =
          !activeTagFilter ||
          node.tags.some((t) => t.toLowerCase() === activeTagFilter.toLowerCase());

        const matches =
          (normalizedQuery.length > 0 && matchesQuery) ||
          (Boolean(activeTagFilter) && matchesTag);

        const dimmedBySearch = normalizedQuery.length > 0 && !matchesQuery;
        const dimmedByTag = Boolean(activeTagFilter) && !matchesTag;
        const dimmedByFocus = focusActive && !focusNodeSet.has(node.id);
        const meta = hierarchyMetaMap.get(node.id) ?? {
          isRoot: false,
          depth: 1,
          childCount: 0,
          connectionCount: 0,
        };
        const isStudyMasked = studyMode && !meta.isRoot && !revealedStudySet.has(node.id);

        return {
          id: node.id,
          type: 'mindNode',
          position: node.position2D,
          selected: selectedNodeSet.has(node.id),
          zIndex: meta.isRoot ? 12 : 10,
          data: {
            node,
            isSearchMatch: matches,
            isDimmed: dimmedBySearch || dimmedByTag || dimmedByFocus,
            isRoot: meta.isRoot,
            depth: meta.depth,
            childCount: meta.childCount,
            connectionCount: meta.connectionCount,
            hiddenDescendantCount: subtreeHiddenCounts.get(node.id) ?? 0,
            singleSelected: singleSelectedId === node.id,
            isFocusTarget: focusActive && singleSelectedId === node.id,
            isDropTarget: dropTargetNodeId === node.id,
            isStudyMasked,
            isReadOnly: Boolean(readOnlyPreview),
            onToggleFocus: handleToggleFocusOnNode,
            onAiExpand: onOpenAiExpand,
            onRevealStudy: toggleRevealStudyNode,
          },
        };
      });

    return [...groupFlowNodes, ...visibleMindNodes];
  }, [
    groups,
    nodes,
    groupMemberCounts,
    collapsedGroupIds,
    subtreeHiddenIds,
    subtreeHiddenCounts,
    selectedGroupId,
    selectedNodeSet,
    normalizedQuery,
    activeTagFilter,
    focusActive,
    focusNodeSet,
    hierarchyMetaMap,
    singleSelectedId,
    dropTargetNodeId,
    studyMode,
    revealedStudySet,
    readOnlyPreview,
    handleToggleFocusOnNode,
    onOpenAiExpand,
    toggleRevealStudyNode,
  ]);

  const flowEdges = useMemo<RelationFlowEdge[]>(() => {
    const result: RelationFlowEdge[] = [];
    for (const edge of edges) {
      const srcNode = nodeById.get(edge.sourceId);
      const tgtNode = nodeById.get(edge.targetId);
      if (!srcNode || !tgtNode) continue;
      if (subtreeHiddenIds.has(srcNode.id) || subtreeHiddenIds.has(tgtNode.id)) continue;

      const srcCollapsedGroup =
        srcNode.groupId && collapsedGroupIds.has(srcNode.groupId)
          ? srcNode.groupId
          : null;
      const tgtCollapsedGroup =
        tgtNode.groupId && collapsedGroupIds.has(tgtNode.groupId)
          ? tgtNode.groupId
          : null;

      if (srcCollapsedGroup && srcCollapsedGroup === tgtCollapsedGroup) {
        continue;
      }

      const mappedSource = srcCollapsedGroup ? `group-${srcCollapsedGroup}` : edge.sourceId;
      const mappedTarget = tgtCollapsedGroup ? `group-${tgtCollapsedGroup}` : edge.targetId;

      const srcPos = srcCollapsedGroup
        ? (groupById.get(srcCollapsedGroup)?.position2D ?? srcNode.position2D)
        : srcNode.position2D;
      const tgtPos = tgtCollapsedGroup
        ? (groupById.get(tgtCollapsedGroup)?.position2D ?? tgtNode.position2D)
        : tgtNode.position2D;

      const srcColor = srcCollapsedGroup
        ? (groupById.get(srcCollapsedGroup)?.color ?? srcNode.color)
        : srcNode.color;
      const tgtColor = tgtCollapsedGroup
        ? (groupById.get(tgtCollapsedGroup)?.color ?? tgtNode.color)
        : tgtNode.color;

      const { sourceHandle, targetHandle } = computeSmartHandles(srcPos, tgtPos, {
        edgeType: edge.type,
        layoutDirection: preferredLayoutDirection,
      });

      const isSelected = selectedEdgeId === edge.id;
      const isHighlighted = focusActive && focusEdgeSet.has(edge.id);
      const isDimmed = focusActive && !isHighlighted && !isSelected;

      const arrowColor = isSelected
        ? '#10B981'
        : edge.color || (edge.type === 'hierarchy' ? tgtColor : '#A855F7');

      const markerEnd =
        edge.direction === 'forward' || edge.direction === 'both'
          ? { type: MarkerType.ArrowClosed, color: arrowColor, width: 17, height: 17 }
          : undefined;
      const markerStart =
        edge.direction === 'both'
          ? { type: MarkerType.ArrowClosed, color: arrowColor, width: 17, height: 17 }
          : undefined;

      const targetDepth = hierarchyMetaMap.get(edge.targetId)?.depth ?? 1;

      result.push({
        id: edge.id,
        type: 'relationEdge',
        source: mappedSource,
        target: mappedTarget,
        sourceHandle,
        targetHandle,
        selected: isSelected,
        markerEnd,
        markerStart,
        data: {
          edge,
          sourceColor: srcColor,
          targetColor: tgtColor,
          targetDepth,
          curveStyle: edgeCurveStyle,
          isDimmed,
          isHighlighted,
          isReadOnly: Boolean(readOnlyPreview),
        },
      });
    }
    return result;
  }, [
    edges,
    nodeById,
    groupById,
    hierarchyMetaMap,
    collapsedGroupIds,
    subtreeHiddenIds,
    selectedEdgeId,
    focusActive,
    focusEdgeSet,
    edgeCurveStyle,
    preferredLayoutDirection,
    readOnlyPreview,
  ]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<Node>[]) => {
      const store = useGraphStore.getState();
      const movedGroupIds = new Set<string>();
      const rawNodeMoves: Array<{ id: string; position2D: { x: number; y: number } }> = [];

      // Process group drags first so member nodes aren't double-translated when group+members are selected
      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          if (change.id.startsWith('group-')) {
            const groupId = change.id.slice('group-'.length);
            const grp = store.groups.find((g) => g.id === groupId);
            if (grp) {
              const prevX = grp.position2D?.x ?? 0;
              const prevY = grp.position2D?.y ?? 0;
              const dx = change.position.x - prevX;
              const dy = change.position.y - prevY;
              if (dx !== 0 || dy !== 0) {
                moveGroup(groupId, dx, dy, false);
                movedGroupIds.add(groupId);
              }
            }
          } else {
            rawNodeMoves.push({ id: change.id, position2D: change.position });
          }
        }
      }

      if (rawNodeMoves.length > 0) {
        const currentNodesMap = new Map(store.nodes.map((n) => [n.id, n]));
        const filteredNodeMoves = rawNodeMoves.filter((m) => {
          const gid = currentNodesMap.get(m.id)?.groupId;
          return !(gid && movedGroupIds.has(gid));
        });
        if (filteredNodeMoves.length > 0) {
          moveNodes(filteredNodeMoves, false);
        }
      }
    },
    [moveGroup, moveNodes],
  );

  const handleNodeDrag = useCallback(
    (_event: React.MouseEvent, draggedNode: Node, draggedNodes: Node[]) => {
      if (readOnlyPreview || draggedNodes.length > 1 || draggedNode.id.startsWith('group-')) {
        if (dropTargetRef.current !== null) {
          dropTargetRef.current = null;
          setDropTargetNodeId(null);
        }
        return;
      }

      const dragW = draggedNode.measured?.width ?? DEFAULT_NODE_WIDTH;
      const dragH = draggedNode.measured?.height ?? DEFAULT_NODE_HEIGHT;
      const cx = draggedNode.position.x + dragW / 2;
      const cy = draggedNode.position.y + dragH / 2;

      const storeEdges = useGraphStore.getState().edges;
      const descendants = new Set<string>([draggedNode.id]);
      const queue = [draggedNode.id];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const e of storeEdges) {
          if (e.sourceId === cur && e.type === 'hierarchy' && !descendants.has(e.targetId)) {
            descendants.add(e.targetId);
            queue.push(e.targetId);
          }
        }
      }

      let foundId: string | null = null;
      for (const candidate of getNodes()) {
        if (candidate.id.startsWith('group-') || descendants.has(candidate.id)) continue;
        const cw = candidate.measured?.width ?? DEFAULT_NODE_WIDTH;
        const ch = candidate.measured?.height ?? DEFAULT_NODE_HEIGHT;
        if (
          cx >= candidate.position.x &&
          cx <= candidate.position.x + cw &&
          cy >= candidate.position.y &&
          cy <= candidate.position.y + ch
        ) {
          foundId = candidate.id;
          break;
        }
      }

      if (dropTargetRef.current !== foundId) {
        dropTargetRef.current = foundId;
        setDropTargetNodeId(foundId);
      }
    },
    [readOnlyPreview, getNodes],
  );

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, draggedNode: Node, draggedNodes: Node[]) => {
      const allDragged = draggedNodes.length > 0 ? draggedNodes : [draggedNode];
      const pendingTarget = dropTargetRef.current;
      dropTargetRef.current = null;
      setDropTargetNodeId(null);

      if (
        pendingTarget &&
        allDragged.length === 1 &&
        !allDragged[0].id.startsWith('group-') &&
        reparentNode(allDragged[0].id, pendingTarget)
      ) {
        useGraphStore.setState({ dragSnapshot: null });
        return;
      }

      const mindIds: string[] = [];
      for (const item of allDragged) {
        if (item.id.startsWith('group-')) {
          commitGroupMove(item.id.slice('group-'.length));
        } else {
          mindIds.push(item.id);
        }
      }
      if (mindIds.length > 0) {
        commitNodePositions(mindIds);
      }
    },
    [commitGroupMove, commitNodePositions, reparentNode],
  );

  const handleSelectionChange = useCallback(
    ({ nodes: selNodes, edges: selEdges }: OnSelectionChangeParams) => {
      const mindIds = selNodes
        .filter((n) => !n.id.startsWith('group-'))
        .map((n) => n.id);
      const grpNode = selNodes.find((n) => n.id.startsWith('group-'));

      if (mindIds.length > 0) {
        const same =
          mindIds.length === selectedNodeIds.length &&
          mindIds.every((id, idx) => selectedNodeIds[idx] === id);
        if (!same) setSelectedNodes(mindIds);
      } else if (grpNode) {
        const gid = grpNode.id.slice('group-'.length);
        if (selectedGroupId !== gid) selectGroup(gid, false);
      } else if (selEdges.length > 0) {
        const eid = selEdges[0].id;
        if (selectedEdgeId !== eid) selectEdge(eid, false);
      } else if (selectedNodeIds.length > 0 || selectedEdgeId || selectedGroupId) {
        clearSelection();
      }
    },
    [
      selectedNodeIds,
      selectedGroupId,
      selectedEdgeId,
      setSelectedNodes,
      selectGroup,
      selectEdge,
      clearSelection,
    ],
  );

  const handleConnect = useCallback(
    (connection: Connection) => {
      if (!connection.source || !connection.target) return;
      const sourceId = connection.source.startsWith('group-')
        ? null
        : connection.source;
      const targetId = connection.target.startsWith('group-')
        ? null
        : connection.target;
      if (!sourceId || !targetId || sourceId === targetId) return;

      const store = useGraphStore.getState();
      const targetHasHierarchyParent = store.edges.some(
        (e) => e.targetId === targetId && e.type === 'hierarchy',
      );
      let createsHierarchyCycle = false;
      if (!targetHasHierarchyParent) {
        const visited = new Set<string>([targetId]);
        const q = [targetId];
        while (q.length > 0) {
          const cur = q.shift()!;
          for (const e of store.edges) {
            if (e.sourceId === cur && e.type === 'hierarchy' && !visited.has(e.targetId)) {
              if (e.targetId === sourceId) {
                createsHierarchyCycle = true;
                break;
              }
              visited.add(e.targetId);
              q.push(e.targetId);
            }
          }
          if (createsHierarchyCycle) break;
        }
      }

      if (!targetHasHierarchyParent && !createsHierarchyCycle) {
        const srcColor = nodeById.get(sourceId)?.color;
        addEdge(sourceId, targetId, {
          type: 'hierarchy',
          direction: 'forward',
          color: srcColor,
        });
      } else {
        addEdge(sourceId, targetId, { type: 'relation', direction: 'forward' });
      }
    },
    [addEdge, nodeById],
  );

  const handlePaneClick = useCallback(
    (event: React.MouseEvent) => {
      const now = Date.now();
      const isMouseDouble = event.detail === 2;
      let isTouchDouble = false;

      if (!isMouseDouble && lastTapRef.current) {
        const dt = now - lastTapRef.current.time;
        const dist = Math.hypot(
          event.clientX - lastTapRef.current.x,
          event.clientY - lastTapRef.current.y,
        );
        if (dt > 30 && dt < 340 && dist < 28) {
          isTouchDouble = true;
        }
      }

      if (isMouseDouble || isTouchDouble) {
        lastTapRef.current = null;
        if (readOnlyPreview) return;
        const flowPos = screenToFlowPosition({
          x: event.clientX,
          y: event.clientY,
        });
        addNode({
          x: flowPos.x - DEFAULT_NODE_WIDTH / 2,
          y: flowPos.y - DEFAULT_NODE_HEIGHT / 2,
        });
        return;
      }

      lastTapRef.current = { time: now, x: event.clientX, y: event.clientY };
      if (editingNodeId) setEditingNodeId(null);
      clearSelection();
    },
    [screenToFlowPosition, addNode, editingNodeId, setEditingNodeId, clearSelection, readOnlyPreview],
  );

  // Mindmap Keyboard Shortcuts (Tab, Enter, Delete/Backspace, F2, Ctrl+G, Escape)
  useEffect(() => {
    if (viewMode !== '2d') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.querySelector('dialog[open]') ||
        document.querySelector('[data-command-palette="open"]')
      ) {
        return;
      }
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target?.isContentEditable) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        redo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && selectedNodeIds.length > 0) {
        e.preventDefault();
        copySelectedNodes();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        const visibleIds = nodes
          .filter((n) => !(n.groupId && collapsedGroupIds.has(n.groupId)) && !subtreeHiddenIds.has(n.id))
          .map((n) => n.id);
        setSelectedNodes(visibleIds);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key === '0') {
        e.preventDefault();
        void fitView({ padding: 0.18, duration: 300 });
        return;
      }

      if (
        !presentationMode &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        (e.key === 'ArrowUp' ||
          e.key === 'ArrowDown' ||
          e.key === 'ArrowLeft' ||
          e.key === 'ArrowRight')
      ) {
        const visibleNodes = nodes.filter(
          (n) => !(n.groupId && collapsedGroupIds.has(n.groupId)) && !subtreeHiddenIds.has(n.id),
        );
        if (visibleNodes.length === 0) return;
        e.preventDefault();
        if (selectedNodeIds.length !== 1) {
          const rootNode =
            visibleNodes.find((n) => hierarchyMetaMap.get(n.id)?.isRoot) ?? visibleNodes[0];
          selectSingleNode(rootNode.id, false);
          ensureNodeVisible2D(rootNode.id);
          return;
        }
        const visibleIds = new Set(visibleNodes.map((n) => n.id));
        const visibleEdges = edges.filter(
          (ed) => visibleIds.has(ed.sourceId) && visibleIds.has(ed.targetId),
        );
        const nextId = findNextTreeNavigationNode(
          selectedNodeIds[0],
          e.key as TreeArrowKey,
          visibleNodes,
          visibleEdges,
        );
        if (nextId) {
          selectSingleNode(nextId, false);
          ensureNodeVisible2D(nextId);
        }
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void fitView({ padding: 0.18, duration: 300 });
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && (e.key === '+' || e.key === '=')) {
        e.preventDefault();
        void zoomIn({ duration: 180 });
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key === '-') {
        e.preventDefault();
        void zoomOut({ duration: 180 });
        return;
      }

      if (readOnlyPreview) {
        if (e.key === 'Escape') {
          clearSelection();
        }
        return;
      }

      if (e.key === ' ' && !presentationMode && selectedNodeIds.length === 1) {
        const hasChildren = edges.some(
          (ed) => ed.sourceId === selectedNodeIds[0] && ed.type === 'hierarchy',
        );
        if (hasChildren) {
          e.preventDefault();
          toggleSubtreeCollapse(selectedNodeIds[0]);
          return;
        }
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        pasteClipboard();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && selectedNodeIds.length > 0) {
        e.preventDefault();
        duplicateNodes(selectedNodeIds);
        return;
      }

      if (e.key === 'Tab' && selectedNodeIds.length === 1) {
        e.preventDefault();
        addChildNode(selectedNodeIds[0]);
        return;
      }

      if (e.key === 'Enter' && selectedNodeIds.length === 1) {
        e.preventDefault();
        addSiblingNode(selectedNodeIds[0]);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeIds.length > 0) {
          e.preventDefault();
          deleteNodes(selectedNodeIds);
        } else if (selectedEdgeId) {
          e.preventDefault();
          deleteEdge(selectedEdgeId);
        }
        return;
      }

      if (e.key === 'F2' && selectedNodeIds.length === 1) {
        e.preventDefault();
        setEditingNodeId(selectedNodeIds[0]);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g' && selectedNodeIds.length >= 2) {
        e.preventDefault();
        createGroupFromSelection(selectedNodeIds);
        return;
      }

      if (e.key === 'Escape') {
        if (lassoMode) {
          setLassoMode(false);
        } else if (editingNodeId) {
          setEditingNodeId(null);
        } else {
          clearSelection();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    viewMode,
    nodes,
    edges,
    collapsedGroupIds,
    subtreeHiddenIds,
    hierarchyMetaMap,
    presentationMode,
    selectedNodeIds,
    selectedEdgeId,
    editingNodeId,
    lassoMode,
    addChildNode,
    addSiblingNode,
    deleteNodes,
    deleteEdge,
    setEditingNodeId,
    createGroupFromSelection,
    setLassoMode,
    setSelectedNodes,
    selectSingleNode,
    toggleSubtreeCollapse,
    clearSelection,
    undo,
    redo,
    copySelectedNodes,
    pasteClipboard,
    duplicateNodes,
    fitView,
    zoomIn,
    zoomOut,
    readOnlyPreview,
  ]);

  // Lasso pointer handlers (use lassoPointsRef to avoid stale state during fast touch strokes)
  const handleLassoPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    isDrawingLassoRef.current = true;
    const initial = [{ x: e.clientX - rect.left, y: e.clientY - rect.top }];
    lassoPointsRef.current = initial;
    setLassoPoints(initial);
  };

  const handleLassoPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawingLassoRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const prev = lassoPointsRef.current;
    const last = prev[prev.length - 1];
    if (last && Math.hypot(x - last.x, y - last.y) < 4) return;
    const next = [...prev, { x, y }];
    lassoPointsRef.current = next;
    setLassoPoints(next);
  };

  const handleLassoPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawingLassoRef.current) return;
    isDrawingLassoRef.current = false;
    const rect = e.currentTarget.getBoundingClientRect();
    const currentPoints = lassoPointsRef.current;

    if (currentPoints.length >= 3) {
      const flowPoly = currentPoints.map((pt) =>
        screenToFlowPosition({ x: rect.left + pt.x, y: rect.top + pt.y }),
      );

      const hitIds = nodes
        .filter((n) => !(n.groupId && collapsedGroupIds.has(n.groupId)))
        .filter((n) => {
          const center = {
            x: n.position2D.x + DEFAULT_NODE_WIDTH / 2,
            y: n.position2D.y + DEFAULT_NODE_HEIGHT / 2,
          };
          return pointInPolygon(center, flowPoly);
        })
        .map((n) => n.id);

      setSelectedNodes(hitIds);
      announce(
        hitIds.length > 0
          ? t.store.lassoHit(hitIds.length)
          : t.store.lassoMiss,
      );
    }

    lassoPointsRef.current = [];
    setLassoPoints([]);
    setLassoMode(false);
  };

  const lassoPathString =
    lassoPoints.length > 1
      ? `M ${lassoPoints.map((p) => `${p.x},${p.y}`).join(' L ')} Z`
      : '';

  return (
    <div ref={containerRef} className="nv-canvas-ambient relative h-full w-full overflow-hidden bg-[var(--nv-canvas)]">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onNodeDragStart={() => captureDragSnapshot()}
        onNodeDrag={handleNodeDrag}
        onNodeDragStop={handleNodeDragStop}
        onSelectionChange={handleSelectionChange}
        onConnect={handleConnect}
        onPaneClick={(e) => {
          setContextMenu(null);
          handlePaneClick(e);
        }}
        onPaneContextMenu={(e) => {
          e.preventDefault();
          setContextMenu({
            kind: 'pane',
            x: e.clientX,
            y: e.clientY,
            flowPos: screenToFlowPosition({ x: e.clientX, y: e.clientY }),
          });
        }}
        onNodeClick={(_e, node) => {
          setContextMenu(null);
          if (node.id.startsWith('group-')) {
            selectGroup(node.id.slice('group-'.length), !isDesktop && !isMobile);
          } else {
            selectSingleNode(node.id, !isDesktop && !isMobile);
          }
        }}
        onNodeContextMenu={(e, node) => {
          e.preventDefault();
          if (node.id.startsWith('group-')) return;
          setContextMenu({
            kind: 'node',
            x: e.clientX,
            y: e.clientY,
            nodeId: node.id,
          });
        }}
        onEdgeClick={(_e, edge) => {
          setContextMenu(null);
          selectEdge(edge.id, true);
        }}
        onEdgeContextMenu={(e, edge) => {
          e.preventDefault();
          setContextMenu({
            kind: 'edge',
            x: e.clientX,
            y: e.clientY,
            edgeId: edge.id,
          });
        }}
        nodesDraggable={!readOnlyPreview}
        nodesConnectable={!readOnlyPreview}
        connectionMode={ConnectionMode.Loose}
        zoomOnDoubleClick={false}
        selectionOnDrag={false}
        selectionKeyCode="Shift"
        multiSelectionKeyCode={['Shift', 'Meta', 'Control']}
        panOnDrag={!lassoMode}
        deleteKeyCode={null}
        minZoom={0.2}
        maxZoom={2.2}
        fitView
        colorMode={resolvedTheme}
        proOptions={{ hideAttribution: true }}
      >
        {canvasGridStyle !== 'none' && (
          <Background
            variant={
              canvasGridStyle === 'lines' ? BackgroundVariant.Lines : BackgroundVariant.Dots
            }
            gap={24}
            size={canvasGridStyle === 'lines' ? 1 : 1.25}
            color={
              resolvedTheme === 'dark'
                ? canvasGridStyle === 'lines'
                  ? 'rgba(255, 255, 255, 0.04)'
                  : '#272A33'
                : canvasGridStyle === 'lines'
                  ? 'rgba(15, 23, 42, 0.06)'
                  : '#C5CDDB'
            }
          />
        )}

        <Controls
          showInteractive={false}
          position={isMobile ? 'bottom-right' : 'bottom-left'}
          className={isMobile ? '!bottom-3 !right-3' : '!bottom-4 !left-4'}
        />

        {!isMobile && (
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            bgColor={resolvedTheme === 'dark' ? '#181a1f' : '#ffffff'}
            nodeColor={(n) => {
              if (n.id.startsWith('group-')) return 'rgba(14, 165, 233, 0.25)';
              const found = nodeById.get(n.id);
              return found?.color ?? '#0EA5E9';
            }}
            maskColor={resolvedTheme === 'dark' ? 'rgba(9, 13, 22, 0.72)' : 'rgba(226, 232, 240, 0.62)'}
            className="!bottom-4 !right-4"
          />
        )}
      </ReactFlow>

      {/* 2D GitMind-inspired Floating Pill Dock (streamlined single-row with compact Tag Filter popover) */}
      {!lassoMode && (
        <div className="pointer-events-none absolute left-3 top-3 z-10 flex max-w-[calc(100%-64px)] flex-col items-start gap-2 sm:max-w-[calc(100%-180px)]">
          <div className="nv-pill-dock pointer-events-auto flex flex-wrap items-center gap-0.5 rounded-full px-2 py-1">
            <button
              type="button"
              onClick={toggleEdgeCurveStyle}
              title={t.canvas2d.edgeStyleTooltip}
              className="nv-ghost-btn inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium text-[var(--nv-text)]"
            >
              {edgeCurveStyle === 'organic' ? (
                <Spline className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              ) : (
                <CornerDownRight className="h-3.5 w-3.5 text-[var(--nv-accent)]" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {edgeCurveStyle === 'organic' ? t.canvas2d.edgeOrganic : t.canvas2d.edgeStep}
              </span>
            </button>

            <button
              type="button"
              onClick={cycleCanvasGridStyle}
              title={t.canvas2d.gridCycleTooltip}
              className="nv-ghost-btn inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium text-[var(--nv-text)]"
            >
              <Grid3X3 className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" aria-hidden="true" />
              <span className="hidden sm:inline">
                {canvasGridStyle === 'dots'
                  ? t.canvas2d.gridDots
                  : canvasGridStyle === 'lines'
                    ? t.canvas2d.gridLines
                    : t.canvas2d.gridNone}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={nodeDensity === 'compact'}
              onClick={toggleNodeDensity}
              title={
                isVi
                  ? 'Chuyển mật độ thẻ (Đầy đủ / Gọn nhẹ)'
                  : 'Toggle card density (Comfortable / Compact)'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-medium transition ${
                nodeDensity === 'compact'
                  ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                  : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
              }`}
            >
              {nodeDensity === 'compact' ? (
                <Minimize2 className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span className="hidden md:inline">
                {nodeDensity === 'compact'
                  ? isVi
                    ? 'Gọn'
                    : 'Compact'
                  : isVi
                    ? 'Đầy đủ'
                    : 'Rich'}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={mindmapStyle === 'branch'}
              onClick={toggleMindmapStyle}
              title={
                isVi
                  ? 'Kiểu Mindmap (Thẻ hiện đại / Nhánh cổ điển)'
                  : 'Mindmap Style (Modern Cards / Classic Branches)'
              }
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-medium transition ${
                mindmapStyle === 'branch'
                  ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                  : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
              }`}
            >
              <GitFork className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden md:inline">
                {mindmapStyle === 'branch'
                  ? isVi
                    ? 'Nhánh'
                    : 'Branches'
                  : isVi
                    ? 'Thẻ'
                    : 'Cards'}
              </span>
            </button>

            <button
              type="button"
              aria-pressed={focusNeighborhood}
              onClick={() => setFocusNeighborhood((v) => !v)}
              title={t.canvas2d.focusModeTooltip}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-2 py-1 text-xs font-medium transition ${
                focusNeighborhood
                  ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                  : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
              }`}
            >
              <Crosshair className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{t.canvas2d.focusMode}</span>
            </button>

            {allBoardTags.length > 0 && (
              <div ref={tagPopoverRef} className="relative">
                <button
                  type="button"
                  aria-expanded={tagMenuOpen}
                  aria-pressed={Boolean(activeTagFilter)}
                  onClick={() => setTagMenuOpen((v) => !v)}
                  title={isVi ? 'Lọc theo #Tag' : 'Filter by #Tag'}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-xs font-medium transition ${
                    activeTagFilter
                      ? 'border-[var(--nv-pressed-border)] bg-[var(--nv-pressed-bg)] text-[var(--nv-pressed-text)]'
                      : 'border-transparent text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)] hover:text-[var(--nv-text)]'
                  }`}
                >
                  <Tag className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="max-w-[90px] truncate">
                    {activeTagFilter ? `#${activeTagFilter}` : 'Tags'}
                  </span>
                </button>

                {tagMenuOpen && (
                  <div className="nv-glass-panel nv-pop-in absolute left-0 top-9 z-40 w-56 rounded-2xl p-2">
                    <div className="mb-1.5 flex items-center justify-between px-1.5">
                      <span className="font-mono-heading text-[10px] font-semibold uppercase tracking-wider text-[var(--nv-text-muted)]">
                        {isVi ? 'Lọc theo thẻ' : 'Filter by Tag'}
                      </span>
                      {activeTagFilter && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveTagFilter(null);
                            setTagMenuOpen(false);
                          }}
                          className="text-[10px] font-semibold text-[var(--nv-accent)] hover:underline"
                        >
                          {isVi ? 'Bỏ lọc' : 'Clear'}
                        </button>
                      )}
                    </div>
                    <div className="nexus-scroll flex max-h-52 flex-wrap gap-1 overflow-y-auto p-0.5">
                      {allBoardTags.map(([tag, count]) => {
                        const active = activeTagFilter?.toLowerCase() === tag.toLowerCase();
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => {
                              setActiveTagFilter(active ? null : tag);
                              setTagMenuOpen(false);
                            }}
                            className={`rounded-full px-2 py-0.5 font-mono text-[11px] transition ${
                              active
                                ? 'bg-[var(--nv-accent)] font-semibold text-white'
                                : 'bg-[var(--nv-muted)] text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                            }`}
                          >
                            #{tag} <span className="opacity-65">{count}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {groups.length > 0 && (
              <button
                type="button"
                onClick={() => setAllGroupsCollapsed(!allGroupsCollapsed)}
                title={
                  allGroupsCollapsed
                    ? t.canvas2d.expandAllGroups
                    : t.canvas2d.collapseAllGroups
                }
                className="nv-ghost-btn inline-flex items-center gap-1.5 rounded-xl px-2 py-1 text-xs font-medium text-[var(--nv-text)]"
              >
                {allGroupsCollapsed ? (
                  <ChevronsUpDown className="h-3.5 w-3.5 text-[var(--nv-emerald)]" aria-hidden="true" />
                ) : (
                  <ChevronsDownUp className="h-3.5 w-3.5 text-[var(--nv-text-muted)]" aria-hidden="true" />
                )}
                <span className="hidden md:inline">
                  {allGroupsCollapsed
                    ? t.canvas2d.expandAllGroups
                    : t.canvas2d.collapseAllGroups}
                </span>
              </button>
            )}

            <span className="mx-0.5 h-4 w-px bg-[var(--nv-border)]" aria-hidden="true" />

            <ZoomBadge
              tooltip={t.canvas2d.zoomFitTooltip}
              onFit={() => void fitView({ padding: 0.18, duration: 300 })}
            />
          </div>
        </div>
      )}

      {/* Read-Only Preview Banner */}
      {readOnlyPreview && (
        <div className="nv-glass-panel nv-pop-in pointer-events-auto absolute right-3 top-3 z-20 flex flex-wrap items-center gap-2 rounded-2xl border-amber-500/40 px-3 py-2 text-xs">
          <Shield className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <div className="min-w-0">
            <span className="font-semibold text-[var(--nv-text)]">{readOnlyPreview.title}</span>
            <span className="ml-1.5 text-[11px] text-[var(--nv-text-muted)]">
              ({isVi ? 'Chỉ xem' : 'Read-only'} · @{readOnlyPreview.authorHandle})
            </span>
          </div>
          <button
            type="button"
            onClick={() => void cloneReadOnlyPreviewToNewBoard()}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-600"
          >
            <CopyPlus className="h-3 w-3" />
            {isVi ? 'Lưu thành bảng mới' : 'Save as New Board'}
          </button>
          <button
            type="button"
            onClick={() => void exitReadOnlyPreview()}
            className="rounded-xl border border-[var(--nv-border)] px-2.5 py-1 text-[11px] font-medium text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)]"
          >
            {isVi ? 'Thoát xem' : 'Exit'}
          </button>
        </div>
      )}

      {/* Study Mode HUD */}
      {studyMode && (() => {
        const maskableIds = nodes.filter((n) => !hierarchyMetaMap.get(n.id)?.isRoot).map((n) => n.id);
        const maskableSet = new Set(maskableIds);
        const revealedCount = revealedStudyNodeIds.filter((rid) => maskableSet.has(rid)).length;
        const allRevealed = maskableIds.length > 0 && revealedCount >= maskableIds.length;
        return (
          <div className="nv-glass-panel nv-slide-up pointer-events-auto absolute bottom-14 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border-amber-500/40 px-3.5 py-2 text-xs">
            <GraduationCap className={`h-4 w-4 ${allRevealed ? 'text-[var(--nv-emerald)]' : 'text-amber-500'}`} aria-hidden="true" />
            <span className={`font-semibold ${allRevealed ? 'text-[var(--nv-emerald)]' : 'text-[var(--nv-text)]'}`}>
              {isVi ? 'Ôn tập:' : 'Study:'} {revealedCount}/{maskableIds.length}
            </span>
            <button
              type="button"
              onClick={revealAllStudyNodes}
              className="inline-flex items-center gap-1 rounded-xl bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-500 hover:bg-amber-500/25"
            >
              <Eye className="h-3 w-3" />
              {isVi ? 'Mở tất cả' : 'Reveal all'}
            </button>
            <button
              type="button"
              onClick={resetStudyReveal}
              className="inline-flex items-center gap-1 rounded-xl border border-[var(--nv-border)] px-2 py-1 text-[11px] text-[var(--nv-text-muted)] hover:bg-[var(--nv-hover)]"
            >
              <RotateCcw className="h-3 w-3" />
              {isVi ? 'Ẩn lại' : 'Reset'}
            </button>
            <button
              type="button"
              onClick={toggleStudyMode}
              className="nv-ghost-btn rounded-xl p-1"
              aria-label={isVi ? 'Thoát ôn tập' : 'Exit study mode'}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })()}

      {!readOnlyPreview && <MultiSelectBar />}

      <PresentationHud />

      <CanvasContextMenu
        target={contextMenu}
        onClose={() => setContextMenu(null)}
        onFitView={() => void fitView({ padding: 0.18, duration: 300 })}
        onOpenAiExpand={onOpenAiExpand}
        onApplyAutoLayout={handleApplyMeasuredLayout}
      />

      {/* Quick canvas hint */}
      {!lassoMode && !presentationMode && !studyMode && selectedNodeIds.length < 2 && (
        <div className="nv-pill-dock pointer-events-none absolute bottom-3 left-1/2 hidden max-w-[calc(100%-340px)] -translate-x-1/2 truncate whitespace-nowrap rounded-full px-3.5 py-1 text-[11px] text-[var(--nv-text-muted)] opacity-85 lg:block">
          {t.canvas2d.hint}
        </div>
      )}

      {/* Freehand Lasso selection overlay */}
      {lassoMode && (
        <svg
          onPointerDown={handleLassoPointerDown}
          onPointerMove={handleLassoPointerMove}
          onPointerUp={handleLassoPointerUp}
          onPointerCancel={handleLassoPointerUp}
          style={{ touchAction: 'none' }}
          className="absolute inset-0 z-30 h-full w-full cursor-crosshair bg-sky-500/10"
        >
          {lassoPathString && (
            <path
              d={lassoPathString}
              fill="rgba(14, 165, 233, 0.16)"
              stroke="#0EA5E9"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}
          <foreignObject x="16" y="16" width="340" height="44" className="pointer-events-none">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-500/40 bg-[var(--nv-chrome)] px-3.5 py-1.5 text-xs font-medium text-[var(--nv-accent)] shadow-lg backdrop-blur-md">
              {t.canvas2d.lassoPrompt}
            </div>
          </foreignObject>
        </svg>
      )}
    </div>
  );
}
