import dagre from '@dagrejs/dagre';
import {
  DEFAULT_NODE_HEIGHT,
  DEFAULT_NODE_WIDTH,
  type EdgeData,
  type GroupData,
  type LayoutDirection,
  type NodeData,
} from '../types/graph';

const GROUP_PAD_X = 36;
const GROUP_PAD_TOP = 56;
const GROUP_PAD_BOTTOM = 28;

export function computeGroupBounds(
  group: GroupData,
  memberNodes: NodeData[],
): Pick<GroupData, 'position2D' | 'dimensions2D'> {
  if (memberNodes.length === 0) {
    return {
      position2D: group.position2D ?? { x: 100, y: 100 },
      dimensions2D: group.dimensions2D ?? { width: 280, height: 180 },
    };
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const node of memberNodes) {
    minX = Math.min(minX, node.position2D.x);
    minY = Math.min(minY, node.position2D.y);
    maxX = Math.max(maxX, node.position2D.x + DEFAULT_NODE_WIDTH);
    maxY = Math.max(maxY, node.position2D.y + DEFAULT_NODE_HEIGHT);
  }

  return {
    position2D: {
      x: Math.round(minX - GROUP_PAD_X),
      y: Math.round(minY - GROUP_PAD_TOP),
    },
    dimensions2D: {
      width: Math.round(Math.max(260, maxX - minX + GROUP_PAD_X * 2)),
      height: Math.round(Math.max(160, maxY - minY + GROUP_PAD_TOP + GROUP_PAD_BOTTOM)),
    },
  };
}

export function computeDagreLayout(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
  direction: LayoutDirection = 'LR',
): {
  nodePositions: Map<string, { x: number; y: number }>;
  groupBounds: Map<string, Pick<GroupData, 'position2D' | 'dimensions2D'>>;
} {
  const g = new dagre.graphlib.Graph();
  g.setGraph({
    rankdir: direction,
    nodesep: direction === 'LR' ? 56 : 64,
    ranksep: direction === 'LR' ? 118 : 96,
    marginx: 40,
    marginy: 40,
  });
  g.setDefaultEdgeLabel(() => ({}));

  const nodeIds = new Set(nodes.map((n) => n.id));
  for (const node of nodes) {
    g.setNode(node.id, {
      width: DEFAULT_NODE_WIDTH,
      height: DEFAULT_NODE_HEIGHT,
    });
  }

  // Prefer hierarchy edges for clean tree flow
  const hierarchyConnected = new Set<string>();
  for (const edge of edges) {
    if (!nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId)) continue;
    if (edge.type === 'hierarchy') {
      g.setEdge(edge.sourceId, edge.targetId);
      hierarchyConnected.add(edge.sourceId);
      hierarchyConnected.add(edge.targetId);
    }
  }

  // Include relation edges for nodes that aren't part of any hierarchy edge
  for (const edge of edges) {
    if (!nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId)) continue;
    if (
      edge.type === 'relation' &&
      (!hierarchyConnected.has(edge.sourceId) || !hierarchyConnected.has(edge.targetId))
    ) {
      g.setEdge(edge.sourceId, edge.targetId);
    }
  }

  dagre.layout(g);

  const nodePositions = new Map<string, { x: number; y: number }>();
  const positionedNodes: NodeData[] = [];

  for (const node of nodes) {
    const layoutNode = g.node(node.id);
    const pos = {
      x: Math.round((layoutNode?.x ?? node.position2D.x) - DEFAULT_NODE_WIDTH / 2),
      y: Math.round((layoutNode?.y ?? node.position2D.y) - DEFAULT_NODE_HEIGHT / 2),
    };
    nodePositions.set(node.id, pos);
    positionedNodes.push({ ...node, position2D: pos });
  }

  const groupBounds = new Map<string, Pick<GroupData, 'position2D' | 'dimensions2D'>>();
  for (const group of groups) {
    const members = positionedNodes.filter((n) => n.groupId === group.id);
    groupBounds.set(group.id, computeGroupBounds(group, members));
  }

  return { nodePositions, groupBounds };
}
