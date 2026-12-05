import type { BoardData, EdgeData, LayoutDirection, NodeData } from '../types/graph';

export type HandleSide = 'top' | 'right' | 'bottom' | 'left';

export interface NodeHierarchyMeta {
  isRoot: boolean;
  depth: number;
  childCount: number;
  connectionCount: number;
}

export interface Group3DSphere {
  groupId: string;
  color: string;
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  count: number;
}

/**
 * Ray-casting point-in-polygon check used by Lasso selection.
 */
export function pointInPolygon(
  point: { x: number; y: number },
  polygon: Array<{ x: number; y: number }>,
): boolean {
  if (polygon.length < 3) return false;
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

/**
 * Picks optimal source and target handles based on relative 2D positions so
 * both LR/BALANCED and TB layouts as well as backward/vertical cross-links connect cleanly.
 */
export function computeSmartHandles(
  sourcePos: { x: number; y: number },
  targetPos: { x: number; y: number },
  options?: { edgeType?: EdgeData['type']; layoutDirection?: LayoutDirection },
): { sourceHandle: HandleSide; targetHandle: HandleSide } {
  const dx = targetPos.x - sourcePos.x;
  const dy = targetPos.y - sourcePos.y;

  if (options?.edgeType === 'hierarchy') {
    if (options.layoutDirection === 'TB' && Math.abs(dy) >= 40) {
      return dy >= 0
        ? { sourceHandle: 'bottom', targetHandle: 'top' }
        : { sourceHandle: 'top', targetHandle: 'bottom' };
    }
    if (
      (options.layoutDirection === 'LR' || options.layoutDirection === 'BALANCED') &&
      Math.abs(dx) >= 60
    ) {
      return dx >= 0
        ? { sourceHandle: 'right', targetHandle: 'left' }
        : { sourceHandle: 'left', targetHandle: 'right' };
    }
  }

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: 'right', targetHandle: 'left' }
      : { sourceHandle: 'left', targetHandle: 'right' };
  }

  return dy >= 0
    ? { sourceHandle: 'bottom', targetHandle: 'top' }
    : { sourceHandle: 'top', targetHandle: 'bottom' };
}

export type TreeArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

/**
 * Resolves the next node to select when navigating a 2D mindmap with keyboard arrow keys.
 * Prefers semantic tree relationships (parent / children / siblings) and falls back
 * to nearest spatial neighbor inside the requested directional cone.
 */
