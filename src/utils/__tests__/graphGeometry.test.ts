import { describe, expect, it } from 'vitest';
import {
  compute3DGroupSpheres,
  computeNodeHierarchyMeta,
  computeSmartHandles,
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
});
