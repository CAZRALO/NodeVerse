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

export function estimateNodeDimensions(
  node: NodeData,
  meta?: { isRoot: boolean; depth: number },
  compact = false,
): { width: number; height: number } {
  const isRoot = meta?.isRoot ?? false;
  const depth = meta?.depth ?? 1;
  const minW = compact ? (isRoot ? 144 : depth <= 1 ? 112 : 96) : isRoot ? 164 : depth <= 1 ? 132 : 116;
  const maxW = compact ? (isRoot ? 252 : depth <= 1 ? 224 : 208) : isRoot ? 280 : depth <= 1 ? 252 : 236;
  const charPx = isRoot ? 9 : 7.8;
  const chromePad = (node.icon ? 28 : 0) + (node.status && node.status !== 'none' ? 24 : 0) + 48;
  const width = Math.round(Math.min(maxW, Math.max(minW, node.title.length * charPx + chromePad)));

  let height = compact ? (isRoot ? 66 : 46) : isRoot ? 82 : 66;
  const charsPerLine = Math.max(14, Math.floor((width - 42) / 7.5));
  if (node.title.length > charsPerLine) height += 20;
  if (!compact && node.description?.trim()) height += 22;
  if (node.linkedBoardId) height += 24;
  if (!compact && node.tags.length > 0) height += 26;

  return {
    width,
    height: Math.max(compact ? 46 : DEFAULT_NODE_HEIGHT, height),
  };
}

export function computeGroupBounds(
  group: GroupData,
  memberNodes: NodeData[],
  nodeSizes?: Map<string, { width: number; height: number }>,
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
    const size = nodeSizes?.get(node.id) ?? estimateNodeDimensions(node);
    const w = Math.max(110, size.width);
    const h = Math.max(44, size.height);
    minX = Math.min(minX, node.position2D.x);
    minY = Math.min(minY, node.position2D.y);
    maxX = Math.max(maxX, node.position2D.x + w);
    maxY = Math.max(maxY, node.position2D.y + h);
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

function runDagreSubgraph(
  subNodes: NodeData[],
  subEdges: EdgeData[],
  direction: 'LR' | 'TB',
  sizeMap: Map<string, { width: number; height: number }>,
  subGroups: GroupData[] = [],
): Map<string, { x: number; y: number }> {
  const nodeIds = new Set(subNodes.map((n) => n.id));
  const groupMemberCounts = new Map<string, number>();
  for (const n of subNodes) {
    if (n.groupId) {
      groupMemberCounts.set(n.groupId, (groupMemberCounts.get(n.groupId) ?? 0) + 1);
    }
  }
  const activeCompoundGroups = subGroups.filter((grp) => (groupMemberCounts.get(grp.id) ?? 0) >= 2);
  const activeCompoundIds = new Set(activeCompoundGroups.map((g) => g.id));

  const buildAndRun = (useCompound: boolean): dagre.graphlib.Graph => {
    const g = new dagre.graphlib.Graph({ compound: useCompound });
    g.setGraph({
      rankdir: direction,
      nodesep: direction === 'LR' ? 60 : 68,
      ranksep: direction === 'LR' ? 120 : 104,
      marginx: 40,
      marginy: 40,
    });
    g.setDefaultEdgeLabel(() => ({}));

    if (useCompound) {
      for (const grp of activeCompoundGroups) {
        g.setNode(`grp:${grp.id}`, { label: grp.name });
      }
    }

    for (const node of subNodes) {
      const dim = sizeMap.get(node.id) ?? { width: DEFAULT_NODE_WIDTH, height: DEFAULT_NODE_HEIGHT };
      g.setNode(node.id, { width: dim.width, height: dim.height });
      if (useCompound && node.groupId && activeCompoundIds.has(node.groupId)) {
        g.setParent(node.id, `grp:${node.groupId}`);
      }
    }

    const hierarchyConnected = new Set<string>();
    for (const edge of subEdges) {
      if (!nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId)) continue;
      if (edge.type === 'hierarchy') {
        g.setEdge(edge.sourceId, edge.targetId);
        hierarchyConnected.add(edge.sourceId);
        hierarchyConnected.add(edge.targetId);
      }
    }

    for (const edge of subEdges) {
      if (!nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId)) continue;
      if (
        edge.type === 'relation' &&
        (!hierarchyConnected.has(edge.sourceId) || !hierarchyConnected.has(edge.targetId))
      ) {
        g.setEdge(edge.sourceId, edge.targetId);
      }
    }

    dagre.layout(g);
    return g;
  };

  let layoutGraph: dagre.graphlib.Graph;
  if (activeCompoundGroups.length > 0) {
    try {
      layoutGraph = buildAndRun(true);
    } catch {
      layoutGraph = buildAndRun(false);
    }
  } else {
    layoutGraph = buildAndRun(false);
  }

  const positions = new Map<string, { x: number; y: number }>();
  for (const node of subNodes) {
    const dim = sizeMap.get(node.id) ?? { width: DEFAULT_NODE_WIDTH, height: DEFAULT_NODE_HEIGHT };
    const layoutNode = layoutGraph.node(node.id);
    positions.set(node.id, {
      x: Math.round((layoutNode?.x ?? node.position2D.x) - dim.width / 2),
      y: Math.round((layoutNode?.y ?? node.position2D.y) - dim.height / 2),
    });
  }
  return positions;
}