export function findNextTreeNavigationNode(
  currentId: string,
  key: TreeArrowKey,
  nodes: Array<Pick<NodeData, 'id' | 'position2D'>>,
  edges: Array<Pick<EdgeData, 'sourceId' | 'targetId' | 'type'>>,
): string | null {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const current = nodeMap.get(currentId);
  if (!current || nodes.length < 2) return null;

  const dirVec: Record<TreeArrowKey, { x: number; y: number }> = {
    ArrowRight: { x: 1, y: 0 },
    ArrowLeft: { x: -1, y: 0 },
    ArrowDown: { x: 0, y: 1 },
    ArrowUp: { x: 0, y: -1 },
  };
  const req = dirVec[key];
  const isHorizKey = key === 'ArrowLeft' || key === 'ArrowRight';

  const parentEdge = edges.find((e) => e.targetId === currentId && e.type === 'hierarchy');
  const parent = parentEdge ? nodeMap.get(parentEdge.sourceId) : undefined;

  const children = edges
    .filter((e) => e.sourceId === currentId && e.type === 'hierarchy')
    .map((e) => nodeMap.get(e.targetId))
    .filter((n): n is Pick<NodeData, 'id' | 'position2D'> => Boolean(n));

  // 1. Move toward parent if pressing toward parent's dominant axis
  if (parent) {
    const pdx = parent.position2D.x - current.position2D.x;
    const pdy = parent.position2D.y - current.position2D.y;
    const parentIsHoriz = Math.abs(pdx) >= Math.abs(pdy);
    if (parentIsHoriz === isHorizKey && pdx * req.x + pdy * req.y > 12) {
      return parent.id;
    }
  }

  // 2. Move into children along the pressed direction
  if (children.length > 0) {
    const matchingChildren = children.filter((c) => {
      const cdx = c.position2D.x - current.position2D.x;
      const cdy = c.position2D.y - current.position2D.y;
      const childIsHoriz = Math.abs(cdx) >= Math.abs(cdy);
      return childIsHoriz === isHorizKey && cdx * req.x + cdy * req.y > 12;
    });
    if (matchingChildren.length > 0) {
      matchingChildren.sort((a, b) => {
        const da = isHorizKey
          ? Math.abs(a.position2D.y - current.position2D.y)
          : Math.abs(a.position2D.x - current.position2D.x);
        const db = isHorizKey
          ? Math.abs(b.position2D.y - current.position2D.y)
          : Math.abs(b.position2D.x - current.position2D.x);
        return da - db;
      });
      return matchingChildren[0].id;
    }
  }

  // 3. Move between siblings along the perpendicular axis
  if (parent) {
    const pdx = current.position2D.x - parent.position2D.x;
    const pdy = current.position2D.y - parent.position2D.y;
    const treeIsHoriz = Math.abs(pdx) >= Math.abs(pdy);

    if (treeIsHoriz !== isHorizKey) {
      const siblings = edges
        .filter((e) => e.sourceId === parent.id && e.type === 'hierarchy')
        .map((e) => nodeMap.get(e.targetId))
        .filter((n): n is Pick<NodeData, 'id' | 'position2D'> => Boolean(n))
        .filter((n) => {
          // For balanced roots, keep sibling stepping on the same side of parent
          if (!treeIsHoriz) return true;
          const nSide = n.position2D.x >= parent.position2D.x;
          const curSide = current.position2D.x >= parent.position2D.x;
          return nSide === curSide;
        })
        .sort((a, b) =>
          treeIsHoriz
            ? a.position2D.y - b.position2D.y || a.position2D.x - b.position2D.x
            : a.position2D.x - b.position2D.x || a.position2D.y - b.position2D.y,
        );

      const idx = siblings.findIndex((s) => s.id === currentId);
      if (idx !== -1) {
        const step = (isHorizKey ? req.x : req.y) > 0 ? 1 : -1;
        const next = siblings[idx + step];
        if (next) return next.id;
      }
    }
  }

  // 4. Spatial directional cone fallback (handles root, disconnected nodes, cross-branch jumps)
  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const candidate of nodes) {
    if (candidate.id === currentId) continue;
    const dx = candidate.position2D.x - current.position2D.x;
    const dy = candidate.position2D.y - current.position2D.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 1) continue;
    const dot = (dx * req.x + dy * req.y) / dist;
    if (dot < 0.35) continue;
    const perp = isHorizKey ? Math.abs(dy) : Math.abs(dx);
    const score = dist + perp * 0.75 + (1 - dot) * 140;
    if (score < bestScore) {
      bestScore = score;
      bestId = candidate.id;
    }
  }

  return bestId;
}

/**
 * Computes O(N + E) mindmap hierarchy metadata for each node:
 * root detection, BFS depth along hierarchy edges, outgoing hierarchy children, and total incident edges.
 */
