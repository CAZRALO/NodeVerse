import {
  NODE_COLOR_PALETTE,
  type EdgeData,
  type GraphExportPayload,
  type GroupData,
  type NodeData,
} from '../types/graph';
import {
  MAX_IMPORT_BYTES,
  MAX_IMPORT_NODES,
  sanitizeCoordinate,
  sanitizeHexColor,
} from './validation';

export function buildExportJson(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
): string {
  const payload: GraphExportPayload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    app: 'nodeverse',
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
  anchor.download = `nodeverse-${stamp}.json`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
  return json;
}

export function parseAndValidateGraphJson(rawText: string):
  | { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } }
  | { ok: false; error: string } {
  if (rawText.length > MAX_IMPORT_BYTES) {
    return { ok: false, error: 'Dữ liệu JSON vượt quá giới hạn 5 MB.' };
  }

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

  if (record.nodes.length > MAX_IMPORT_NODES) {
    return {
      ok: false,
      error: `Số lượng node vượt quá giới hạn cho phép (${MAX_IMPORT_NODES} node).`,
    };
  }

  const now = Date.now();
  const seenGroupIds = new Set<string>();
  const groups: GroupData[] = [];

  if (Array.isArray(record.groups)) {
    record.groups
      .filter((g): g is Record<string, unknown> => Boolean(g && typeof g === 'object'))
      .forEach((g, idx) => {
        const rawId = typeof g.id === 'string' && g.id.trim() ? g.id.trim() : `grp-import-${now}-${idx}`;
        if (seenGroupIds.has(rawId)) return;
        seenGroupIds.add(rawId);

        const posObj =
          g.position2D && typeof g.position2D === 'object'
            ? (g.position2D as Record<string, unknown>)
            : null;
        const dimObj =
          g.dimensions2D && typeof g.dimensions2D === 'object'
            ? (g.dimensions2D as Record<string, unknown>)
            : null;

        groups.push({
          id: rawId,
          name:
            typeof g.name === 'string' && g.name.trim()
              ? g.name.trim().slice(0, 120)
              : `Nhóm ${idx + 1}`,
          color: sanitizeHexColor(
            g.color,
            NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
          ),
          collapsed: Boolean(g.collapsed),
          position2D: posObj
            ? {
                x: sanitizeCoordinate(posObj.x, 100),
                y: sanitizeCoordinate(posObj.y, 100),
              }
            : undefined,
          dimensions2D: dimObj
            ? {
                width: Math.max(180, sanitizeCoordinate(dimObj.width, 320)),
                height: Math.max(120, sanitizeCoordinate(dimObj.height, 220)),
              }
            : undefined,
          updatedAt:
            typeof g.updatedAt === 'number' && Number.isFinite(g.updatedAt) ? g.updatedAt : now,
          syncStatus: 'dirty',
        });
      });
  }

  const validGroupIds = new Set(groups.map((g) => g.id));
  const seenNodeIds = new Set<string>();
  const nodes: NodeData[] = [];

  record.nodes
    .filter((n): n is Record<string, unknown> => Boolean(n && typeof n === 'object'))
    .forEach((n, idx) => {
      const rawId = typeof n.id === 'string' && n.id.trim() ? n.id.trim() : `node-import-${now}-${idx}`;
      if (seenNodeIds.has(rawId)) return;
      seenNodeIds.add(rawId);

      const posObj =
        n.position2D && typeof n.position2D === 'object'
          ? (n.position2D as Record<string, unknown>)
          : null;

      const rawGroupId = typeof n.groupId === 'string' ? n.groupId.trim() : '';

      nodes.push({
        id: rawId,
        title:
          typeof n.title === 'string' && n.title.trim()
            ? n.title.trim().slice(0, 200)
            : `Node ${idx + 1}`,
        description: typeof n.description === 'string' ? n.description.slice(0, 20000) : undefined,
        color: sanitizeHexColor(
          n.color,
          NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
        ),
        tags: Array.isArray(n.tags)
          ? Array.from(
              new Set(
                n.tags
                  .filter((t): t is string => typeof t === 'string' && t.trim().length > 0)
                  .map((t) => t.trim().slice(0, 40)),
              ),
            )
          : [],
        groupId: rawGroupId && validGroupIds.has(rawGroupId) ? rawGroupId : null,
        position2D: {
          x: sanitizeCoordinate(posObj?.x, 120 + (idx % 4) * 240),
          y: sanitizeCoordinate(posObj?.y, 120 + Math.floor(idx / 4) * 140),
        },
        createdAt:
          typeof n.createdAt === 'number' && Number.isFinite(n.createdAt) ? n.createdAt : now,
        updatedAt:
          typeof n.updatedAt === 'number' && Number.isFinite(n.updatedAt) ? n.updatedAt : now,
        syncStatus: 'dirty',
      });
    });

  const validNodeIds = new Set(nodes.map((n) => n.id));
  const seenEdgeIds = new Set<string>();
  const edges: EdgeData[] = [];

  if (Array.isArray(record.edges)) {
    record.edges
      .filter((e): e is Record<string, unknown> => Boolean(e && typeof e === 'object'))
      .forEach((e, idx) => {
        if (typeof e.sourceId !== 'string' || typeof e.targetId !== 'string') return;
        const sourceId = e.sourceId.trim();
        const targetId = e.targetId.trim();
        if (!validNodeIds.has(sourceId) || !validNodeIds.has(targetId) || sourceId === targetId) {
          return;
        }
        const rawId = typeof e.id === 'string' && e.id.trim() ? e.id.trim() : `edge-import-${now}-${idx}`;
        if (seenEdgeIds.has(rawId)) return;
        seenEdgeIds.add(rawId);

        edges.push({
          id: rawId,
          sourceId,
          targetId,
          label: typeof e.label === 'string' ? e.label.trim().slice(0, 120) : undefined,
          type: e.type === 'hierarchy' ? 'hierarchy' : 'relation',
          direction:
            e.direction === 'none' || e.direction === 'both' || e.direction === 'forward'
              ? e.direction
              : 'forward',
          color: typeof e.color === 'string' ? sanitizeHexColor(e.color, '#38BDF8') : undefined,
          updatedAt:
            typeof e.updatedAt === 'number' && Number.isFinite(e.updatedAt) ? e.updatedAt : now,
          syncStatus: 'dirty',
        });
      });
  }

  return { ok: true, payload: { nodes, edges, groups } };
}
