import {
  DEFAULT_BOARD_ID,
  NODE_COLOR_PALETTE,
  type EdgeData,
  type GroupData,
  type NodeData,
} from '../types/graph';
import { computeDagreLayout } from './autoLayout';
import { MAX_IMPORT_NODES, sanitizeHexColor } from './validation';

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/&#(\d+);/g, (_m, dec: string) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex: string) => String.fromCharCode(parseInt(hex, 16)));
}

function escapeXmlAttr(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function parseTagAttributes(attrText: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(attrText)) !== null) {
    attrs[m[1].toLowerCase()] = decodeXmlEntities(m[2] ?? m[3] ?? '');
  }
  return attrs;
}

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

function triggerFileDownload(content: string, mime: string, filename: string): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

interface XmlTreeItem {
  title: string;
  note?: string;
  color?: string;
  children: XmlTreeItem[];
}

function flattenXmlTreeToGraph(
  roots: XmlTreeItem[],
  boardId: string,
  prefix: string,
): { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } {
  const now = Date.now();
  const stamp = now.toString(36);
  const nodes: NodeData[] = [];
  const edges: EdgeData[] = [];

  const visit = (item: XmlTreeItem, parentId: string | null, depth: number, inheritedColor?: string) => {
    if (nodes.length >= MAX_IMPORT_NODES) return;
    const idx = nodes.length;
    const color = item.color
      ? sanitizeHexColor(item.color, NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length])
      : inheritedColor && depth > 1
        ? inheritedColor
        : NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length];

    const nid = `node-${prefix}-${stamp}-${idx}`;
    nodes.push({
      id: nid,
      boardId,
      title: (item.title || `Node ${idx + 1}`).trim().slice(0, 200),
      description: item.note?.trim() ?? '',
      color,
      tags: [],
      groupId: null,
      position2D: { x: 100 + depth * 260, y: 100 + idx * 100 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    });

    if (parentId) {
      edges.push({
        id: `edge-${prefix}-${stamp}-${edges.length}`,
        boardId,
        sourceId: parentId,
        targetId: nid,
        type: 'hierarchy',
        direction: 'forward',
        color,
        updatedAt: now,
        syncStatus: 'dirty',
      });
    }

    for (const child of item.children) {
      visit(child, nid, depth + 1, color);
    }
  };

  for (const r of roots) {
    visit(r, null, 0);
  }

  const laidOut = computeDagreLayout(nodes, edges, [], 'LR');
  return {
    nodes: nodes.map((n) => ({
      ...n,
      position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
    })),
    edges,
    groups: [],
  };
}

/**
 * Parses OPML 1.0/2.0 XML (exported by XMind, MindNode, MindMeister, OmniOutliner, WorkFlowy, Dynalist)
 */
export function parseOpmlToGraph(
  opmlXml: string,
  boardId = DEFAULT_BOARD_ID,
): { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } } | { ok: false; error: string } {
  const bodyMatch = opmlXml.match(/<body\b[^>]*>([\s\S]*?)<\/body>/i);
  const scope = bodyMatch ? bodyMatch[1] : opmlXml;
  const tagRe = /<\/?outline\b([^>]*)>/gi;

  const roots: XmlTreeItem[] = [];
  const stack: XmlTreeItem[] = [];
  let m: RegExpExecArray | null;

  while ((m = tagRe.exec(scope)) !== null) {
    const full = m[0];
    if (full.startsWith('</')) {
      if (stack.length > 0) stack.pop();
      continue;
    }

    const selfClosing = full.endsWith('/>');
    const attrs = parseTagAttributes(m[1] ?? '');
    const title = attrs.text || attrs.title || 'Untitled';
    const note = attrs._note || attrs.note || '';
    const item: XmlTreeItem = { title, note, children: [] };

    if (stack.length > 0) {
      stack[stack.length - 1].children.push(item);
    } else {
      roots.push(item);
    }

    if (!selfClosing) {
      stack.push(item);
    }
  }

  if (roots.length === 0) {
    return { ok: false, error: 'Không tìm thấy thẻ <outline> hợp lệ trong tệp OPML.' };
  }

  return { ok: true, payload: flattenXmlTreeToGraph(roots, boardId, 'opml') };
}