export function computeNodeHierarchyMeta(
  nodes: Array<Pick<NodeData, 'id'>>,
  edges: Array<Pick<EdgeData, 'sourceId' | 'targetId' | 'type'>>,
): Map<string, NodeHierarchyMeta> {
  const result = new Map<string, NodeHierarchyMeta>();
  const nodeIds = new Set<string>();
  const inDegree = new Map<string, number>();
  const childCount = new Map<string, number>();
  const connectionCount = new Map<string, number>();
  const hierarchyChildren = new Map<string, string[]>();

  for (const node of nodes) {
    nodeIds.add(node.id);
    inDegree.set(node.id, 0);
    childCount.set(node.id, 0);
    connectionCount.set(node.id, 0);
    hierarchyChildren.set(node.id, []);
  }

  for (const edge of edges) {
    if (!nodeIds.has(edge.sourceId) || !nodeIds.has(edge.targetId)) continue;
    connectionCount.set(edge.sourceId, (connectionCount.get(edge.sourceId) ?? 0) + 1);
    if (edge.targetId !== edge.sourceId) {
      connectionCount.set(edge.targetId, (connectionCount.get(edge.targetId) ?? 0) + 1);
    }

    if (edge.type === 'hierarchy') {
      childCount.set(edge.sourceId, (childCount.get(edge.sourceId) ?? 0) + 1);
      inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);
      hierarchyChildren.get(edge.sourceId)?.push(edge.targetId);
    }
  }

  const depthMap = new Map<string, number>();
  const rootSet = new Set<string>();
  const queue: string[] = [];
  const visited = new Set<string>();

  for (const node of nodes) {
    const incoming = inDegree.get(node.id) ?? 0;
    const outgoing = childCount.get(node.id) ?? 0;
    if (incoming === 0) {
      if (outgoing > 0 || nodes.length === 1) {
        rootSet.add(node.id);
        depthMap.set(node.id, 0);
        queue.push(node.id);
        visited.add(node.id);
      } else {
        depthMap.set(node.id, 1);
        visited.add(node.id);
      }
    }
  }

  let head = 0;
  while (head < queue.length) {
    const currentId = queue[head++];
    const currentDepth = depthMap.get(currentId) ?? 0;
    const children = hierarchyChildren.get(currentId) ?? [];
    for (const childId of children) {
      if (visited.has(childId)) continue;
      visited.add(childId);
      depthMap.set(childId, currentDepth + 1);
      queue.push(childId);
    }
  }

  for (const node of nodes) {
    result.set(node.id, {
      isRoot: rootSet.has(node.id),
      depth: depthMap.get(node.id) ?? 1,
      childCount: childCount.get(node.id) ?? 0,
      connectionCount: connectionCount.get(node.id) ?? 0,
    });
  }

  return result;
}

/**
 * Strips basic Markdown syntax into a clean single-line excerpt for node previews and 3D hover cards.
 */
