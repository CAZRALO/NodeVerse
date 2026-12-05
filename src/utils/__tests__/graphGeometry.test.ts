import { describe, expect, it } from 'vitest';
import type { EdgeData, NodeData } from '../../types/graph';
import {
  buildHierarchyOutlineTree,
  compute3DGroupSpheres,
  computeNodeConnections,
  computeNodeHierarchyMeta,
  computeSmartHandles,
  extractWikilinkTitles,
  findNextTreeNavigationNode,
  pointInPolygon,
  stripMarkdownExcerpt,
} from '../graphGeometry';

describe('graphGeometry utilities', () => {
  it('checks point-in-polygon accurately', () => {
    const square = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
      { x: 0, y: 100 },
    ];
    expect(pointInPolygon({ x: 50, y: 50 }, square)).toBe(true);
    expect(pointInPolygon({ x: 150, y: 50 }, square)).toBe(false);
    expect(pointInPolygon({ x: 10, y: 10 }, [{ x: 0, y: 0 }, { x: 10, y: 10 }])).toBe(false);
  });

  it('selects smart edge handles across all 4 quadrants', () => {
    expect(computeSmartHandles({ x: 0, y: 0 }, { x: 300, y: 40 })).toEqual({
      sourceHandle: 'right',
      targetHandle: 'left',
    });
    expect(computeSmartHandles({ x: 300, y: 0 }, { x: 0, y: 40 })).toEqual({
      sourceHandle: 'left',
      targetHandle: 'right',
    });
    expect(computeSmartHandles({ x: 0, y: 0 }, { x: 20, y: 200 })).toEqual({
      sourceHandle: 'bottom',
      targetHandle: 'top',
    });
    expect(computeSmartHandles({ x: 0, y: 200 }, { x: 20, y: 0 })).toEqual({
      sourceHandle: 'top',
      targetHandle: 'bottom',
    });
  });

  it('computes hierarchy root, depth, childCount, and guards against cycles', () => {
    const nodes = [
      { id: 'root' },
      { id: 'branch1' },
      { id: 'leaf1' },
      { id: 'isolated' },
      { id: 'cycA' },
      { id: 'cycB' },
    ];
    const edges = [
      { sourceId: 'root', targetId: 'branch1', type: 'hierarchy' as const },
      { sourceId: 'branch1', targetId: 'leaf1', type: 'hierarchy' as const },
      { sourceId: 'root', targetId: 'leaf1', type: 'relation' as const },
      { sourceId: 'cycA', targetId: 'cycB', type: 'hierarchy' as const },
      { sourceId: 'cycB', targetId: 'cycA', type: 'hierarchy' as const },
    ];

    const meta = computeNodeHierarchyMeta(nodes, edges);
    expect(meta.get('root')).toEqual({
      isRoot: true,
      depth: 0,
      childCount: 1,
      connectionCount: 2,
    });
    expect(meta.get('branch1')).toEqual({
      isRoot: false,
      depth: 1,
      childCount: 1,
      connectionCount: 2,
    });
    expect(meta.get('leaf1')).toEqual({
      isRoot: false,
      depth: 2,
      childCount: 0,
      connectionCount: 2,
    });
    expect(meta.get('isolated')).toEqual({
      isRoot: false,
      depth: 1,
      childCount: 0,
      connectionCount: 0,
    });
    expect(meta.get('cycA')).toEqual({
      isRoot: false,
      depth: 1,
      childCount: 1,
      connectionCount: 2,
    });
  });

  it('strips markdown formatting cleanly into a readable excerpt', () => {
    const md = `# Roadmap\n- **Launch** [NodeVerse](https://example.com) with \`WebGL\` & *smooth* curves.`;
    expect(stripMarkdownExcerpt(md, 200)).toBe(
      'Roadmap Launch NodeVerse with WebGL & smooth curves.',
    );
    expect(stripMarkdownExcerpt(md, 22)).toBe('Roadmap Launch NodeVe…');
    expect(stripMarkdownExcerpt('', 40)).toBe('');
  });

  it('computes 3D group bounding spheres and skips unpositioned nodes', () => {
    const nodes = [
      { id: 'a', groupId: 'g1', x: 0, y: 0, z: 0 },
      { id: 'b', groupId: 'g1', x: 60, y: 0, z: 0 },
      { id: 'c', groupId: 'g1' },
      { id: 'd', groupId: 'g2', x: 10, y: 20, z: -10 },
    ];
    const groups = [
      { id: 'g1', color: '#38BDF8', name: 'Core' },
      { id: 'g2', color: '#22C55E', name: 'Solo' },
      { id: 'g3', color: '#A855F7', name: 'Empty' },
    ];

    const spheres = compute3DGroupSpheres(nodes, groups);
    expect(spheres).toHaveLength(2);
    expect(spheres[0]).toEqual({
      groupId: 'g1',
      color: '#38BDF8',
      name: 'Core',
      x: 30,
      y: 0,
      z: 0,
      radius: 48,
      count: 2,
    });
    expect(spheres[1].radius).toBe(24);
    expect(spheres[1].count).toBe(1);
  });

  it('extracts [[wikilinks]], computes backlinks/connections, and builds hierarchy outline tree', () => {
    expect(extractWikilinkTitles('See [[Core Idea]] and [[core idea]] and [[Plan|Alias]]')).toEqual([
      'Core Idea',
      'Plan',
    ]);

    const nodes: NodeData[] = [
      {
        id: 'n1',
        boardId: 'b1',
        title: 'Core Idea',
        description: 'Links to [[Branch A]] and [[Missing Note]]',
        color: '#38BDF8',
        tags: ['root'],
        groupId: null,
        position2D: { x: 0, y: 0 },
        updatedAt: 1,
      },
      {
        id: 'n2',
        boardId: 'b1',
        title: 'Branch A',
        description: 'Back reference to [[Core Idea]]',
        color: '#22C55E',
        tags: [],
        groupId: null,
        position2D: { x: 250, y: -50 },
        updatedAt: 1,
      },
      {
        id: 'n3',
        boardId: 'b1',
        title: 'Branch B',
        description: 'Also cites [[core idea]]',
        color: '#A855F7',
        tags: [],
        groupId: null,
        position2D: { x: 250, y: 120 },
        updatedAt: 1,
      },
      {
        id: 'n4',
        boardId: 'b1',
        title: 'Loose Note',
        description: '',
        color: '#F59E0B',
        tags: [],
        groupId: null,
        position2D: { x: 0, y: 300 },
        updatedAt: 1,
      },
    ];
    const edges: EdgeData[] = [
      {
        id: 'e1',
        boardId: 'b1',
        sourceId: 'n1',
        targetId: 'n2',
        type: 'hierarchy',
        direction: 'forward',
        color: '#22C55E',
        updatedAt: 1,
      },
      {
        id: 'e2',
        boardId: 'b1',
        sourceId: 'n1',
        targetId: 'n3',
        type: 'hierarchy',
        direction: 'forward',
        color: '#A855F7',
        updatedAt: 1,
      },
      {
        id: 'e3',
        boardId: 'b1',
        sourceId: 'n3',
        targetId: 'n2',
        type: 'relation',
        label: 'supports',
        direction: 'forward',
        color: '#A855F7',
        updatedAt: 1,
      },
    ];

    const conn = computeNodeConnections('n1', nodes, edges);
    expect(conn.outgoing.map((o) => o.node.id)).toEqual(['n2', 'n3']);
    expect(conn.incoming).toHaveLength(0);
    expect(conn.wikilinkBacklinks.map((b) => b.id)).toEqual(['n2', 'n3']);
    expect(conn.wikilinkTargets).toEqual([
      { title: 'Branch A', node: nodes[1] },
      { title: 'Missing Note', node: undefined },
    ]);

    const outline = buildHierarchyOutlineTree(nodes, edges);
    expect(outline.map((item) => [item.node.id, item.depth, item.isDisconnected])).toEqual([
      ['n1', 0, false],
      ['n2', 1, false],
      ['n3', 1, false],
      ['n4', 0, true],
    ]);
  });

  it('keeps hierarchy handles consistent along layout axis and navigates tree with arrow keys', () => {
    // Tall vertical offset from parent to child in LR/BALANCED still connects horizontally
    expect(
      computeSmartHandles(
        { x: 0, y: 0 },
        { x: 240, y: 400 },
        { edgeType: 'hierarchy', layoutDirection: 'BALANCED' },
      ),
    ).toEqual({ sourceHandle: 'right', targetHandle: 'left' });

    expect(
      computeSmartHandles(
        { x: 400, y: 0 },
        { x: 100, y: 350 },
        { edgeType: 'hierarchy', layoutDirection: 'BALANCED' },
      ),
    ).toEqual({ sourceHandle: 'left', targetHandle: 'right' });

    expect(
      computeSmartHandles(
        { x: 0, y: 0 },
        { x: 350, y: 140 },
        { edgeType: 'hierarchy', layoutDirection: 'TB' },
      ),
    ).toEqual({ sourceHandle: 'bottom', targetHandle: 'top' });

    const treeNodes = [
      { id: 'root', position2D: { x: 500, y: 300 } },
      { id: 'r1', position2D: { x: 800, y: 200 } },
      { id: 'r2', position2D: { x: 800, y: 400 } },
      { id: 'r1a', position2D: { x: 1100, y: 200 } },
      { id: 'l1', position2D: { x: 200, y: 300 } },
    ];
    const treeEdges: Array<{ sourceId: string; targetId: string; type: 'hierarchy' | 'relation' }> = [
      { sourceId: 'root', targetId: 'r1', type: 'hierarchy' },
      { sourceId: 'root', targetId: 'r2', type: 'hierarchy' },
      { sourceId: 'r1', targetId: 'r1a', type: 'hierarchy' },
      { sourceId: 'root', targetId: 'l1', type: 'hierarchy' },
    ];

    // Root -> right/left children, child -> parent, sibling stepping, and spatial fallback
    expect(findNextTreeNavigationNode('root', 'ArrowRight', treeNodes, treeEdges)).toBe('r1');
    expect(findNextTreeNavigationNode('root', 'ArrowLeft', treeNodes, treeEdges)).toBe('l1');
    expect(findNextTreeNavigationNode('r1', 'ArrowLeft', treeNodes, treeEdges)).toBe('root');
    expect(findNextTreeNavigationNode('r1', 'ArrowRight', treeNodes, treeEdges)).toBe('r1a');
    expect(findNextTreeNavigationNode('r1', 'ArrowDown', treeNodes, treeEdges)).toBe('r2');
    expect(findNextTreeNavigationNode('r2', 'ArrowUp', treeNodes, treeEdges)).toBe('r1');
    expect(findNextTreeNavigationNode('l1', 'ArrowRight', treeNodes, treeEdges)).toBe('root');
  });
});