export function buildExportOpml(
  nodes: NodeData[],
  edges: EdgeData[],
  boardName = 'NodeVerse Mindmap',
): string {
  const activeNodes = nodes.filter((n) => n.syncStatus !== 'deleted');
  const activeEdges = edges.filter((e) => e.syncStatus !== 'deleted');
  const nodeMap = new Map(activeNodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>(activeNodes.map((n) => [n.id, 0]));

  for (const e of activeEdges) {
    if (e.type !== 'hierarchy' || !nodeMap.has(e.sourceId) || !nodeMap.has(e.targetId)) continue;
    const arr = childrenMap.get(e.sourceId) ?? [];
    arr.push(e.targetId);
    childrenMap.set(e.sourceId, arr);
    inDegree.set(e.targetId, (inDegree.get(e.targetId) ?? 0) + 1);
  }

  const visited = new Set<string>();
  const renderOutline = (id: string, indent: string): string[] => {
    if (visited.has(id)) return [];
    const node = nodeMap.get(id);
    if (!node) return [];
    visited.add(id);

    const children = (childrenMap.get(id) ?? []).filter((cid) => !visited.has(cid));
    const noteAttr = node.description?.trim()
      ? ` _note="${escapeXmlAttr(node.description.trim())}"`
      : '';
    const textAttr = `text="${escapeXmlAttr(node.title)}"`;

    if (children.length === 0) {
      return [`${indent}<outline ${textAttr}${noteAttr} />`];
    }

    const lines = [`${indent}<outline ${textAttr}${noteAttr}>`];
    for (const cid of children) {
      lines.push(...renderOutline(cid, `${indent}  `));
    }
    lines.push(`${indent}</outline>`);
    return lines;
  };

  const lines: string[] = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<opml version="2.0">',
    '  <head>',
    `    <title>${escapeXmlAttr(boardName)}</title>`,
    '  </head>',
    '  <body>',
  ];

  const roots = activeNodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0);
  for (const r of roots) {
    lines.push(...renderOutline(r.id, '    '));
  }
  for (const n of activeNodes) {
    if (!visited.has(n.id)) {
      lines.push(...renderOutline(n.id, '    '));
    }
  }

  lines.push('  </body>', '</opml>');
  return lines.join('\n');
}

export function downloadGraphOpml(
  nodes: NodeData[],
  edges: EdgeData[],
  boardName?: string,
): string {
  const xml = buildExportOpml(nodes, edges, boardName);
  triggerFileDownload(xml, 'text/x-opml;charset=utf-8', `nodeverse-${makeTimestampStamp()}.opml`);
  return xml;
}

/**
 * Parses FreeMind / Freeplane `.mm` XML hierarchies
 */
export function parseFreeMindToGraph(
  mmXml: string,
  boardId = DEFAULT_BOARD_ID,
): { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } } | { ok: false; error: string } {
  const tagRe = /<\/?node\b([^>]*)>/gi;
  const roots: XmlTreeItem[] = [];
  const stack: XmlTreeItem[] = [];
  let m: RegExpExecArray | null;

  while ((m = tagRe.exec(mmXml)) !== null) {
    const full = m[0];
    if (full.startsWith('</')) {
      if (stack.length > 0) stack.pop();
      continue;
    }

    const selfClosing = full.endsWith('/>');
    const attrs = parseTagAttributes(m[1] ?? '');
    const title = attrs.text || 'Untitled';
    const color = attrs.color || attrs.background_color;
    const item: XmlTreeItem = { title, color, children: [] };

    if (stack.length > 0) {
      stack[stack.length - 1].children.push(item);
    } else {
      roots.push(item);
    }

    if (!selfClosing) {
      stack.push(item);
    }
  }

  if (roots.length === 0) {
    return { ok: false, error: 'Không tìm thấy thẻ <node> hợp lệ trong tệp FreeMind (.mm).' };
  }

  return { ok: true, payload: flattenXmlTreeToGraph(roots, boardId, 'mm') };
}

