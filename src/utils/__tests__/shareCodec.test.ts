import { describe, expect, it } from 'vitest';
import {
  decodeSharePayload,
  encodeSharePayload,
  extractIncomingShareFromLocation,
  generateShareCode,
} from '../shareCodec';

describe('shareCodec utilities', () => {
  it('generates unambiguous NV-XXXXXX share codes', () => {
    for (let i = 0; i < 10; i++) {
      expect(generateShareCode()).toMatch(/^NV-[A-Z2-9]{6}$/);
    }
  });

  it('encodes and decodes Unicode Vietnamese mindmap snapshots while sanitizing unsafe colors', async () => {
    const encoded = await encodeSharePayload({
      v: 1,
      code: 'NV-ABC234',
      title: 'Chiến lược Học AI Tiếng Việt',
      authorName: 'NodeVerse Admin',
      authorHandle: 'admin',
      message: 'Xem giúp mình nhánh RAG nhé!',
      permission: 'edit',
      createdAt: 1700000000000,
      snapshot: {
        nodes: [
          {
            id: 'n1',
            title: 'Gốc Tiếng Việt',
            description: 'Ghi chú **Markdown**',
            color: 'javascript:alert(1)',
            tags: ['vi', 'ai'],
            groupId: null,
            position2D: { x: 100, y: 200 },
            createdAt: 1700000000000,
            updatedAt: 1700000000000,
          },
        ],
        edges: [],
        groups: [],
      },
    });

    const decoded = await decodeSharePayload(encoded);
    expect(decoded.ok).toBe(true);
    if (!decoded.ok) return;

    expect(decoded.envelope.title).toBe('Chiến lược Học AI Tiếng Việt');
    expect(decoded.envelope.permission).toBe('edit');
    expect(decoded.envelope.code).toBe('NV-ABC234');
    expect(decoded.envelope.snapshot.nodes).toHaveLength(1);
    expect(decoded.envelope.snapshot.nodes[0].title).toBe('Gốc Tiếng Việt');
    // Unsafe color must be sanitized to a valid #RRGGBB hex string
    expect(decoded.envelope.snapshot.nodes[0].color).toMatch(/^#[0-9A-F]{6}$/);
  });

  it('rejects corrupted or malformed share tokens safely', async () => {
    const res = await decodeSharePayload('z.not-valid-compressed-data');
    expect(res.ok).toBe(false);
    const empty = await decodeSharePayload('   ');
    expect(empty.ok).toBe(false);
  });

  it('extracts both inline hash shares and code query shares from location', () => {
    expect(
      extractIncomingShareFromLocation({
        hash: '#nv-share=r.eyJ2IjoxfQ',
        search: '',
      }),
    ).toEqual({ kind: 'inline', value: 'r.eyJ2IjoxfQ' });

    expect(
      extractIncomingShareFromLocation({
        hash: '',
        search: '?share=nv-9x2k7p',
      }),
    ).toEqual({ kind: 'code', value: 'NV-9X2K7P' });

    expect(extractIncomingShareFromLocation({ hash: '', search: '' })).toBeNull();
  });
});
