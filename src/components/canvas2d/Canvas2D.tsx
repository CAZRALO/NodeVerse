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
  GraduationCap,
  Grid3X3,
  RotateCcw,
  Shield,
  Spline,
  Tag,
  X,
} from 'lucide-react';
import { useI18n } from '../../i18n/translations';
import { useGraphStore } from '../../store/useGraphStore';
import { useSettingsStore } from '../../store/useSettingsStore';
import { DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from '../../types/graph';
import {
  computeHiddenBySubtreeCollapse,
  computeNodeHierarchyMeta,
  computeSmartHandles,
  pointInPolygon,
} from '../../utils/graphGeometry';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { FOCUS_NODE_2D_EVENT } from '../../utils/nodeNavigation';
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
  const toggleEdgeCurveStyle = useSettingsStore((s) => s.toggleEdgeCurveStyle);
  const cycleCanvasGridStyle = useSettingsStore((s) => s.cycleCanvasGridStyle);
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
  const announce = useGraphStore((s) => s.announce);

  const { screenToFlowPosition, fitView, setCenter } = useReactFlow();
  const { isMobile } = useMediaQuery();

  const containerRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Array<{ x: number; y: number }>>([]);
  const [focusNeighborhood, setFocusNeighborhood] = useState(false);
  const [contextMenu, setContextMenu] = useState<ContextMenuTarget | null>(null);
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

      const { sourceHandle, targetHandle } = computeSmartHandles(srcPos, tgtPos);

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

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, draggedNode: Node, draggedNodes: Node[]) => {
      const allDragged = draggedNodes.length > 0 ? draggedNodes : [draggedNode];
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
    [commitGroupMove, commitNodePositions],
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
      if (!sourceId || !targetId) return;
      addEdge(sourceId, targetId, { type: 'relation', direction: 'forward' });
    },
    [addEdge],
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
    [screenToFlowPosition, addNode, editingNodeId, setEditingNodeId, clearSelection],
  );

  // Mindmap Keyboard Shortcuts (Tab, Enter, Delete/Backspace, F2, Ctrl+G, Escape)
  useEffect(() => {
    if (viewMode !== '2d') return;

    const onKeyDown = (e: KeyboardEvent) => {
      if (document.querySelector('dialog[open]')) return;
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
    clearSelection,
    undo,
    redo,
    copySelectedNodes,
    pasteClipboard,
    duplicateNodes,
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
            selectGroup(node.id.slice('group-'.length), !isMobile);
          } else {
            selectSingleNode(node.id, !isMobile);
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
                  ? 'rgba(15, 23, 42, 0.055)'
                  : '#CDD3DE'
            }
          />
        )}

        <Controls
          showInteractive={false}
          position={isMobile ? 'top-right' : 'bottom-left'}
          className={isMobile ? '!top-3 !right-3' : '!bottom-4 !left-4'}
        />

        {!isMobile && (
          <MiniMap
            position="bottom-right"
            pannable
            zoomable
            nodeColor={(n) => {
              if (n.id.startsWith('group-')) return 'rgba(14, 165, 233, 0.25)';
              const found = nodeById.get(n.id);
              return found?.color ?? '#0EA5E9';
            }}
            maskColor={resolvedTheme === 'dark' ? 'rgba(9, 13, 22, 0.72)' : 'rgba(241, 245, 249, 0.74)'}
            className="!bottom-4 !right-4"
          />
        )}
      </ReactFlow>

      {/* 2D GitMind-inspired Floating Pill Dock + Tag Filter Chips */}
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

          {allBoardTags.length > 0 && (
            <div className="nv-pill-dock pointer-events-auto flex flex-wrap items-center gap-1 rounded-full px-2.5 py-1">
              <Tag className="h-3 w-3 shrink-0 text-[var(--nv-text-muted)]" aria-hidden="true" />
              {allBoardTags.map(([tag, count]) => {
                const active = activeTagFilter?.toLowerCase() === tag.toLowerCase();
                return (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setActiveTagFilter(active ? null : tag)}
                    className={`rounded-full px-2 py-0.5 font-mono text-[10px] transition ${
                      active
                        ? 'bg-[var(--nv-accent)] font-semibold text-white shadow-sm'
                        : 'bg-[var(--nv-muted)]/90 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]'
                    }`}
                  >
                    #{tag} <span className="opacity-65">{count}</span>
                  </button>
                );
              })}
              {activeTagFilter && (
                <button
                  type="button"
                  onClick={() => setActiveTagFilter(null)}
                  aria-label="Clear tag filter"
                  className="rounded-md p-0.5 text-[var(--nv-text-muted)] hover:text-[var(--nv-text)]"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          )}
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
      {studyMode && (
        <div className="nv-glass-panel nv-slide-up pointer-events-auto absolute bottom-14 left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-2xl border-amber-500/40 px-3.5 py-2 text-xs">
          <GraduationCap className="h-4 w-4 text-amber-500" aria-hidden="true" />
          <span className="font-semibold text-[var(--nv-text)]">
            {isVi ? 'Ôn tập:' : 'Study:'} {revealedStudyNodeIds.length}/{nodes.length}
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
      )}

      {!readOnlyPreview && <MultiSelectBar />}

      <PresentationHud />

      <CanvasContextMenu
        target={contextMenu}
        onClose={() => setContextMenu(null)}
        onFitView={() => void fitView({ padding: 0.18, duration: 300 })}
        onOpenAiExpand={onOpenAiExpand}
      />

      {/* Quick canvas hint */}
      {!lassoMode && !presentationMode && !studyMode && (
        <div className="nv-pill-dock pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full px-3.5 py-1 text-[11px] text-[var(--nv-text-muted)] opacity-75 lg:block">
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