export function stripMarkdownExcerpt(markdown: string | undefined, maxChars = 72): string {
  if (!markdown) return '';
  const plain = markdown
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/^\s*>\s?/gm, '')
    .replace(/^\s*(?:[-*+]|\d+\.)\s+/gm, '')
    .replace(/[`*_~]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!plain) return '';
  if (plain.length <= maxChars) return plain;
  return `${plain.slice(0, Math.max(1, maxChars - 1)).trimEnd()}…`;
}

/**
 * Computes centroid and enclosing radius for each 3D group cluster that has positioned nodes.
 */
export function compute3DGroupSpheres(
  nodes: Array<{ id: string; groupId: string | null; x?: number; y?: number; z?: number }>,
  groups: Array<{ id: string; color: string; name: string }>,
): Group3DSphere[] {
  const buckets = new Map<string, Array<{ x: number; y: number; z: number }>>();

  for (const node of nodes) {
    if (!node.groupId) continue;
    if (!Number.isFinite(node.x) || !Number.isFinite(node.y) || !Number.isFinite(node.z)) {
      continue;
    }
    const list = buckets.get(node.groupId) ?? [];
    list.push({ x: node.x as number, y: node.y as number, z: node.z as number });
    buckets.set(node.groupId, list);
  }

  const spheres: Group3DSphere[] = [];
  for (const grp of groups) {
    const pts = buckets.get(grp.id);
    if (!pts || pts.length === 0) continue;

    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    for (const pt of pts) {
      sumX += pt.x;
      sumY += pt.y;
      sumZ += pt.z;
    }

    const cx = sumX / pts.length;
    const cy = sumY / pts.length;
    const cz = sumZ / pts.length;

    let maxDist = 0;
    for (const pt of pts) {
      const dist = Math.hypot(pt.x - cx, pt.y - cy, pt.z - cz);
      if (dist > maxDist) maxDist = dist;
    }

    spheres.push({
      groupId: grp.id,
      color: grp.color,
      name: grp.name,
      x: cx,
      y: cy,
      z: cz,
      radius: Math.max(24, maxDist + 18),
      count: pts.length,
    });
  }

  return spheres;
}

/**
 * Traverses hierarchy edges from collapsed parent nodes (node.collapsed === true)
 * and returns hidden descendant IDs along with direct hidden descendant counts per collapsed node.
 */
export function computeHiddenBySubtreeCollapse(
  nodes: Array<Pick<NodeData, 'id' | 'collapsed'>>,
  edges: Array<Pick<EdgeData, 'sourceId' | 'targetId' | 'type'>>,
): { hiddenNodeIds: Set<string>; hiddenCounts: Map<string, number> } {
  const childrenMap = new Map<string, string[]>();
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  for (const edge of edges) {
    if (edge.type !== 'hierarchy') continue;
    if (!nodeMap.has(edge.sourceId) || !nodeMap.has(edge.targetId)) continue;
    const arr = childrenMap.get(edge.sourceId) ?? [];
    arr.push(edge.targetId);
    childrenMap.set(edge.sourceId, arr);
  }

  const hiddenNodeIds = new Set<string>();
  const hiddenCounts = new Map<string, number>();

  for (const node of nodes) {
    if (!node.collapsed) continue;
    const queue = [...(childrenMap.get(node.id) ?? [])];
    const visitedLocal = new Set<string>([node.id]);
    let count = 0;

    while (queue.length > 0) {
      const curr = queue.shift()!;
      if (visitedLocal.has(curr)) continue;
      visitedLocal.add(curr);
      hiddenNodeIds.add(curr);
      count += 1;
      for (const nxt of childrenMap.get(curr) ?? []) {
        if (!visitedLocal.has(nxt)) queue.push(nxt);
      }
    }

    if (count > 0) {
      hiddenCounts.set(node.id, count);
    }
  }

  return { hiddenNodeIds, hiddenCounts };
}

/**
 * Computes a clean presentation traversal order (DFS along hierarchy from root or startNodeId,
 * appending any remaining disconnected nodes in 2D top-to-bottom order).
 */
export function computePresentationOrder(
  nodes: NodeData[],
  edges: EdgeData[],
  startNodeId?: string,
): string[] {
  if (nodes.length === 0) return [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));

  for (const edge of edges) {
    if (!nodeMap.has(edge.sourceId) || !nodeMap.has(edge.targetId)) continue;
    if (edge.type === 'hierarchy') {
      const list = childrenMap.get(edge.sourceId) ?? [];
      list.push(edge.targetId);
      childrenMap.set(edge.sourceId, list);
      inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);
    }
  }

  // Sort children top-to-bottom by Y then X for natural reading flow
  for (const [pid, children] of childrenMap) {
    children.sort((a, b) => {
      const na = nodeMap.get(a)!;
      const nb = nodeMap.get(b)!;
      return na.position2D.y - nb.position2D.y || na.position2D.x - nb.position2D.x;
    });
    childrenMap.set(pid, children);
  }

  const order: string[] = [];
  const visited = new Set<string>();

  const dfs = (id: string) => {
    if (visited.has(id) || !nodeMap.has(id)) return;
    visited.add(id);
    order.push(id);
    for (const childId of childrenMap.get(id) ?? []) {
      dfs(childId);
    }
  };

  if (startNodeId && nodeMap.has(startNodeId)) {
    dfs(startNodeId);
  } else {
    const roots = nodes
      .filter((n) => (inDegree.get(n.id) ?? 0) === 0)
      .sort((a, b) => a.position2D.y - b.position2D.y || a.position2D.x - b.position2D.x);
    for (const r of roots) {
      dfs(r.id);
    }
  }

  // Append any remaining nodes (cycles or disconnected)
  const remaining = [...nodes]
    .filter((n) => !visited.has(n.id))
    .sort((a, b) => a.position2D.y - b.position2D.y || a.position2D.x - b.position2D.x);
  for (const n of remaining) {
    dfs(n.id);
  }

  return order;
}

export interface CrossBoardBridge {
  sourceNodeId: string;
  targetNodeId: string;
  reason: string;
}

/**
 * Discovers semantic bridges between nodes in DIFFERENT boards via shared #tags or [[Wikilinks]],
 * capped cleanly per tag/pair so Universe 3D remains uncluttered.
 */
export function computeCrossBoardBridges(
  allBoards: BoardData[],
  allNodes: NodeData[],
  maxBridges = 48,
): CrossBoardBridge[] {
  if (allBoards.length < 2 || allNodes.length < 2) return [];
  const activeBoardIds = new Set(allBoards.map((b) => b.id));
  const nodes = allNodes.filter((n) => !n.boardId || activeBoardIds.has(n.boardId));

  const bridges: CrossBoardBridge[] = [];
  const pairKeys = new Set<string>();

  const pushBridge = (a: NodeData, b: NodeData, reason: string) => {
    if (bridges.length >= maxBridges) return;
    if (a.id === b.id) return;
    const ba = a.boardId ?? 'board-default';
    const bb = b.boardId ?? 'board-default';
    if (ba === bb) return;
    const key = a.id < b.id ? `${a.id}::${b.id}` : `${b.id}::${a.id}`;
    if (pairKeys.has(key)) return;
    pairKeys.add(key);
    bridges.push({ sourceNodeId: a.id, targetNodeId: b.id, reason });
  };

  // 1. Explicit linkedBoardId portal links across boards
  const firstNodeByBoard = new Map<string, NodeData>();
  for (const n of nodes) {
    const bid = n.boardId ?? 'board-default';
    if (!firstNodeByBoard.has(bid)) {
      firstNodeByBoard.set(bid, n);
    }
  }
  for (const src of nodes) {
    if (!src.linkedBoardId) continue;
    const targetNode = firstNodeByBoard.get(src.linkedBoardId);
    if (targetNode) {
      pushBridge(src, targetNode, '→ Mindmap');
    }
  }

  // 2. [[Wikilink]] matches across boards
  const titleIndex = new Map<string, NodeData[]>();
  for (const n of nodes) {
    const norm = n.title.trim().toLowerCase();
    if (!norm) continue;
    const list = titleIndex.get(norm) ?? [];
    list.push(n);
    titleIndex.set(norm, list);
  }

  const wikiRe = /\[\[([^\]]+)\]\]/g;
  for (const src of nodes) {
    const desc = src.description ?? '';
    if (!desc.includes('[[')) continue;
    wikiRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = wikiRe.exec(desc)) !== null) {
      const targetTitle = m[1].trim().toLowerCase();
      const targets = titleIndex.get(targetTitle) ?? [];
      for (const tgt of targets) {
        pushBridge(src, tgt, `[[${m[1].trim()}]]`);
      }
    }
  }

  // 2. Shared #tag bridges across boards
  const tagMap = new Map<string, NodeData[]>();
  for (const n of nodes) {
    for (const rawTag of n.tags) {
      const tag = rawTag.trim().toLowerCase();
      if (!tag) continue;
      const list = tagMap.get(tag) ?? [];
      list.push(n);
      tagMap.set(tag, list);
    }
  }

  for (const [tag, list] of tagMap) {
    if (list.length < 2) continue;
    const anchor = list[0];
    for (let i = 1; i < list.length; i++) {
      pushBridge(anchor, list[i], `#${tag}`);
      if (bridges.length >= maxBridges) break;
    }
    if (bridges.length >= maxBridges) break;
  }

  return bridges;
}

