import { describe, expect, it } from 'vitest';
import { computeDagreLayout, computeGroupBounds, estimateNodeDimensions } from '../autoLayout';
import type { EdgeData, GroupData, NodeData } from '../../types/graph';

const makeNode = (id: string, x: number, y: number, groupId: string | null = null): NodeData => ({
  id,
  title: id,
  color: '#38BDF8',
  tags: [],
  groupId,
  position2D: { x, y },
  createdAt: 1,
  updatedAt: 1,
});

describe('autoLayout utilities', () => {
  it('lays out hierarchy edges left-to-right and top-to-bottom cleanly', () => {
    const nodes = [makeNode('root', 0, 0), makeNode('c1', 0, 0), makeNode('c2', 0, 0)];
    const edges: EdgeData[] = [
      { id: 'e1', sourceId: 'root', targetId: 'c1', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
      { id: 'e2', sourceId: 'root', targetId: 'c2', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
    ];

    const lr = computeDagreLayout(nodes, edges, [], 'LR');
    expect(lr.nodePositions.get('c1')!.x).toBeGreaterThan(lr.nodePositions.get('root')!.x);

    const tb = computeDagreLayout(nodes, edges, [], 'TB');
    expect(tb.nodePositions.get('c1')!.y).toBeGreaterThan(tb.nodePositions.get('root')!.y);
  });

  it('computes group bounding box around member nodes and handles empty groups', () => {
    const group: GroupData = {
      id: 'g1',
      name: 'Group 1',
      color: '#38BDF8',
      collapsed: false,
      updatedAt: 1,
    };
    const members = [makeNode('a', 100, 100, 'g1'), makeNode('b', 400, 260, 'g1')];
    const bounds = computeGroupBounds(group, members);
    expect(bounds.position2D!.x).toBeLessThan(100);
    expect(bounds.position2D!.y).toBeLessThan(100);
    expect(bounds.dimensions2D!.width).toBeGreaterThan(300);
    expect(bounds.dimensions2D!.height).toBeGreaterThan(160);

    const emptyBounds = computeGroupBounds(group, []);
    expect(emptyBounds.dimensions2D!.width).toBe(280);
  });

  it('splits primary branches on both sides in BALANCED mode and respects custom nodeSizes', () => {
    const nodes = [
      makeNode('root', 0, 0),
      makeNode('b1', 0, 0),
      makeNode('b2', 0, 0),
      makeNode('b3', 0, 0),
      makeNode('b4', 0, 0),
    ];
    const edges: EdgeData[] = [
      { id: 'e1', sourceId: 'root', targetId: 'b1', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
      { id: 'e2', sourceId: 'root', targetId: 'b2', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
      { id: 'e3', sourceId: 'root', targetId: 'b3', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
      { id: 'e4', sourceId: 'root', targetId: 'b4', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
    ];

    const bal = computeDagreLayout(nodes, edges, [], 'BALANCED');
    const rootX = bal.nodePositions.get('root')!.x;
    const childXs = ['b1', 'b2', 'b3', 'b4'].map((id) => bal.nodePositions.get(id)!.x);
    expect(childXs.some((x) => x > rootX)).toBe(true);
    expect(childXs.some((x) => x < rootX)).toBe(true);

    // Tall node sizes must prevent vertical overlap
    const tallNodes = [makeNode('r', 0, 0), makeNode('t1', 0, 0), makeNode('t2', 0, 0)];
    const tallEdges: EdgeData[] = [
      { id: 'te1', sourceId: 'r', targetId: 't1', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
      { id: 'te2', sourceId: 'r', targetId: 't2', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
    ];
    const sizes = new Map([
      ['t1', { width: 220, height: 220 }],
      ['t2', { width: 220, height: 220 }],
    ]);
    const laidOut = computeDagreLayout(tallNodes, tallEdges, [], 'LR', sizes);
    const y1 = laidOut.nodePositions.get('t1')!.y;
    const y2 = laidOut.nodePositions.get('t2')!.y;
    expect(Math.abs(y2 - y1)).toBeGreaterThanOrEqual(220);

    const tallGroup: GroupData = {
      id: 'g-tall',
      name: 'Tall Group',
      color: '#38BDF8',
      collapsed: false,
      updatedAt: 1,
    };
    const positioned = tallNodes.slice(1).map((n) => ({
      ...n,
      position2D: laidOut.nodePositions.get(n.id)!,
    }));
    const gBounds = computeGroupBounds(tallGroup, positioned, sizes);
    expect(gBounds.dimensions2D!.height).toBeGreaterThan(440);
  });

  it('scales estimated node widths to title length and keeps grouped branches on the same side in BALANCED mode', () => {
    const shortDim = estimateNodeDimensions({ ...makeNode('s', 0, 0), title: 'OK' });
    const longDim = estimateNodeDimensions({
      ...makeNode('l', 0, 0),
      title: 'Comprehensive Knowledge Graph Architecture Overview',
    });
    expect(shortDim.width).toBeLessThan(longDim.width);
    expect(shortDim.width).toBeGreaterThanOrEqual(116);
    expect(longDim.width).toBeLessThanOrEqual(252);

    const nodes = [
      makeNode('root', 0, 0),
      makeNode('g1a', 0, 0, 'grp1'),
      makeNode('g1b', 0, 0, 'grp1'),
      makeNode('other', 0, 0),
    ];
    const edges: EdgeData[] = [
      { id: 'e1', sourceId: 'root', targetId: 'g1a', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
      { id: 'e2', sourceId: 'root', targetId: 'g1b', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
      { id: 'e3', sourceId: 'root', targetId: 'other', type: 'hierarchy', direction: 'forward', updatedAt: 1 },
    ];
    const groups: GroupData[] = [
      { id: 'grp1', name: 'Cluster', color: '#38BDF8', collapsed: false, updatedAt: 1 },
    ];
    const bal = computeDagreLayout(nodes, edges, groups, 'BALANCED');
    const rx = bal.nodePositions.get('root')!.x;
    const x1 = bal.nodePositions.get('g1a')!.x;
    const x2 = bal.nodePositions.get('g1b')!.x;
    // Same-group children stay on the same side of root
    expect(x1 > rx).toBe(x2 > rx);
  });
});
