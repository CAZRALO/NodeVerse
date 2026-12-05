import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Background,
  BackgroundVariant,
  ConnectionMode,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeChange,
  type OnSelectionChangeParams,
} from '@xyflow/react';
import { useGraphStore } from '../../store/useGraphStore';
import { DEFAULT_NODE_HEIGHT, DEFAULT_NODE_WIDTH } from '../../types/graph';
import { useMediaQuery } from '../../utils/useMediaQuery';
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

function pointInPolygon(point: { x: number; y: number }, polygon: Array<{ x: number; y: number }>): boolean {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].x;
    const yi = polygon[i].y;
    const xj = polygon[j].x;
    const yj = polygon[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

export function Canvas2D(): React.ReactElement {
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
  const fitViewTrigger = useGraphStore((s) => s.fitViewTrigger);

  const addNode = useGraphStore((s) => s.addNode);
  const addChildNode = useGraphStore((s) => s.addChildNode);
  const addSiblingNode = useGraphStore((s) => s.addSiblingNode);
  const moveNodes = useGraphStore((s) => s.moveNodes);
  const commitNodePositions = useGraphStore((s) => s.commitNodePositions);
  const deleteNodes = useGraphStore((s) => s.deleteNodes);
  const addEdge = useGraphStore((s) => s.addEdge);
  const deleteEdge = useGraphStore((s) => s.deleteEdge);
  const moveGroup = useGraphStore((s) => s.moveGroup);
  const commitGroupMove = useGraphStore((s) => s.commitGroupMove);
  const createGroupFromSelection = useGraphStore((s) => s.createGroupFromSelection);
  const setSelectedNodes = useGraphStore((s) => s.setSelectedNodes);
  const selectSingleNode = useGraphStore((s) => s.selectSingleNode);
  const selectEdge = useGraphStore((s) => s.selectEdge);
  const selectGroup = useGraphStore((s) => s.selectGroup);
  const clearSelection = useGraphStore((s) => s.clearSelection);
  const setEditingNodeId = useGraphStore((s) => s.setEditingNodeId);
  const setLassoMode = useGraphStore((s) => s.setLassoMode);
  const announce = useGraphStore((s) => s.announce);

  const { screenToFlowPosition, fitView } = useReactFlow();
  const { isMobile } = useMediaQuery();

  const containerRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<{ time: number; x: number; y: number } | null>(null);
  const [lassoPoints, setLassoPoints] = useState<Array<{ x: number; y: number }>>([]);
  const isDrawingLassoRef = useRef(false);

  // Trigger fitView when requested (initial load, auto-layout, toolbar button)
  useEffect(() => {
    if (fitViewTrigger === 0 || viewMode !== '2d') return;
    const timer = requestAnimationFrame(() => {
      void fitView({ padding: 0.18, duration: 350 });
    });
    return () => cancelAnimationFrame(timer);
  }, [fitViewTrigger, fitView, viewMode]);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const collapsedGroupIds = useMemo(
    () => new Set(groups.filter((g) => g.collapsed).map((g) => g.id)),
    [groups],
  );

  const nodeById = useMemo(() => new Map(nodes.map((n) => [n.id, n])), [nodes]);

  const flowNodes = useMemo<Array<GroupFlowNode | MindFlowNode>>(() => {
    const groupFlowNodes: GroupFlowNode[] = groups.map((grp) => {
      const memberCount = nodes.filter((n) => n.groupId === grp.id).length;
      return {
        id: `group-${grp.id}`,
        type: 'groupNode',
        position: grp.position2D ?? { x: 100, y: 100 },
        selected: selectedGroupId === grp.id,
        zIndex: grp.collapsed ? 5 : 0,
        data: {
          group: grp,
          memberCount,
        },
      };
    });

    const visibleMindNodes: MindFlowNode[] = nodes
      .filter((n) => !(n.groupId && collapsedGroupIds.has(n.groupId)))
      .map((node) => {
        const matches =
          normalizedQuery.length > 0 &&
          (node.title.toLowerCase().includes(normalizedQuery) ||
            (node.description ?? '').toLowerCase().includes(normalizedQuery) ||
            node.tags.some((t) => t.toLowerCase().includes(normalizedQuery)));

        return {
          id: node.id,
          type: 'mindNode',
          position: node.position2D,
          selected: selectedNodeIds.includes(node.id),
          zIndex: 10,
          data: {
            node,
            isSearchMatch: matches,
            isDimmed: normalizedQuery.length > 0 && !matches,
          },
        };
      });

    return [...groupFlowNodes, ...visibleMindNodes];
  }, [groups, nodes, collapsedGroupIds, selectedGroupId, selectedNodeIds, normalizedQuery]);

  const flowEdges = useMemo<RelationFlowEdge[]>(() => {
    const result: RelationFlowEdge[] = [];
    for (const edge of edges) {
      const srcNode = nodeById.get(edge.sourceId);
      const tgtNode = nodeById.get(edge.targetId);
      if (!srcNode || !tgtNode) continue;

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

      const isSelected = selectedEdgeId === edge.id;
      const arrowColor = isSelected
        ? '#22C55E'
        : edge.color || (edge.type === 'hierarchy' ? '#38BDF8' : '#A855F7');

      const markerEnd =
        edge.direction === 'forward' || edge.direction === 'both'
          ? { type: MarkerType.ArrowClosed, color: arrowColor, width: 18, height: 18 }
          : undefined;
      const markerStart =
        edge.direction === 'both'
          ? { type: MarkerType.ArrowClosed, color: arrowColor, width: 18, height: 18 }
          : undefined;

      result.push({
        id: edge.id,
        type: 'relationEdge',
        source: mappedSource,
        target: mappedTarget,
        sourceHandle: 'right',
        targetHandle: 'left',
        selected: isSelected,
        markerEnd,
        markerStart,
        data: { edge },
      });
    }
    return result;
  }, [edges, nodeById, collapsedGroupIds, selectedEdgeId]);

  const handleNodesChange = useCallback(
    (changes: NodeChange<Node>[]) => {
      const nodeMoves: Array<{ id: string; position2D: { x: number; y: number } }> = [];

      for (const change of changes) {
        if (change.type === 'position' && change.position) {
          if (change.id.startsWith('group-')) {
            const groupId = change.id.slice('group-'.length);
            const grp = groups.find((g) => g.id === groupId);
            if (grp) {
              const prevX = grp.position2D?.x ?? 0;
              const prevY = grp.position2D?.y ?? 0;
              const dx = change.position.x - prevX;
              const dy = change.position.y - prevY;
              if (dx !== 0 || dy !== 0) {
                moveGroup(groupId, dx, dy, false);
              }
            }
          } else {
            nodeMoves.push({ id: change.id, position2D: change.position });
          }
        }
      }

      if (nodeMoves.length > 0) {
        moveNodes(nodeMoves, false);
      }
    },
    [groups, moveGroup, moveNodes],
  );

  const handleNodeDragStop = useCallback(
    (_event: React.MouseEvent, draggedNode: Node) => {
      if (draggedNode.id.startsWith('group-')) {
        commitGroupMove(draggedNode.id.slice('group-'.length));
      } else {
        commitNodePositions([draggedNode.id]);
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
      // Handle mouse double-click OR touch double-tap on empty canvas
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
  ]);

  // Lasso pointer handlers
  const handleLassoPointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const rect = e.currentTarget.getBoundingClientRect();
    isDrawingLassoRef.current = true;
    setLassoPoints([{ x: e.clientX - rect.left, y: e.clientY - rect.top }]);
  };

  const handleLassoPointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawingLassoRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    setLassoPoints((prev) => {
      const last = prev[prev.length - 1];
      if (last && Math.hypot(x - last.x, y - last.y) < 4) return prev;
      return [...prev, { x, y }];
    });
  };

  const handleLassoPointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!isDrawingLassoRef.current) return;
    isDrawingLassoRef.current = false;
    const rect = e.currentTarget.getBoundingClientRect();

    if (lassoPoints.length >= 3) {
      const flowPoly = lassoPoints.map((pt) =>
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
          ? `Đã khoanh chọn ${hitIds.length} node`
          : 'Không có node nào trong vùng khoanh',
      );
    }

    setLassoPoints([]);
    setLassoMode(false);
  };

  const lassoPathString =
    lassoPoints.length > 1
      ? `M ${lassoPoints.map((p) => `${p.x},${p.y}`).join(' L ')} Z`
      : '';

  return (
    <div ref={containerRef} className="relative h-full w-full overflow-hidden bg-[#0B1120]">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        edgeTypes={edgeTypes}
        onNodesChange={handleNodesChange}
        onNodeDragStop={handleNodeDragStop}
        onSelectionChange={handleSelectionChange}
        onConnect={handleConnect}
        onPaneClick={handlePaneClick}
        onNodeClick={(_e, node) => {
          if (node.id.startsWith('group-')) {
            selectGroup(node.id.slice('group-'.length), !isMobile);
          } else {
            selectSingleNode(node.id, !isMobile);
          }
        }}
        onEdgeClick={(_e, edge) => {
          selectEdge(edge.id, true);
        }}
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
        <Background
          variant={BackgroundVariant.Dots}
          gap={24}
          size={1.2}
          color="#1E293B"
        />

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
              if (n.id.startsWith('group-')) return 'rgba(56, 189, 248, 0.25)';
              const found = nodeById.get(n.id);
              return found?.color ?? '#38BDF8';
            }}
            maskColor="rgba(11, 17, 32, 0.72)"
            className="!bottom-4 !right-4"
          />
        )}
      </ReactFlow>

      <MultiSelectBar />

      {/* Quick canvas hint */}
      {!lassoMode && (
        <div className="pointer-events-none absolute bottom-3 left-1/2 hidden -translate-x-1/2 rounded-full border border-slate-800/80 bg-[#0F172A]/80 px-3 py-1 text-[11px] text-slate-400 backdrop-blur-sm lg:block">
          Double-click vùng trống để tạo node · <span className="font-mono text-slate-300">Tab</span> nhánh con · <span className="font-mono text-slate-300">Enter</span> ngang cấp · Giữ <span className="font-mono text-slate-300">Shift</span> kéo để chọn nhiều
        </div>
      )}

      {/* Freehand Lasso selection overlay */}
      {lassoMode && (
        <svg
          onPointerDown={handleLassoPointerDown}
          onPointerMove={handleLassoPointerMove}
          onPointerUp={handleLassoPointerUp}
          style={{ touchAction: 'none' }}
          className="absolute inset-0 z-30 h-full w-full cursor-crosshair bg-sky-950/15"
        >
          {lassoPathString && (
            <path
              d={lassoPathString}
              fill="rgba(56, 189, 248, 0.18)"
              stroke="#38BDF8"
              strokeWidth={2}
              strokeDasharray="6 4"
            />
          )}
          <foreignObject x="16" y="16" width="320" height="44" className="pointer-events-none">
            <div className="inline-flex items-center gap-2 rounded-full border border-sky-400/50 bg-[#0F172A]/95 px-3.5 py-1.5 text-xs font-medium text-sky-200 shadow-lg">
              Khoanh vùng các node cần gom nhóm (Esc để hủy)
            </div>
          </foreignObject>
        </svg>
      )}
    </div>
  );
}