export function buildExportFreeMind(
  nodes: NodeData[],
  edges: EdgeData[],
  boardName = 'NodeVerse Mindmap',
): string {
  const activeNodes = nodes.filter((n) => n.syncStatus !== 'deleted');
  const activeEdges = edges.filter((e) => e.syncStatus !== 'deleted');
  const nodeMap = new Map(activeNodes.map((n) => [n.id, n]));
  const childrenMap = new Map<string, string[]>();
  const inDegree = new Map<string, number>(activeNodes.map((n) => [n.id, 0]));

  for (const e of activeEdges) {
    if (e.type !== 'hierarchy' || !nodeMap.has(e.sourceId) || !nodeMap.has(e.targetId)) continue;
    const arr = childrenMap.get(e.sourceId) ?? [];
    arr.push(e.targetId);
    childrenMap.set(e.sourceId, arr);
    inDegree.set(e.targetId, (inDegree.get(e.targetId) ?? 0) + 1);
  }

  const visited = new Set<string>();
  const renderNode = (id: string, indent: string, position?: 'left' | 'right'): string[] => {
    if (visited.has(id)) return [];
    const node = nodeMap.get(id);
    if (!node) return [];
    visited.add(id);

    const children = (childrenMap.get(id) ?? []).filter((cid) => !visited.has(cid));
    const posAttr = position ? ` POSITION="${position}"` : '';
    const colorAttr = ` COLOR="${escapeXmlAttr(node.color)}"`;
    const textAttr = `TEXT="${escapeXmlAttr(node.title)}"`;

    if (children.length === 0) {
      return [`${indent}<node ${textAttr}${colorAttr}${posAttr} />`];
    }

    const lines = [`${indent}<node ${textAttr}${colorAttr}${posAttr}>`];
    children.forEach((cid, idx) => {
      const childPos = !position ? (idx % 2 === 0 ? 'right' : 'left') : undefined;
      lines.push(...renderNode(cid, `${indent}  `, childPos));
    });
    lines.push(`${indent}</node>`);
    return lines;
  };

  const roots = activeNodes.filter((n) => (inDegree.get(n.id) ?? 0) === 0);
  const lines: string[] = ['<map version="1.0.1">'];

  if (roots.length === 1) {
    lines.push(...renderNode(roots[0].id, '  '));
  } else {
    lines.push(`  <node TEXT="${escapeXmlAttr(boardName)}">`);
    roots.forEach((r, idx) => {
      lines.push(...renderNode(r.id, '    ', idx % 2 === 0 ? 'right' : 'left'));
    });
    for (const n of activeNodes) {
      if (!visited.has(n.id)) {
        lines.push(...renderNode(n.id, '    ', 'right'));
      }
    }
    lines.push('  </node>');
  }

  lines.push('</map>');
  return lines.join('\n');
}

export function downloadGraphFreeMind(
  nodes: NodeData[],
  edges: EdgeData[],
  boardName?: string,
): string {
  const xml = buildExportFreeMind(nodes, edges, boardName);
  triggerFileDownload(xml, 'application/x-freemind;charset=utf-8', `nodeverse-${makeTimestampStamp()}.mm`);
  return xml;
}