export interface NodeEdgeConnection {
  edge: EdgeData;
  node: NodeData;
}

export interface NodeConnectionsSummary {
  incoming: NodeEdgeConnection[];
  outgoing: NodeEdgeConnection[];
  wikilinkBacklinks: NodeData[];
  wikilinkTargets: Array<{ title: string; node?: NodeData }>;
}

/**
 * Extracts unique [[Wikilink]] target titles from Markdown text while preserving original casing.
 */
export function extractWikilinkTitles(markdown: string | undefined): string[] {
  if (!markdown || !markdown.includes('[[')) return [];
  const seen = new Set<string>();
  const titles: string[] = [];
  const re = /\[\[([^\[\]\n]+)\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = re.exec(markdown)) !== null) {
    const raw = match[1].split('|')[0].trim();
    if (!raw) continue;
    const key = raw.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    titles.push(raw);
  }
  return titles;
}

/**
 * Computes Obsidian-style incoming/outgoing edges, [[wikilink]] targets, and backlinks for a node.
 */
export function computeNodeConnections(
  nodeId: string,
  nodes: NodeData[],
  edges: EdgeData[],
): NodeConnectionsSummary {
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const targetNode = nodeMap.get(nodeId);
  if (!targetNode) {
    return { incoming: [], outgoing: [], wikilinkBacklinks: [], wikilinkTargets: [] };
  }

  const incoming: NodeEdgeConnection[] = [];
  const outgoing: NodeEdgeConnection[] = [];

  for (const edge of edges) {
    if (edge.sourceId === nodeId) {
      const other = nodeMap.get(edge.targetId);
      if (other && other.id !== nodeId) outgoing.push({ edge, node: other });
    } else if (edge.targetId === nodeId) {
      const other = nodeMap.get(edge.sourceId);
      if (other && other.id !== nodeId) incoming.push({ edge, node: other });
    }
  }

  const titleToNode = new Map<string, NodeData>();
  for (const n of nodes) {
    const norm = n.title.trim().toLowerCase();
    if (norm && !titleToNode.has(norm)) {
      titleToNode.set(norm, n);
    }
  }

  const wikilinkTargets = extractWikilinkTitles(targetNode.description).map((title) => ({
    title,
    node: titleToNode.get(title.toLowerCase()),
  }));

  const targetNorm = targetNode.title.trim().toLowerCase();
  const wikilinkBacklinks: NodeData[] = [];
  if (targetNorm) {
    for (const candidate of nodes) {
      if (candidate.id === nodeId) continue;
      const refs = extractWikilinkTitles(candidate.description);
      if (refs.some((r) => r.toLowerCase() === targetNorm)) {
        wikilinkBacklinks.push(candidate);
      }
    }
  }

  return { incoming, outgoing, wikilinkBacklinks, wikilinkTargets };
}

