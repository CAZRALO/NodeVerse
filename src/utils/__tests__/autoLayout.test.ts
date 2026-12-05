import { describe, expect, it } from 'vitest';
import { computeDagreLayout, computeGroupBounds } from '../autoLayout';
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
});
