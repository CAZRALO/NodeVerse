import { describe, expect, it } from 'vitest';
import type { BoardData, EdgeData, NodeData } from '../../types/graph';
import {
  askGraphQuestion,
  discoverHiddenRelations,
  expandNodeIdeas,
  generateGraphFromText,
} from '../aiService';
import {
  computeCrossBoardBridges,
  computeHiddenBySubtreeCollapse,
  computePresentationOrder,
} from '../graphGeometry';

describe('AI Service (local heuristic engine) & Graph Upgrades', () => {
  it('generates structured graph from plain text and markdown outlines', async () => {
    const res = await generateGraphFromText(
      'Architecture Overview. Microservices communicate via event bus. Database handles persistence and caching.',
      { locale: 'en' },
    );
    expect(res.nodes.length).toBeGreaterThanOrEqual(2);
    expect(res.edges.some((e) => e.type === 'hierarchy')).toBe(true);
  });

  it('expands node ideas, discovers hidden relations, and answers graph questions', async () => {
    const now = Date.now();
    const nodes: NodeData[] = [
      {
        id: 'n1',
        title: 'Frontend React',
        description: 'UI components with state management and caching',
        color: '#38BDF8',
        tags: ['performance', 'ui'],
        position2D: { x: 0, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'n2',
        title: 'API Gateway',
        description: 'Routing and response caching layer',
        color: '#22C55E',
        tags: ['performance', 'backend'],
        position2D: { x: 300, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const edges: EdgeData[] = [];

    const ideas = await expandNodeIdeas(nodes[0], nodes, 'brainstorm', 'en');
    expect(ideas).toHaveLength(4);

    const hidden = await discoverHiddenRelations(nodes, edges, 'en');
    expect(hidden.length).toBeGreaterThanOrEqual(1);
    expect(hidden[0].sourceId).toBe('n1');
    expect(hidden[0].targetId).toBe('n2');

    const qa = await askGraphQuestion('Where is caching handled?', nodes, edges, 'en');
    expect(qa.citedNodeIds.length).toBeGreaterThanOrEqual(1);
    expect(qa.answer).toContain('Frontend React');
  });

  it('computes hidden descendants on subtree collapse, presentation order, and cross-board bridges', () => {
    const now = Date.now();
    const nodes: NodeData[] = [
      {
        id: 'root',
        boardId: 'b1',
        title: 'Root',
        collapsed: true,
        color: '#38BDF8',
        tags: ['ai'],
        position2D: { x: 0, y: 100 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'child',
        boardId: 'b1',
        title: 'Child',
        color: '#38BDF8',
        tags: [],
        position2D: { x: 250, y: 100 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'grandchild',
        boardId: 'b1',
        title: 'Grandchild',
        color: '#38BDF8',
        tags: [],
        position2D: { x: 500, y: 100 },
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'other',
        boardId: 'b2',
        title: 'Other Board Node',
        description: 'References [[Root]]',
        color: '#22C55E',
        tags: ['ai'],
        position2D: { x: 0, y: 0 },
        createdAt: now,
        updatedAt: now,
      },
    ];
    const edges: EdgeData[] = [
      {
        id: 'e1',
        boardId: 'b1',
        sourceId: 'root',
        targetId: 'child',
        type: 'hierarchy',
        direction: 'forward',
        updatedAt: now,
      },
      {
        id: 'e2',
        boardId: 'b1',
        sourceId: 'child',
        targetId: 'grandchild',
        type: 'hierarchy',
        direction: 'forward',
        updatedAt: now,
      },
    ];

    const collapsed = computeHiddenBySubtreeCollapse(nodes.slice(0, 3), edges);
    expect(collapsed.hiddenNodeIds.has('child')).toBe(true);
    expect(collapsed.hiddenNodeIds.has('grandchild')).toBe(true);
    expect(collapsed.hiddenCounts.get('root')).toBe(2);

    const order = computePresentationOrder(nodes.slice(0, 3), edges);
    expect(order).toEqual(['root', 'child', 'grandchild']);

    const boards: BoardData[] = [
      { id: 'b1', name: 'B1', color: '#38BDF8', createdAt: now, updatedAt: now },
      { id: 'b2', name: 'B2', color: '#22C55E', createdAt: now, updatedAt: now },
    ];
    const bridges = computeCrossBoardBridges(boards, nodes);
    expect(bridges).toHaveLength(1);
    expect(bridges[0].sourceNodeId).toBe('other');
    expect(bridges[0].targetNodeId).toBe('root');
  });
});
