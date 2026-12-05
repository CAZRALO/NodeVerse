import {
  DEFAULT_BOARD_ID,
  DEFAULT_NODE_HEIGHT,
  DEFAULT_NODE_WIDTH,
  NODE_COLOR_PALETTE,
  type EdgeData,
  type GraphExportPayload,
  type GroupData,
  type NodeData,
  type NodeStatus,
} from '../types/graph';
import { computeDagreLayout } from './autoLayout';
import { computeHiddenBySubtreeCollapse, stripMarkdownExcerpt } from './graphGeometry';
import {
  MAX_IMPORT_BYTES,
  MAX_IMPORT_NODES,
  isValidHttpsOrLocalUrl,
  sanitizeCoordinate,
  sanitizeHexColor,
} from './validation';

function makeTimestampStamp(): string {
  const now = new Date();
  return [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    '-',
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ].join('');
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}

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
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  triggerBlobDownload(blob, `nodeverse-${makeTimestampStamp()}.json`);
  return json;
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function wrapTextLines(text: string, maxChars: number, maxLines: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ['Untitled'];
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (candidate.length <= maxChars) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      current = w.length > maxChars ? `${w.slice(0, maxChars - 1)}…` : w;
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines;
}

export function buildExportSvg(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
  options: { theme?: 'light' | 'dark'; title?: string } = {},
): string {
  const activeNodes = nodes.filter((n) => n.syncStatus !== 'deleted');
  const activeEdges = edges.filter((e) => e.syncStatus !== 'deleted');
  const activeGroups = groups.filter((g) => g.syncStatus !== 'deleted');

  const isDark = options.theme !== 'light';
  const bgColor = isDark ? '#131417' : '#F7F8FA';
  const cardBg = isDark ? '#1B1D22' : '#FFFFFF';
  const cardBorder = isDark ? '#2C303A' : '#E4E7EE';
  const textColor = isDark ? '#ECEFF4' : '#171923';
  const mutedColor = isDark ? '#939CAE' : '#64748B';

  const { hiddenNodeIds } = computeHiddenBySubtreeCollapse(activeNodes, activeEdges);
  const groupMemberCounts = new Map<string, number>();
  for (const n of activeNodes) {
    if (n.groupId) {
      groupMemberCounts.set(n.groupId, (groupMemberCounts.get(n.groupId) ?? 0) + 1);
    }
  }

  const collapsedGroupIds = new Set(activeGroups.filter((g) => g.collapsed).map((g) => g.id));
  const visibleNodes = activeNodes.filter(
    (n) => !hiddenNodeIds.has(n.id) && (!n.groupId || !collapsedGroupIds.has(n.groupId)),
  );

  interface SvgRect {
    x: number;
    y: number;
    w: number;
    h: number;
    collapsedGroupId?: string;
  }

  const renderedGroups: Array<{
    grp: GroupData;
    rect: SvgRect;
    memberCount: number;
  }> = [];
  const collapsedGroupRects = new Map<string, SvgRect>();

  for (const grp of activeGroups) {
    if (!grp.position2D) continue;
    if (!grp.collapsed && !grp.dimensions2D) continue;
    const gx = grp.position2D.x;
    const gy = grp.position2D.y;
    const gw = grp.collapsed
      ? Math.max(220, Math.min(grp.dimensions2D?.width ?? 240, 260))
      : grp.dimensions2D!.width;
    const gh = grp.collapsed ? 52 : grp.dimensions2D!.height;
    const rect: SvgRect = {
      x: gx,
      y: gy,
      w: gw,
      h: gh,
      collapsedGroupId: grp.collapsed ? grp.id : undefined,
    };
    renderedGroups.push({
      grp,
      rect,
      memberCount: groupMemberCounts.get(grp.id) ?? 0,
    });
    if (grp.collapsed) {
      collapsedGroupRects.set(grp.id, rect);
    }
  }

  if (visibleNodes.length === 0 && renderedGroups.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400"><rect width="800" height="400" fill="${bgColor}"/><text x="400" y="200" text-anchor="middle" fill="${mutedColor}" font-family="system-ui, sans-serif" font-size="16">NodeVerse — Empty Board</text></svg>`;
  }

  const visibleNodeLayout = new Map<
    string,
    { node: NodeData; rect: SvgRect; titleLines: string[] }
  >();

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of visibleNodes) {
    const prefix = n.icon ? `${n.icon} ` : '';
    const statusMark =
      n.status === 'done' ? '✓ ' : n.status === 'in-progress' ? '◐ ' : '';
    const titleLines = wrapTextLines(`${statusMark}${prefix}${n.title}`, 26, 2);
    const h = titleLines.length > 1 ? DEFAULT_NODE_HEIGHT + 16 : DEFAULT_NODE_HEIGHT;
    const rect: SvgRect = {
      x: n.position2D.x,
      y: n.position2D.y,
      w: DEFAULT_NODE_WIDTH,
      h,
    };
    visibleNodeLayout.set(n.id, { node: n, rect, titleLines });
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.w);
    maxY = Math.max(maxY, rect.y + rect.h);
  }

  for (const { rect } of renderedGroups) {
    minX = Math.min(minX, rect.x);
    minY = Math.min(minY, rect.y);
    maxX = Math.max(maxX, rect.x + rect.w);
    maxY = Math.max(maxY, rect.y + rect.h);
  }

  const pad = 64;
  const vbX = Math.floor(minX - pad);
  const vbY = Math.floor(minY - pad);
  const vbW = Math.max(400, Math.ceil(maxX - minX + pad * 2));
  const vbH = Math.max(280, Math.ceil(maxY - minY + pad * 2));

  const activeNodeById = new Map(activeNodes.map((n) => [n.id, n]));
  const resolveEdgeEndpointRect = (nodeId: string): SvgRect | null => {
    const visible = visibleNodeLayout.get(nodeId);
    if (visible) return visible.rect;
    const node = activeNodeById.get(nodeId);
    if (node?.groupId) {
      return collapsedGroupRects.get(node.groupId) ?? null;
    }
    return null;
  };

  interface PreparedEdge {
    edge: EdgeData;
    src: SvgRect;
    tgt: SvgRect;
    color: string;
  }

  const preparedEdges: PreparedEdge[] = [];
  const colorToIdx = new Map<string, number>();
  const distinctColors: string[] = [];

  for (const edge of activeEdges) {
    if (hiddenNodeIds.has(edge.sourceId) || hiddenNodeIds.has(edge.targetId)) continue;
    const src = resolveEdgeEndpointRect(edge.sourceId);
    const tgt = resolveEdgeEndpointRect(edge.targetId);
    if (!src || !tgt) continue;
    if (src.collapsedGroupId && src.collapsedGroupId === tgt.collapsedGroupId) continue;
    const col = sanitizeHexColor(edge.color, edge.type === 'hierarchy' ? '#38BDF8' : '#A855F7');
    if (!colorToIdx.has(col)) {
      colorToIdx.set(col, distinctColors.length);
      distinctColors.push(col);
    }
    preparedEdges.push({ edge, src, tgt, color: col });
  }

  const parts: string[] = [];

  parts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${vbW}" height="${vbH}" viewBox="${vbX} ${vbY} ${vbW} ${vbH}">`,
  );

  if (distinctColors.length > 0) {
    parts.push('<defs>');
    distinctColors.forEach((col, idx) => {
      parts.push(
        `<marker id="nv-arrow-end-${idx}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 0 1 L 10 5 L 0 9 z" fill="${col}"/></marker>`,
      );
      parts.push(
        `<marker id="nv-arrow-start-${idx}" viewBox="0 0 10 10" refX="2" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 10 1 L 0 5 L 10 9 z" fill="${col}"/></marker>`,
      );
    });
    parts.push('</defs>');
  }

  parts.push(`<rect x="${vbX}" y="${vbY}" width="${vbW}" height="${vbH}" fill="${bgColor}"/>`);

  if (options.title) {
    parts.push(
      `<text x="${vbX + 20}" y="${vbY + 28}" fill="${mutedColor}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600">${escapeXml(options.title)}</text>`,
    );
  }

  // Group containers
  for (const { grp, rect, memberCount } of renderedGroups) {
    const col = sanitizeHexColor(grp.color, '#38BDF8');
    if (grp.collapsed) {
      parts.push(
        `<rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="14" fill="${cardBg}" stroke="${col}" stroke-width="1.5" stroke-dasharray="6 4"/>`,
      );
      parts.push(
        `<text x="${rect.x + 14}" y="${rect.y + 30}" fill="${col}" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700">${escapeXml(`${grp.name} (${memberCount})`)}</text>`,
      );
    } else {
      parts.push(
        `<rect x="${rect.x}" y="${rect.y}" width="${rect.w}" height="${rect.h}" rx="18" fill="${col}14" stroke="${col}" stroke-width="1.5" stroke-dasharray="6 4"/>`,
      );
      parts.push(
        `<text x="${rect.x + 14}" y="${rect.y + 22}" fill="${col}" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700">${escapeXml(grp.name)}</text>`,
      );
    }
  }

  // Edges
  for (const { edge, src, tgt, color: col } of preparedEdges) {
    const scx = src.x + src.w / 2;
    const scy = src.y + src.h / 2;
    const tcx = tgt.x + tgt.w / 2;
    const tcy = tgt.y + tgt.h / 2;
    const dx = tcx - scx;
    const dy = tcy - scy;

    let x1: number;
    let y1: number;
    let x2: number;
    let y2: number;
    let d: string;

    if (Math.abs(dy) > Math.abs(dx)) {
      x1 = scx;
      x2 = tcx;
      y1 = dy >= 0 ? src.y + src.h : src.y;
      y2 = dy >= 0 ? tgt.y : tgt.y + tgt.h;
      const my = (y1 + y2) / 2;
      d = `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`;
    } else {
      y1 = scy;
      y2 = tcy;
      x1 = dx >= 0 ? src.x + src.w : src.x;
      x2 = dx >= 0 ? tgt.x : tgt.x + tgt.w;
      const mx = (x1 + x2) / 2;
      d = `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
    }

    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const cIdx = colorToIdx.get(col) ?? 0;
    const dash = edge.type === 'relation' ? ' stroke-dasharray="6 4"' : '';
    const markerEnd =
      edge.direction === 'forward' || edge.direction === 'both'
        ? ` marker-end="url(#nv-arrow-end-${cIdx})"`
        : '';
    const markerStart =
      edge.direction === 'both' ? ` marker-start="url(#nv-arrow-start-${cIdx})"` : '';

    parts.push(
      `<path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-opacity="0.85"${dash}${markerEnd}${markerStart}/>`,
    );

    if (edge.label?.trim()) {
      const label = escapeXml(edge.label.trim().slice(0, 28));
      const boxW = Math.min(180, label.length * 6.8 + 16);
      parts.push(
        `<rect x="${mx - boxW / 2}" y="${my - 11}" width="${boxW}" height="22" rx="11" fill="${cardBg}" stroke="${col}" stroke-width="1"/>`,
      );
      parts.push(
        `<text x="${mx}" y="${my + 4}" text-anchor="middle" fill="${textColor}" font-family="system-ui, -apple-system, sans-serif" font-size="11">${label}</text>`,
      );
    }
  }

  // Nodes
  for (const { node, rect, titleLines } of visibleNodeLayout.values()) {
    const { x, y, w, h } = rect;
    const col = sanitizeHexColor(node.color, '#38BDF8');
    const excerpt = stripMarkdownExcerpt(node.description, 32);

    parts.push(
      `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="14" fill="${cardBg}" stroke="${cardBorder}" stroke-width="1.5"/>`,
    );
    parts.push(`<rect x="${x}" y="${y + 10}" width="4" height="${h - 20}" rx="2" fill="${col}"/>`);

    titleLines.forEach((line, idx) => {
      parts.push(
        `<text x="${x + 14}" y="${y + 26 + idx * 17}" fill="${textColor}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600">${escapeXml(line)}</text>`,
      );
    });

    if (excerpt) {
      const excerptY = y + 26 + titleLines.length * 17 + 4;
      parts.push(
        `<text x="${x + 14}" y="${excerptY}" fill="${mutedColor}" font-family="system-ui, -apple-system, sans-serif" font-size="11">${escapeXml(excerpt)}</text>`,
      );
    }

    if (node.tags.length > 0) {
      const tagsStr = node.tags
        .slice(0, 3)
        .map((t) => `#${t}`)
        .join(' ');
      parts.push(
        `<text x="${x + 14}" y="${y + h - 10}" fill="${col}" font-family="ui-monospace, monospace" font-size="10">${escapeXml(tagsStr)}</text>`,
      );
    }
  }

  parts.push('</svg>');
  return parts.join('\n');
}

