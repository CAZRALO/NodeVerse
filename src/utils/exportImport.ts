import {
  NODE_COLOR_PALETTE,
  type EdgeData,
  type GraphExportPayload,
  type GroupData,
  type NodeData,
} from '../types/graph';

export function buildExportJson(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
): string {
  const payload: GraphExportPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'nexus-mind',
    nodes: nodes.filter((n) => n.syncStatus !== 'deleted'),
    edges: edges.filter((e) => e.syncStatus !== 'deleted'),
    groups: groups.filter((g) => g.syncStatus !== 'deleted'),
  };
  return JSON.stringify(payload, null, 2);
}

export function downloadGraphJson(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
): string {
  const json = buildExportJson(nodes, edges, groups);
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '-',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ].join('');
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `nexus-mind-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return json;
}

export function parseAndValidateGraphJson(rawText: string):
  | { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return { ok: false, error: 'Tệp không phải JSON hợp lệ.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Dữ liệu JSON phải là một đối tượng.' };
  }

  const record = parsed as Record<string, unknown>;
  if (!Array.isArray(record.nodes)) {
    return { ok: false, error: 'Thiếu danh sách "nodes" trong tệp JSON.' };
  }

  const now = Date.now();

  const groups: GroupData[] = Array.isArray(record.groups)
    ? record.groups
        .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
        .map((g, idx) => ({
          id: typeof g.id === 'string' && g.id ? g.id : `grp-import-${now}-${idx}`,
          name: typeof g.name === 'string' && g.name ? g.name : `Nhóm ${idx + 1}`,
          color:
            typeof g.color === 'string' && g.color
              ? g.color
              : NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
          collapsed: Boolean(g.collapsed),
          position2D:
            g.position2D &&
            typeof g.position2D === 'object' &&
            typeof (g.position2D as Record<string, unknown>).x === 'number' &&
            typeof (g.position2D as Record<string, unknown>).y === 'number'
              ? {
                  x: (g.position2D as { x: number }).x,
                  y: (g.position2D as { y: number }).y,
                }
              : undefined,
          dimensions2D:
            g.dimensions2D &&
            typeof g.dimensions2D === 'object' &&
            typeof (g.dimensions2D as Record<string, unknown>).width === 'number' &&
            typeof (g.dimensions2D as Record<string, unknown>).height === 'number'
              ? {
                  width: (g.dimensions2D as { width: number }).width,
                  height: (g.dimensions2D as { height: number }).height,
                }
              : undefined,
          updatedAt: typeof g.updatedAt === 'number' ? g.updatedAt : now,
          syncStatus: 'dirty',
        }))
    : [];

  const nodes: NodeData[] = record.nodes
    .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
    .map((n, idx) => {
      const posObj =
        n.position2D && typeof n.position2D === 'object'
          ? (n.position2D as Record<string, unknown>)
          : null;
      return {
        id: typeof n.id === 'string' && n.id ? n.id : `node-import-${now}-${idx}`,
        title: typeof n.title === 'string' ? n.title : `Node ${idx + 1}`,
        description: typeof n.description === 'string' ? n.description : undefined,
        color:
          typeof n.color === 'string' && n.color
            ? n.color
            : NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
        tags: Array.isArray(n.tags)
          ? n.tags.filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
          : [],
        groupId: typeof n.groupId === 'string' ? n.groupId : null,
        position2D: {
          x: typeof posObj?.x === 'number' ? posObj.x : 120 + (idx % 4) * 240,
          y: typeof posObj?.y === 'number' ? posObj.y : 120 + Math.floor(idx / 4) * 140,
        },
        createdAt: typeof n.createdAt === 'number' ? n.createdAt : now,
        updatedAt: typeof n.updatedAt === 'number' ? n.updatedAt : now,
        syncStatus: 'dirty',
      };
    });

  const validNodeIds = new Set(nodes.map((n) => n.id));
  const edges: EdgeData[] = Array.isArray(record.edges)
    ? record.edges
        .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
        .filter(
          (e) =>
            typeof e.sourceId === 'string' &&
            typeof e.targetId === 'string' &&
            validNodeIds.has(e.sourceId) &&
            validNodeIds.has(e.targetId),
        )
        .map((e, idx) => ({
          id: typeof e.id === 'string' && e.id ? e.id : `edge-import-${now}-${idx}`,
          sourceId: e.sourceId as string,
          targetId: e.targetId as string,
          label: typeof e.label === 'string' ? e.label : undefined,
          type: e.type === 'hierarchy' ? 'hierarchy' : 'relation',
          direction:
            e.direction === 'none' || e.direction === 'both' || e.direction === 'forward'
              ? e.direction
              : 'forward',
          color: typeof e.color === 'string' ? e.color : undefined,
          updatedAt: typeof e.updatedAt === 'number' ? e.updatedAt : now,
          syncStatus: 'dirty',
        }))
    : [];

  return { ok: true, payload: { nodes, edges, groups } };
}