export interface OutlineTreeItem {
  node: NodeData;
  depth: number;
  parentId: string | null;
  childCount: number;
  isDisconnected: boolean;
}

/**
 * Builds a deterministic DFS hierarchy outline of a board for the Obsidian-style Outline Explorer.
 */
export function buildHierarchyOutlineTree(
  nodes: NodeData[],
  edges: EdgeData[],
): OutlineTreeItem[] {
  if (nodes.length === 0) return [];
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>(nodes.map((n) => [n.id, 0]));

  for (const edge of edges) {
    if (edge.type !== 'hierarchy') continue;
    if (!nodeMap.has(edge.sourceId) || !nodeMap.has(edge.targetId)) continue;
    const list = childrenMap.get(edge.sourceId) ?? [];
    if (!list.includes(edge.targetId)) {
      list.push(edge.targetId);
      childrenMap.set(edge.sourceId, list);
      inDegree.set(edge.targetId, (inDegree.get(edge.targetId) ?? 0) + 1);
    }
  }

  const sortIds = (ids: string[]) =>
    ids.sort((a, b) => {
      const na = nodeMap.get(a)!;
      const nb = nodeMap.get(b)!;
      return na.position2D.y - nb.position2D.y || na.position2D.x - nb.position2D.x;
    });

  for (const [, list] of childrenMap) {
    sortIds(list);
  }

  const items: OutlineTreeItem[] = [];
  const visited = new Set<string>();

  const dfs = (id: string, depth: number, parentId: string | null, isDisconnected: boolean) => {
    if (visited.has(id)) return;
    const node = nodeMap.get(id);
    if (!node) return;
    visited.add(id);
    const children = childrenMap.get(id) ?? [];
    items.push({
      node,
      depth,
      parentId,
      childCount: children.length,
      isDisconnected,
    });
    for (const childId of children) {
      dfs(childId, depth + 1, id, isDisconnected);
    }
  };

  const roots = nodes
    .filter((n) => (inDegree.get(n.id) ?? 0) === 0)
    .sort((a, b) => a.position2D.y - b.position2D.y || a.position2D.x - b.position2D.x);

  const connectedRoots = roots.filter((r) => (childrenMap.get(r.id)?.length ?? 0) > 0);
  const isolatedRoots = roots.filter((r) => (childrenMap.get(r.id)?.length ?? 0) === 0);

  for (const r of connectedRoots) {
    dfs(r.id, 0, null, false);
  }
  for (const r of isolatedRoots) {
    dfs(r.id, 0, null, connectedRoots.length > 0);
  }

  // Remaining nodes in hierarchy cycles
  const remaining = nodes
    .filter((n) => !visited.has(n.id))
    .sort((a, b) => a.position2D.y - b.position2D.y || a.position2D.x - b.position2D.x);
  for (const n of remaining) {
    dfs(n.id, 0, null, true);
  }

  return items;
}
