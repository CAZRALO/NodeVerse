import { describe, expect, it } from 'vitest';
import {
  buildExportJson,
  buildExportMarkdown,
  buildExportMermaid,
  buildExportSvg,
  parseAndValidateGraphJson,
  parseMarkdownOutlineToGraph,
} from '../exportImport';
import { parseMermaidToGraph } from '../mindmapConnectors';
import { MAX_IMPORT_BYTES } from '../validation';

describe('exportImport utilities', () => {
  it('exports active records and excludes soft-deleted items', () => {
    const now = Date.now();
    const json = buildExportJson(
      [
        {
          id: 'n1',
          title: 'Active',
          color: '#22C55E',
          tags: ['ok'],
          position2D: { x: 10, y: 20 },
          createdAt: now,
          updatedAt: now,
          syncStatus: 'dirty',
        },
        {
          id: 'n2',
          title: 'Deleted',
          color: '#EF4444',
          tags: [],
          position2D: { x: 0, y: 0 },
          createdAt: now,
          updatedAt: now,
          syncStatus: 'deleted',
        },
      ],
      [],
      [],
    );

    const parsedObj = JSON.parse(json) as { app: string };
    expect(parsedObj.app).toBe('nodeverse');

    const parsed = parseAndValidateGraphJson(json);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload.nodes).toHaveLength(1);
      expect(parsed.payload.nodes[0].id).toBe('n1');
    }
  });

  it('sanitizes injected colors, NaN coords, self-loops, and dangling groupIds', () => {
    const raw = JSON.stringify({
      groups: [{ id: 'g1', name: 'Valid Group', color: '#abc', collapsed: false }],
      nodes: [
        {
          id: 'n1',
          title: 'Node 1',
          color: 'red;position:fixed',
          groupId: 'g-missing',
          position2D: { x: null, y: 1e12 },
        },
        {
          id: 'n2',
          title: 'Node 2',
          color: '#22c55e',
          groupId: 'g1',
          position2D: { x: 300, y: 400 },
        },
      ],
      edges: [
        { id: 'e-self', sourceId: 'n1', targetId: 'n1', type: 'relation', direction: 'forward' },
        { id: 'e-ok', sourceId: 'n1', targetId: 'n2', type: 'hierarchy', direction: 'both' },
        { id: 'e-bad', sourceId: 'n1', targetId: 'unknown', type: 'relation', direction: 'none' },
      ],
    });

    const parsed = parseAndValidateGraphJson(raw);
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload.groups[0].color).toBe('#AABBCC');
      expect(parsed.payload.nodes[0].color).toMatch(/^#[0-9A-F]{6}$/);
      expect(parsed.payload.nodes[0].groupId).toBeNull();
      expect(parsed.payload.nodes[0].position2D.y).toBe(100_000);
      expect(parsed.payload.nodes[1].groupId).toBe('g1');
      expect(parsed.payload.edges).toHaveLength(1);
      expect(parsed.payload.edges[0].id).toBe('e-ok');
    }
  });

  it('rejects malformed JSON and oversized payloads', () => {
    expect(parseAndValidateGraphJson('{invalid').ok).toBe(false);
    expect(parseAndValidateGraphJson(JSON.stringify({ foo: 1 })).ok).toBe(false);
    const oversized = 'x'.repeat(MAX_IMPORT_BYTES + 1);
    expect(parseAndValidateGraphJson(oversized).ok).toBe(false);
  });

  it('exports SVG, Mermaid, and round-trips Markdown Outline with tags, status, and wikilinks', () => {
    const now = Date.now();
    const nodes = [
      {
        id: 'n1',
        title: 'System Design',
        description: 'Core architecture',
        color: '#38BDF8',
        tags: ['arch'],
        groupId: 'g1',
        position2D: { x: 10, y: 20 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n2',
        title: 'Database',
        description: 'Uses [[Cache]]',
        color: '#22C55E',
        tags: ['db'],
        status: 'done' as const,
        groupId: 'g1',
        position2D: { x: 300, y: 20 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n3',
        title: 'Cache',
        color: '#A855F7',
        tags: [],
        groupId: null,
        position2D: { x: 300, y: 160 },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const edges = [
      {
        id: 'e1',
        sourceId: 'n1',
        targetId: 'n2',
        type: 'hierarchy' as const,
        direction: 'forward' as const,
        updatedAt: now,
      },
      {
        id: 'e2',
        sourceId: 'n2',
        targetId: 'n3',
        label: 'invalidates',
        type: 'relation' as const,
        direction: 'forward' as const,
        updatedAt: now,
      },
    ];
    const groups = [
      {
        id: 'g1',
        name: 'Backend',
        color: '#38BDF8',
        collapsed: false,
        position2D: { x: 0, y: 0 },
        dimensions2D: { width: 560, height: 180 },
        updatedAt: now,
      },
    ];

    const svg = buildExportSvg(nodes, edges, groups, { theme: 'dark', title: 'Test Board' });
    expect(svg).toContain('<svg');
    expect(svg).toContain('System Design');
    expect(svg).toContain('Backend');

    const mermaid = buildExportMermaid(nodes, edges, groups);
    expect(mermaid).toContain('flowchart LR');
    expect(mermaid).toContain('subgraph grp_g1');
    expect(mermaid).toContain('-.->|"invalidates"|');

    const md = buildExportMarkdown(nodes, edges, groups, 'My Map');
    expect(md).toContain('# My Map');
    expect(md).toContain('[x] Database #db');

    const mdParsed = parseMarkdownOutlineToGraph(
      `# Root #core\n## Branch A\n- [x] Done Task #done\n  > Links to [[Branch B]]\n## Branch B`,
    );
    expect(mdParsed.ok).toBe(true);
    if (mdParsed.ok) {
      expect(mdParsed.payload.nodes.length).toBe(4);
      expect(mdParsed.payload.nodes.some((n) => n.status === 'done')).toBe(true);
      expect(mdParsed.payload.edges.some((e) => e.type === 'relation')).toBe(true);
    }
  });

  it('supports Vietnamese Unicode tags, in-progress [-], relation labels without polluting description, emoji [[wikilinks]], fenced Mermaid, and upgraded SVG', () => {
    const now = Date.now();
    const nodes = [
      {
        id: 'n1',
        title: 'Hệ thống lõi',
        color: '#38BDF8',
        tags: ['tiếng_việt', 'kiến_thức'],
        status: 'in-progress' as const,
        groupId: null,
        position2D: { x: 0, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n2',
        title: '🚀 Đích đến',
        description: 'Child note',
        color: '#22C55E',
        tags: ['ý-tưởng'],
        groupId: null,
        collapsed: true,
        position2D: { x: 300, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n3',
        title: 'Ẩn theo nhánh thu gọn',
        color: '#A855F7',
        tags: [],
        groupId: null,
        position2D: { x: 600, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n4',
        title: 'Trong nhóm thu gọn',
        color: '#F59E0B',
        tags: [],
        groupId: 'g-collapsed',
        position2D: { x: 300, y: 200 },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const edges = [
      {
        id: 'e-rel',
        sourceId: 'n1',
        targetId: 'n2',
        label: 'kết nối',
        type: 'relation' as const,
        direction: 'forward' as const,
        updatedAt: now,
      },
      {
        id: 'e-sub',
        sourceId: 'n2',
        targetId: 'n3',
        type: 'hierarchy' as const,
        direction: 'forward' as const,
        updatedAt: now,
      },
    ];
    const groups = [
      {
        id: 'g-collapsed',
        name: 'Nhóm đóng',
        color: '#F59E0B',
        collapsed: true,
        position2D: { x: 280, y: 180 },
        dimensions2D: { width: 400, height: 300 },
        updatedAt: now,
      },
    ];

    const md = buildExportMarkdown(nodes, edges, groups, 'VN Board');
    expect(md).toContain('[-] Hệ thống lõi #tiếng_việt #kiến_thức');
    expect(md).toContain('→ kết nối: [[🚀 Đích đến]]');

    const mdParsed = parseMarkdownOutlineToGraph(md);
    expect(mdParsed.ok).toBe(true);
    if (mdParsed.ok) {
      const coreNode = mdParsed.payload.nodes.find((n) => n.title === 'Hệ thống lõi');
      expect(coreNode?.status).toBe('in-progress');
      expect(coreNode?.tags).toEqual(['tiếng_việt', 'kiến_thức']);
      expect(coreNode?.description).not.toContain('→');

      const ideaNode = mdParsed.payload.nodes.find((n) => n.title.includes('Đích đến'));
      expect(ideaNode?.tags).toContain('ý-tưởng');

      const relEdge = mdParsed.payload.edges.find(
        (e) => e.type === 'relation' && e.label === 'kết nối',
      );
      expect(relEdge).toBeDefined();
    }

    // Emoji-stripped [[Wikilink]] resolution
    const emojiLinkParsed = parseMarkdownOutlineToGraph(
      '# Root\n## 🚀 Đích đến\n## Nguồn\n  > Tham chiếu [[Đích đến]]',
    );
    expect(emojiLinkParsed.ok).toBe(true);
    if (emojiLinkParsed.ok) {
      expect(emojiLinkParsed.payload.edges.some((e) => e.type === 'relation')).toBe(true);
    }

    // Fenced Mermaid
    const fencedMmd = parseMermaidToGraph('```mermaid\nmindmap\n  Root\n    Branch A\n```');
    expect(fencedMmd.ok).toBe(true);
    if (fencedMmd.ok) {
      expect(fencedMmd.payload.nodes).toHaveLength(2);
    }

    // Upgraded SVG: arrowheads, collapsed subtree hiding, collapsed group compaction
    const svg = buildExportSvg(nodes, edges, groups, { theme: 'dark' });
    expect(svg).toContain('<marker id="nv-arrow-end-');
    expect(svg).toContain('marker-end="url(#nv-arrow-end-');
    expect(svg).not.toContain('Ẩn theo nhánh thu gọn');
    expect(svg).not.toContain('Trong nhóm thu gọn');
    expect(svg).toContain('Nhóm đóng (1)');
  });
});
