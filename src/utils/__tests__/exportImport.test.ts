import { describe, expect, it } from 'vitest';
import { buildExportJson, parseAndValidateGraphJson } from '../exportImport';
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
});