function cleanMermaidLabel(raw: string): string {
  return raw
    .trim()
    .replace(/^(?:\(\(|\[|\{|\(\[|\[\[|root\(\()/, '')
    .replace(/(?:\)\)|\]|\}|\]\)|\]\])$/, '')
    .replace(/^["']|["']$/g, '')
    .trim();
}

/**
 * Parses Mermaid `mindmap` indented trees as well as Mermaid `flowchart` / `graph` diagrams
 */
export function parseMermaidToGraph(
  mermaidText: string,
  boardId = DEFAULT_BOARD_ID,
): { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } } | { ok: false; error: string } {
  const unwrapped = mermaidText
    .trim()
    .replace(/^```(?:mermaid)?[ \t]*\r?\n/i, '')
    .replace(/\r?\n```[ \t]*$/, '');

  const lines = unwrapped
    .split(/\r?\n/)
    .map((l) => l.replace(/\t/g, '  '))
    .filter((l) => l.trim().length > 0 && !l.trim().startsWith('%%'));

  if (lines.length === 0) {
    return { ok: false, error: 'Nội dung Mermaid trống.' };
  }

  const now = Date.now();
  const stamp = now.toString(36);
  const firstLine = lines[0].trim().toLowerCase();

  // Mode A: Mermaid `mindmap` syntax
  if (firstLine === 'mindmap' || firstLine.startsWith('mindmap ')) {
    const nodes: NodeData[] = [];
    const edges: EdgeData[] = [];
    const stack: Array<{ indent: number; id: string; color: string }> = [];

    for (let i = 1; i < lines.length && nodes.length < MAX_IMPORT_NODES; i++) {
      const raw = lines[i];
      const indent = raw.match(/^(\s*)/)?.[1].length ?? 0;
      const title = cleanMermaidLabel(raw.trim());
      if (!title) continue;

      while (stack.length > 0 && stack[stack.length - 1].indent >= indent) {
        stack.pop();
      }
      const parent = stack[stack.length - 1];
      const color =
        parent && stack.length > 1
          ? parent.color
          : NODE_COLOR_PALETTE[nodes.length % NODE_COLOR_PALETTE.length];
      const nid = `node-mmd-${stamp}-${nodes.length}`;

      nodes.push({
        id: nid,
        boardId,
        title: title.slice(0, 200),
        description: '',
        color,
        tags: [],
        groupId: null,
        position2D: { x: 100 + stack.length * 260, y: 100 + nodes.length * 100 },
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      });

      if (parent) {
        edges.push({
          id: `edge-mmd-${stamp}-${edges.length}`,
          boardId,
          sourceId: parent.id,
          targetId: nid,
          type: 'hierarchy',
          direction: 'forward',
          color,
          updatedAt: now,
          syncStatus: 'dirty',
        });
      }

      stack.push({ indent, id: nid, color });
    }

    if (nodes.length === 0) {
      return { ok: false, error: 'Không tìm thấy node nào trong sơ đồ Mermaid mindmap.' };
    }

    const laidOut = computeDagreLayout(nodes, edges, [], 'LR');
    return {
      ok: true,
      payload: {
        nodes: nodes.map((n) => ({
          ...n,
          position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
        })),
        edges,
        groups: [],
      },
    };
  }

  // Mode B: Mermaid `flowchart` / `graph` syntax
  const nodeMap = new Map<string, NodeData>();
  const edges: EdgeData[] = [];
  const groups: GroupData[] = [];
  const groupStack: string[] = [];

  const ensureNode = (rawToken: string): NodeData => {
    const token = rawToken.trim();
    const idMatch = token.match(/^([a-zA-Z0-9_-]+)\s*(.*)$/);
    const symId = idMatch?.[1] || `n${nodeMap.size}`;
    const rest = idMatch?.[2]?.trim() ?? '';
    const label = rest ? cleanMermaidLabel(rest) : symId;

    const existing = nodeMap.get(symId);
    if (existing) {
      if (rest && existing.title === symId && label) {
        existing.title = label.slice(0, 200);
      }
      return existing;
    }

    const idx = nodeMap.size;
    const node: NodeData = {
      id: `node-mmd-${stamp}-${idx}-${symId}`,
      boardId,
      title: (label || symId).slice(0, 200),
      description: '',
      color: NODE_COLOR_PALETTE[idx % NODE_COLOR_PALETTE.length],
      tags: [],
      groupId: groupStack[groupStack.length - 1] ?? null,
      position2D: { x: 100 + (idx % 4) * 260, y: 100 + Math.floor(idx / 4) * 120 },
      createdAt: now,
      updatedAt: now,
      syncStatus: 'dirty',
    };
    nodeMap.set(symId, node);
    return node;
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (/^(?:flowchart|graph)\s+/i.test(line)) continue;
    if (line.toLowerCase() === 'end') {
      groupStack.pop();
      continue;
    }
    const subMatch = line.match(/^subgraph\s+([a-zA-Z0-9_-]+)(?:\s*\[([^\]]+)\])?/i);
    if (subMatch) {
      const grp: GroupData = {
        id: `grp-mmd-${stamp}-${groups.length}`,
        boardId,
        name: cleanMermaidLabel(subMatch[2] || subMatch[1]),
        color: NODE_COLOR_PALETTE[groups.length % NODE_COLOR_PALETTE.length],
        collapsed: false,
        updatedAt: now,
        syncStatus: 'dirty',
      };
      groups.push(grp);
      groupStack.push(grp.id);
      continue;
    }

    const edgeMatch = line.match(
      /^(.+?)\s*(-->|-\.->|==>|--)\s*(?:\|([^|]+)\|\s*)?(.+)$/,
    );
    if (edgeMatch) {
      const src = ensureNode(edgeMatch[1]);
      const arrow = edgeMatch[2];
      const lbl = edgeMatch[3] ? cleanMermaidLabel(edgeMatch[3]) : '';
      const tgt = ensureNode(edgeMatch[4]);
      if (src.id !== tgt.id) {
        edges.push({
          id: `edge-mmd-${stamp}-${edges.length}`,
          boardId,
          sourceId: src.id,
          targetId: tgt.id,
          label: lbl,
          type: arrow === '-.->' ? 'relation' : 'hierarchy',
          direction: 'forward',
          color: arrow === '-.->' ? '#A855F7' : src.color,
          updatedAt: now,
          syncStatus: 'dirty',
        });
      }
      continue;
    }

    if (/^[a-zA-Z0-9_-]+(?:\[|\(|\{)/.test(line)) {
      ensureNode(line);
    }
  }

  const nodes = Array.from(nodeMap.values());
  if (nodes.length === 0) {
    return { ok: false, error: 'Không nhận diện được node hợp lệ trong cú pháp Mermaid.' };
  }

  const laidOut = computeDagreLayout(nodes, edges, groups, 'LR');
  return {
    ok: true,
    payload: {
      nodes: nodes.map((n) => ({
        ...n,
        position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
      })),
      edges,
      groups: groups.map((g) => ({
        ...g,
        ...(laidOut.groupBounds.get(g.id) ?? {}),
      })),
    },
  };
}

/**
 * Tailored parser for NotebookLM outputs (Study Guide, Briefing Doc, FAQ, Mind Map Outline, Audio Overview)
 */
export function parseNotebookLmToGraph(
  text: string,
  boardId = DEFAULT_BOARD_ID,
): { ok: true; payload: { nodes: NodeData[]; edges: EdgeData[]; groups: GroupData[] } } | { ok: false; error: string } {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.replace(/\t/g, '  '))
    .filter((l) => l.trim().length > 0);

  if (lines.length === 0) {
    return { ok: false, error: 'Vui lòng dán nội dung từ NotebookLM.' };
  }

  const now = Date.now();
  const stamp = now.toString(36);
  const nodes: NodeData[] = [];
  const edges: EdgeData[] = [];
  const groups: GroupData[] = [];

  const rootTitleMatch = lines[0].replace(/^#+\s*/, '').replace(/\*\*/g, '').trim();
  const rootNode: NodeData = {
    id: `node-nlm-${stamp}-0`,
    boardId,
    title: (rootTitleMatch || 'NotebookLM Synthesis').slice(0, 120),
    description: 'Imported from Google NotebookLM',
    color: NODE_COLOR_PALETTE[0],
    tags: ['notebooklm'],
    icon: '📓',
    groupId: null,
    position2D: { x: 80, y: 240 },
    createdAt: now,
    updatedAt: now,
    syncStatus: 'dirty',
  };
  nodes.push(rootNode);

  let currentGroup: GroupData | null = null;
  let currentSectionNode: NodeData | null = null;
  let lastLeafNode: NodeData | null = null;

  for (let i = 1; i < lines.length && nodes.length < MAX_IMPORT_NODES; i++) {
    const raw = lines[i];
    const trimmed = raw.trim();

    // Detect section headings (`## Topic` or `**Topic:**` or `Q: ...`)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    const boldHeaderMatch = trimmed.match(/^\*\*([^*]{3,90})\*\*:?\s*(.*)$/);
    const faqMatch = trimmed.match(/^(?:Q|Question|Câu hỏi)\s*[:.]\s*(.+)$/i);
    const bulletMatch = raw.match(/^(\s*)(?:[-*+]|\d+\.)\s+(.+)$/);

    if (headingMatch || boldHeaderMatch || faqMatch) {
      const title = (
        headingMatch?.[2] ||
        boldHeaderMatch?.[1] ||
        faqMatch?.[1] ||
        trimmed
      )
        .replace(/\*\*/g, '')
        .trim()
        .slice(0, 160);

      const desc = boldHeaderMatch?.[2]?.trim() ?? '';
      const color = NODE_COLOR_PALETTE[(groups.length + 1) % NODE_COLOR_PALETTE.length];

      const grp: GroupData = {
        id: `grp-nlm-${stamp}-${groups.length}`,
        boardId,
        name: title.slice(0, 60),
        color,
        collapsed: false,
        updatedAt: now,
        syncStatus: 'dirty',
      };
      groups.push(grp);
      currentGroup = grp;

      const secNode: NodeData = {
        id: `node-nlm-${stamp}-${nodes.length}`,
        boardId,
        title,
        description: desc,
        color,
        tags: ['notebooklm'],
        icon: faqMatch ? '❓' : '📌',
        groupId: grp.id,
        position2D: { x: 360, y: 120 + nodes.length * 100 },
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      };
      nodes.push(secNode);
      edges.push({
        id: `edge-nlm-${stamp}-${edges.length}`,
        boardId,
        sourceId: rootNode.id,
        targetId: secNode.id,
        type: 'hierarchy',
        direction: 'forward',
        color,
        updatedAt: now,
        syncStatus: 'dirty',
      });
      currentSectionNode = secNode;
      lastLeafNode = secNode;
      continue;
    }

    if (bulletMatch || /^(?:A|Answer|Trả lời)\s*[:.]\s*/i.test(trimmed)) {
      const body = (bulletMatch?.[2] ?? trimmed)
        .replace(/^\*\*([^*]+)\*\*\s*[:–-]\s*/, '$1: ')
        .replace(/\*\*/g, '')
        .trim();
      const parent = currentSectionNode ?? rootNode;
      const indentLen = bulletMatch ? bulletMatch[1].length : 0;
      const actualParent = indentLen >= 2 && lastLeafNode ? lastLeafNode : parent;
      const color = actualParent.color;

      const child: NodeData = {
        id: `node-nlm-${stamp}-${nodes.length}`,
        boardId,
        title: body.slice(0, 110),
        description: body.length > 110 ? body : '',
        color,
        tags: [],
        groupId: currentGroup?.id ?? null,
        position2D: { x: 640, y: 120 + nodes.length * 95 },
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      };
      nodes.push(child);
      edges.push({
        id: `edge-nlm-${stamp}-${edges.length}`,
        boardId,
        sourceId: actualParent.id,
        targetId: child.id,
        type: 'hierarchy',
        direction: 'forward',
        color,
        updatedAt: now,
        syncStatus: 'dirty',
      });
      if (indentLen < 2) {
        lastLeafNode = child;
      }
      continue;
    }

    // Plain sentence / paragraph attaches to current section or splits into concept node
    if (currentSectionNode) {
      currentSectionNode.description = currentSectionNode.description
        ? `${currentSectionNode.description}\n${trimmed}`
        : trimmed;
    } else {
      const child: NodeData = {
        id: `node-nlm-${stamp}-${nodes.length}`,
        boardId,
        title: trimmed.slice(0, 90),
        description: trimmed.length > 90 ? trimmed : '',
        color: NODE_COLOR_PALETTE[nodes.length % NODE_COLOR_PALETTE.length],
        tags: ['notebooklm'],
        groupId: null,
        position2D: { x: 360, y: 120 + nodes.length * 100 },
        createdAt: now,
        updatedAt: now,
        syncStatus: 'dirty',
      };
      nodes.push(child);
      edges.push({
        id: `edge-nlm-${stamp}-${edges.length}`,
        boardId,
        sourceId: rootNode.id,
        targetId: child.id,
        type: 'hierarchy',
        direction: 'forward',
        color: child.color,
        updatedAt: now,
        syncStatus: 'dirty',
      });
    }
  }

  const laidOut = computeDagreLayout(nodes, edges, groups, 'LR');
  return {
    ok: true,
    payload: {
      nodes: nodes.map((n) => ({
        ...n,
        position2D: laidOut.nodePositions.get(n.id) ?? n.position2D,
      })),
      edges,
      groups: groups.map((g) => ({
        ...g,
        ...(laidOut.groupBounds.get(g.id) ?? {}),
      })),
    },
  };
}