export function downloadGraphSvg(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
  options: { theme?: 'light' | 'dark'; title?: string } = {},
): string {
  const svg = buildExportSvg(nodes, edges, groups, options);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `nodeverse-${makeTimestampStamp()}.svg`);
  return svg;
}

export async function downloadGraphPng(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
  options: { theme?: 'light' | 'dark'; title?: string } = {},
): Promise<void> {
  const svgText = buildExportSvg(nodes, edges, groups, options);
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Không thể render ảnh PNG từ đồ thị.'));
      image.src = url;
    });

    const MAX_PNG_DIM = 4096;
    const width = Math.max(400, img.naturalWidth || 1200);
    const height = Math.max(280, img.naturalHeight || 800);
    const scale = Math.min(2, MAX_PNG_DIM / Math.max(width, height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D không khả dụng.');

    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error('Không thể xuất PNG.'))),
        'image/png',
      );
    });
    triggerBlobDownload(pngBlob, `nodeverse-${makeTimestampStamp()}.png`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function buildExportMarkdown(
  nodes: NodeData[],
  edges: EdgeData[],
  _groups: GroupData[],
  boardName = 'NodeVerse Mindmap',
): string {
  const activeNodes = nodes.filter((n) => n.syncStatus !== 'deleted');
  const activeEdges = edges.filter((e) => e.syncStatus !== 'deleted');
  const nodeMap = new Map(activeNodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>(activeNodes.map((n) => [n.id, 0]));
  const relationMap = new Map<string, EdgeData[]>();

  for (const e of activeEdges) {
    if (!nodeMap.has(e.sourceId) || !nodeMap.has(e.targetId)) continue;
    if (e.type === 'hierarchy') {
      const list = childrenMap.get(e.sourceId) ?? [];
      list.push(e.targetId);
      childrenMap.set(e.sourceId, list);
      inDegree.set(e.targetId, (inDegree.get(e.targetId) ?? 0) + 1);
    } else {
      const rels = relationMap.get(e.sourceId) ?? [];
      rels.push(e);
      relationMap.set(e.sourceId, rels);
    }
  }

  const lines: string[] = [`# ${boardName}`, ''];
  const visited = new Set<string>();

  const formatLineMeta = (n: NodeData): string => {
    const check =
      n.status === 'done'
        ? '[x] '
        : n.status === 'in-progress'
          ? '[-] '
          : n.status === 'todo'
            ? '[ ] '
            : '';
    const icon = n.icon ? `${n.icon} ` : '';
    const tags = n.tags.length > 0 ? ` ${n.tags.map((t) => `#${t}`).join(' ')}` : '';
    return `${check}${icon}${n.title}${tags}`;
  };

  const renderNode = (id: string, depth: number) => {
    if (visited.has(id)) return;
    const node = nodeMap.get(id);
    if (!node) return;
    visited.add(id);

    const meta = formatLineMeta(node);
    if (depth === 0) {
      lines.push(`## ${meta}`);
    } else {
      const indent = '  '.repeat(depth - 1);
      lines.push(`${indent}- ${meta}`);
    }

    const noteIndent = depth === 0 ? '  ' : '  '.repeat(depth);
    if (node.description?.trim()) {
      for (const descLine of node.description.trim().split(/\r?\n/)) {
        if (descLine.trim()) {
          lines.push(`${noteIndent}> ${descLine.trim()}`);
        }
      }
    }

    for (const rel of relationMap.get(node.id) ?? []) {
      const target = nodeMap.get(rel.targetId);
      if (!target) continue;
      const lbl = rel.label?.trim() ? `${rel.label.trim()}: ` : '';
      lines.push(`${noteIndent}- → ${lbl}[[${target.title}]]`);
    }

    for (const childId of childrenMap.get(id) ?? []) {
      renderNode(childId, depth + 1);
    }
  };

  const roots = activeNodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0);
  for (const r of roots) {
    renderNode(r.id, 0);
    lines.push('');
  }
  for (const n of activeNodes) {
    if (!visited.has(n.id)) {
      renderNode(n.id, 0);
      lines.push('');
    }
  }

  return lines.join('\n').trim() + '\n';
}

export function downloadGraphMarkdown(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
  boardName?: string,
): string {
  const md = buildExportMarkdown(nodes, edges, groups, boardName);
  const blob = new Blob([md], { type: 'text/markdown;charset=utf-8' });
  triggerBlobDownload(blob, `nodeverse-${makeTimestampStamp()}.md`);
  return md;
}

export function buildExportMermaid(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
): string {
  const activeNodes = nodes.filter((n) => n.syncStatus !== 'deleted');
  const activeEdges = edges.filter((e) => e.syncStatus !== 'deleted');
  const activeGroups = groups.filter((g) => g.syncStatus !== 'deleted');

  const safeId = (raw: string, prefix: string) =>
    `${prefix}_${raw.replace(/[^a-zA-Z0-9_]/g, '_')}`;
  const safeLabel = (raw: string) => raw.replace(/"/g, "'").replace(/\r?\n/g, ' ').trim() || 'Node';

  const lines: string[] = ['flowchart LR'];
  const groupedNodeIds = new Set<string>();

  for (const grp of activeGroups) {
    const members = activeNodes.filter((n) => n.groupId === grp.id);
    if (members.length === 0) continue;
    lines.push(`  subgraph ${safeId(grp.id, 'grp')}["${safeLabel(grp.name)}"]`);
    for (const m of members) {
      groupedNodeIds.add(m.id);
      lines.push(`    ${safeId(m.id, 'n')}["${safeLabel(m.title)}"]`);
    }
    lines.push('  end');
  }

  for (const n of activeNodes) {
    if (groupedNodeIds.has(n.id)) continue;
    lines.push(`  ${safeId(n.id, 'n')}["${safeLabel(n.title)}"]`);
  }

  const nodeIds = new Set(activeNodes.map((n) => n.id));
  for (const e of activeEdges) {
    if (!nodeIds.has(e.sourceId) || !nodeIds.has(e.targetId)) continue;
    const s = safeId(e.sourceId, 'n');
    const t = safeId(e.targetId, 'n');
    const lbl = e.label?.trim() ? safeLabel(e.label) : '';
    if (e.type === 'hierarchy') {
      lines.push(lbl ? `  ${s} -->|"${lbl}"| ${t}` : `  ${s} --> ${t}`);
    } else {
      lines.push(lbl ? `  ${s} -.->|"${lbl}"| ${t}` : `  ${s} -.-> ${t}`);
    }
  }

  return lines.join('\n');
}

export function downloadGraphMermaid(
  nodes: NodeData[],
  edges: EdgeData[],
  groups: GroupData[],
): string {
  const mmd = buildExportMermaid(nodes, edges, groups);
  const blob = new Blob([mmd], { type: 'text/plain;charset=utf-8' });
  triggerBlobDownload(blob, `nodeverse-${makeTimestampStamp()}.mmd`);
  return mmd;
}

export function parseMarkdownOutlineToGraph(
  markdownText: string,
  boardId = DEFAULT_BOARD_ID,
): { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } } | { ok: false; error: string } {
  const rawLines = markdownText.split(/\r?\n/);
  const items: Array<{
    depth: number;
    title: string;
    tags: string[];
    status?: NodeStatus;
    description: string[];
    pendingRelations: Array<{ targetTitle: string; label?: string }>;
  }> = [];

  for (const raw of rawLines) {
    const trimmed = raw.trim();
    if (!trimmed) continue;

    // Note blockquote attaches to most recent node
    if (trimmed.startsWith('>') && items.length > 0) {
      const note = trimmed.replace(/^>\s?/, '').trim();
      if (note) items[items.length - 1].description.push(note);
      continue;
    }

    // Relation hint exported by NodeVerse (`- → label: [[Target]]` or `- → [[Target]]`) -> preserve as relation edge
    const relHintMatch = trimmed.match(/^[-*]\s+→\s+(?:([^:[\]]+?):\s+)?\[\[([^\]]+)\]\]$/);
    if (relHintMatch && items.length > 0) {
      items[items.length - 1].pendingRelations.push({
        label: relHintMatch[1]?.trim() || undefined,
        targetTitle: relHintMatch[2].trim(),
      });
      continue;
    }

    let depth = -1;
    let body = '';
    const headingMatch = raw.match(/^(#{1,6})\s+(.+)$/);
    const bulletMatch = raw.match(/^(\s*)(?:[-*+]|\d+\.)\s+(.+)$/);

    if (headingMatch) {
      depth = headingMatch[1].length - 1;
      body = headingMatch[2].trim();
    } else if (bulletMatch) {
      const indentSpaces = bulletMatch[1].replace(/\t/g, '  ').length;
      depth = 2 + Math.floor(indentSpaces / 2);
      body = bulletMatch[2].trim();
    } else {
      continue;
    }

    let status: NodeStatus | undefined;
    if (/^\[x\]\s+/i.test(body)) {
      status = 'done';
      body = body.replace(/^\[x\]\s+/i, '');
    } else if (/^\[-\]\s+/.test(body)) {
      status = 'in-progress';
      body = body.replace(/^\[-\]\s+/, '');
    } else if (/^\[\s\]\s+/.test(body)) {
      status = 'todo';
      body = body.replace(/^\[\s\]\s+/, '');
    }

    const tags: string[] = [];
    body = body
      .replace(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu, (_m, tag: string) => {
        tags.push(tag.toLowerCase());
        return '';
      })
      .trim();

    if (!body) continue;
    items.push({
      depth,
      title: body.slice(0, 200),
      tags: Array.from(new Set(tags)),
      status,
      description: [],
      pendingRelations: [],
    });
  }

  if (items.length === 0) {
    return { ok: false, error: 'Không tìm thấy tiêu đề (#) hoặc danh sách gạch đầu dòng (- ) hợp lệ.' };
  }
  if (items.length > MAX_IMPORT_NODES) {
    return { ok: false, error: `Số lượng node vượt quá giới hạn (${MAX_IMPORT_NODES}).` };
  }

  const now = Date.now();
  const stamp = now.toString(36);
  const nodes: NodeData[] = [];
  const edges: EdgeData[] = [];
  const stack: Array<{ depth: number; id: string; color: string }> = [];

  items.forEach((item, idx) => {
    while (stack.length > 0 && stack[stack.length - 1].depth >= item.depth) {
      stack.pop();
    }
    const parent = stack[stack.length - 1];
    const color =
      parent && item.depth > 1
        ? parent.color
        : NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length];

    const node: NodeData = {
      id: `node-md-${stamp}-${idx}`,
      boardId,
      title: item.title,
      description: item.description.join('\n'),
      color,
      tags: item.tags,
      status: item.status,
      groupId: null,
      position2D: { x: 100 + item.depth * 260, y: 100 + idx * 100 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    };
    nodes.push(node);

    if (parent) {
      edges.push({
        id: `edge-md-${stamp}-${idx}`,
        boardId,
        sourceId: parent.id,
        targetId: node.id,
        type: 'hierarchy',
        direction: 'forward',
        color,
        updatedAt: now,
        syncStatus: 'dirty',
      });
    }

    stack.push({ depth: item.depth, id: node.id, color });
  });

  // Extract relation hints and [[Wikilinks]] from descriptions as cross-relation edges
  const stripLeadingEmoji = (s: string): string =>
    s.replace(/^(?:\p{Extended_Pictographic}|\uFE0F|\u200D|\s)+/u, '').trim().toLowerCase();

  const titleMap = new Map<string, NodeData>();
  for (const n of nodes) {
    const exactKey = n.title.trim().toLowerCase();
    if (exactKey) titleMap.set(exactKey, n);
  }
  for (const n of nodes) {
    const strippedKey = stripLeadingEmoji(n.title);
    if (strippedKey && !titleMap.has(strippedKey)) {
      titleMap.set(strippedKey, n);
    }
  }

  const resolveTitleTarget = (rawTitle: string): NodeData | undefined => {
    const exact = rawTitle.trim().toLowerCase();
    return titleMap.get(exact) ?? titleMap.get(stripLeadingEmoji(rawTitle));
  };

  const existingPairs = new Set(edges.map((e) => `${e.sourceId}->${e.targetId}`));
  const wikiRe = /\[\[([^\]]+)\]\]/g;

  items.forEach((item, sIdx) => {
    const src = nodes[sIdx];
    for (const rel of item.pendingRelations) {
      const target = resolveTitleTarget(rel.targetTitle);
      if (!target || target.id === src.id) continue;
      const key = `${src.id}->${target.id}`;
      if (existingPairs.has(key)) continue;
      existingPairs.add(key);
      edges.push({
        id: `edge-md-rel-${stamp}-${sIdx}-${edges.length}`,
        boardId,
        sourceId: src.id,
        targetId: target.id,
        label: rel.label,
        type: 'relation',
        direction: 'forward',
        color: '#A855F7',
        updatedAt: now,
        syncStatus: 'dirty',
      });
    }
  });

  nodes.forEach((src, sIdx) => {
    if (!src.description) return;
    wikiRe.lastIndex = 0;
    let m: RegExpExecArray | null;
    while ((m = wikiRe.exec(src.description)) !== null) {
      const target = resolveTitleTarget(m[1]);
      if (!target || target.id === src.id) continue;
      const key = `${src.id}->${target.id}`;
      if (existingPairs.has(key)) continue;
      existingPairs.add(key);
      edges.push({
        id: `edge-md-rel-${stamp}-${sIdx}-${edges.length}`,
        boardId,
        sourceId: src.id,
        targetId: target.id,
        type: 'relation',
        direction: 'forward',
        color: '#A855F7',
        updatedAt: now,
        syncStatus: 'dirty',
      });
    }
  });

  const laidOut = computeDagreLayout(nodes, edges, [], 'LR');
  const positionedNodes = nodes.map((n) => ({
    ...n,
    position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
  }));

  return { ok: true, payload: { nodes: positionedNodes, edges, groups: [] } };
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
          boardId: typeof g.boardId === 'string' && g.boardId.trim() ? g.boardId.trim() : undefined,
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
      const rawStatus =
        n.status === 'todo' || n.status === 'in-progress' || n.status === 'done' || n.status === 'none'
          ? n.status
          : undefined;
      const rawUrl =
        typeof n.url === 'string' && n.url.trim() && isValidHttpsOrLocalUrl(n.url.trim())
          ? n.url.trim().slice(0, 500)
          : undefined;

      nodes.push({
        id: rawId,
        boardId: typeof n.boardId === 'string' && n.boardId.trim() ? n.boardId.trim() : undefined,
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
        icon: typeof n.icon === 'string' && n.icon.trim() ? n.icon.trim().slice(0, 8) : undefined,
        status: rawStatus,
        url: rawUrl,
        linkedBoardId:
          typeof n.linkedBoardId === 'string' && n.linkedBoardId.trim()
            ? n.linkedBoardId.trim()
            : undefined,
        collapsed: typeof n.collapsed === 'boolean' ? n.collapsed : undefined,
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
          boardId: typeof e.boardId === 'string' && e.boardId.trim() ? e.boardId.trim() : undefined,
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
