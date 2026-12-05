import type { EdgeData, NodeData } from '../types/graph';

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
 * both LR and TB layouts as well as backward/vertical cross-links connect cleanly.
 */
export function computeSmartHandles(
  sourcePos: { x: number; y: number },
  targetPos: { x: number; y: number },
): { sourceHandle: HandleSide; targetHandle: HandleSide } {
  const dx = targetPos.x - sourcePos.x;
  const dy = targetPos.y - sourcePos.y;

  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0
      ? { sourceHandle: 'right', targetHandle: 'left' }
      : { sourceHandle: 'left', targetHandle: 'right' };
  }

  return dy >= 0
    ? { sourceHandle: 'bottom', targetHandle: 'top' }
    : { sourceHandle: 'top', targetHandle: 'bottom' };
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