export function computeDagreLayout(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
  direction: LayoutDirection = 'LR',
  nodeSizes?: Map<string, { width: number; height: number }>,
): {
  nodePositions: Map<string, { x: number; y: number }>;
  groupBounds: Map<string, Pick<GroupData, 'position2D' | 'dimensions2D'>>;
} {
  const sizeMap = new Map<string, { width: number; height: number }>();
  for (const node of nodes) {
    sizeMap.set(node.id, nodeSizes?.get(node.id) ?? estimateNodeDimensions(node));
  }

  let nodePositions: Map<string, { x: number; y: number }>;

  if (direction === 'BALANCED' && nodes.length >= 3) {
    const nodeById = new Map(nodes.map((n) => [n.id, n]));
    const childrenMap = new Map<string, string[]>();
    const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));

    for (const e of edges) {
      if (e.type !== 'hierarchy' || !nodeById.has(e.sourceId) || !nodeById.has(e.targetId)) {
        continue;
      }
      const arr = childrenMap.get(e.sourceId) ?? [];
      if (!arr.includes(e.targetId)) {
        arr.push(e.targetId);
        childrenMap.set(e.sourceId, arr);
        inDegree.set(e.targetId, (inDegree.get(e.targetId) ?? 0) + 1);
      }
    }

    const countReachable = (startId: string): number => {
      const seen = new Set<string>([startId]);
      const q = [startId];
      while (q.length > 0) {
        const cur = q.shift()!;
        for (const nxt of childrenMap.get(cur) ?? []) {
          if (!seen.has(nxt)) {
            seen.add(nxt);
            q.push(nxt);
          }
        }
      }
      return seen.size;
    };

    const roots = nodes
      .filter((n) => (inDegree.get(n.id) ?? 0) === 0)
      .sort((a, b) => countReachable(b.id) - countReachable(a.id));

    const primaryRoot = roots[0];
    const directChildren = primaryRoot ? (childrenMap.get(primaryRoot.id) ?? []) : [];

    if (!primaryRoot || directChildren.length < 2) {
      nodePositions = runDagreSubgraph(nodes, edges, 'LR', sizeMap, groups);
    } else {
      const rightSeed: string[] = [];
      const leftSeed: string[] = [];
      const groupSideAffinity = new Map<string, 'right' | 'left'>();
      let rightWeight = 0;
      let leftWeight = 0;

      for (const childId of directChildren) {
        const w = countReachable(childId);
        const childGroupId = nodeById.get(childId)?.groupId ?? null;
        const preferredSide = childGroupId ? groupSideAffinity.get(childGroupId) : undefined;
        const goRight =
          preferredSide !== undefined ? preferredSide === 'right' : rightWeight <= leftWeight;

        if (goRight) {
          rightSeed.push(childId);
          rightWeight += w;
          if (childGroupId) groupSideAffinity.set(childGroupId, 'right');
        } else {
          leftSeed.push(childId);
          leftWeight += w;
          if (childGroupId) groupSideAffinity.set(childGroupId, 'left');
        }
      }

      if (rightSeed.length === 0 && leftSeed.length >= 2) {
        rightSeed.push(leftSeed.pop()!);
      } else if (leftSeed.length === 0 && rightSeed.length >= 2) {
        leftSeed.push(rightSeed.pop()!);
      }

      const collectSubtree = (seeds: string[], blocked: Set<string>): Set<string> => {
        const collected = new Set<string>();
        const q = [...seeds];
        while (q.length > 0) {
          const cur = q.shift()!;
          if (blocked.has(cur) || collected.has(cur)) continue;
          collected.add(cur);
          for (const nxt of childrenMap.get(cur) ?? []) {
            if (!blocked.has(nxt) && !collected.has(nxt)) {
              q.push(nxt);
            }
          }
        }
        return collected;
      };

      const rightIds = collectSubtree(rightSeed, new Set([primaryRoot.id]));
      const leftBlocked = new Set([primaryRoot.id, ...rightIds]);
      const leftIds = collectSubtree(leftSeed, leftBlocked);

      const rightNodes = [
        primaryRoot,
        ...nodes.filter((n) => rightIds.has(n.id)),
      ];
      const leftNodes = [
        primaryRoot,
        ...nodes.filter((n) => leftIds.has(n.id)),
      ];

      const rightPos = runDagreSubgraph(rightNodes, edges, 'LR', sizeMap, groups);
      const leftPosRaw = runDagreSubgraph(leftNodes, edges, 'LR', sizeMap, groups);

      const rootRightPos = rightPos.get(primaryRoot.id) ?? { x: 0, y: 0 };
      const rootLeftRawPos = leftPosRaw.get(primaryRoot.id) ?? { x: 0, y: 0 };
      const rootDim = sizeMap.get(primaryRoot.id) ?? {
        width: DEFAULT_NODE_WIDTH,
        height: DEFAULT_NODE_HEIGHT,
      };
      const anchorX = 480;
      const anchorY = 320;

      nodePositions = new Map<string, { x: number; y: number }>();
      nodePositions.set(primaryRoot.id, { x: anchorX, y: anchorY });

      for (const id of rightIds) {
        const p = rightPos.get(id);
        if (!p) continue;
        nodePositions.set(id, {
          x: Math.round(anchorX + (p.x - rootRightPos.x)),
          y: Math.round(anchorY + (p.y - rootRightPos.y)),
        });
      }

      const leftRootCenterX = rootLeftRawPos.x + rootDim.width / 2;
      const anchorCenterX = anchorX + rootDim.width / 2;
      for (const id of leftIds) {
        const p = leftPosRaw.get(id);
        if (!p) continue;
        const dim = sizeMap.get(id) ?? { width: DEFAULT_NODE_WIDTH, height: DEFAULT_NODE_HEIGHT };
        const nodeCenterX = p.x + dim.width / 2;
        const deltaX = nodeCenterX - leftRootCenterX;
        nodePositions.set(id, {
          x: Math.round(anchorCenterX - deltaX - dim.width / 2),
          y: Math.round(anchorY + (p.y - rootLeftRawPos.y)),
        });
      }

      const unplaced = nodes.filter((n) => !nodePositions.has(n.id));
      if (unplaced.length > 0) {
        let maxMainY = anchorY + rootDim.height;
        for (const [id, p] of nodePositions) {
          const h = sizeMap.get(id)?.height ?? DEFAULT_NODE_HEIGHT;
          maxMainY = Math.max(maxMainY, p.y + h);
        }
        const remPos = runDagreSubgraph(unplaced, edges, 'LR', sizeMap);
        let minRemY = Infinity;
        for (const p of remPos.values()) {
          minRemY = Math.min(minRemY, p.y);
        }
        const yShift = maxMainY + 110 - (Number.isFinite(minRemY) ? minRemY : 0);
        for (const [id, p] of remPos) {
          nodePositions.set(id, { x: p.x + 120, y: Math.round(p.y + yShift) });
        }
      }
    }
  } else {
    nodePositions = runDagreSubgraph(
      nodes,
      edges,
      direction === 'TB' ? 'TB' : 'LR',
      sizeMap,
      groups,
    );
  }

  const positionedNodes: NodeData[] = nodes.map((node) => ({
    ...node,
    position2D: nodePositions.get(node.id) ?? node.position2D,
  }));

  const groupBounds = new Map<string, Pick<GroupData, 'position2D' | 'dimensions2D'>>();
  for (const group of groups) {
    const members = positionedNodes.filter((n) => n.groupId === group.id);
    groupBounds.set(group.id, computeGroupBounds(group, members, sizeMap));
  }

  return { nodePositions, groupBounds };
}
