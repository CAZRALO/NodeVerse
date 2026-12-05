import type { PortableShareEnvelope, SharePermission } from '../types/community';
import { parseAndValidateGraphJson } from './exportImport';

export const MAX_SHARE_ENCODED_LENGTH = 120_000;

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates an unambiguous human-readable share code in the form `NV-XXXXXX`.
 */
export function generateShareCode(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < 6; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  return `NV-${code}`;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(b64u: string): Uint8Array {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64u.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function streamTransform(
  input: Uint8Array,
  stream: CompressionStream | DecompressionStream,
): Promise<Uint8Array> {
  const safeCopy = new Uint8Array(new ArrayBuffer(input.byteLength));
  safeCopy.set(input);

  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();

  const writePromise = (async () => {
    await writer.write(safeCopy);
    await writer.close();
  })();

  const readPromise = (async () => {
    const chunks: Uint8Array[] = [];
    let total = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        chunks.push(value);
        total += value.byteLength;
      }
    }
    const out = new Uint8Array(total);
    let offset = 0;
    for (const chunk of chunks) {
      out.set(chunk, offset);
      offset += chunk.byteLength;
    }
    return out;
  })();

  const [, out] = await Promise.all([writePromise, readPromise]);
  return out;
}

export async function encodeSharePayload(envelope: PortableShareEnvelope): Promise<string> {
  const rawJson = JSON.stringify({
    v: 1,
    code: envelope.code,
    title: envelope.title.slice(0, 140),
    authorName: envelope.authorName.slice(0, 80),
    authorHandle: envelope.authorHandle.slice(0, 30),
    message: envelope.message ? envelope.message.slice(0, 400) : undefined,
    permission: envelope.permission,
    createdAt: envelope.createdAt,
    snapshot: {
      nodes: envelope.snapshot.nodes.filter((n) => n.syncStatus !== 'deleted'),
      edges: envelope.snapshot.edges.filter((e) => e.syncStatus !== 'deleted'),
      groups: envelope.snapshot.groups.filter((g) => g.syncStatus !== 'deleted'),
    },
  });

  const utf8 = new TextEncoder().encode(rawJson);
  let encoded = '';

  if (typeof CompressionStream !== 'undefined') {
    try {
      const compressed = await streamTransform(utf8, new CompressionStream('deflate-raw'));
      encoded = `z.${bytesToBase64Url(compressed)}`;
    } catch {
      encoded = `r.${bytesToBase64Url(utf8)}`;
    }
  } else {
    encoded = `r.${bytesToBase64Url(utf8)}`;
  }

  if (encoded.length > MAX_SHARE_ENCODED_LENGTH) {
    throw new Error('Mindmap exceeds the portable URL share size limit.');
  }
  return encoded;
}

export async function decodeSharePayload(
  encoded: string,
): Promise<{ ok: true; envelope: PortableShareEnvelope } | { ok: false; error: string }> {
  const trimmed = encoded.trim();
  if (!trimmed || trimmed.length > MAX_SHARE_ENCODED_LENGTH) {
    return { ok: false, error: 'Share link is empty or exceeds size limit.' };
  }

  let jsonText = '';
  try {
    if (trimmed.startsWith('z.')) {
      if (typeof DecompressionStream === 'undefined') {
        return { ok: false, error: 'Browser cannot decompress portable share link.' };
      }
      const compressed = base64UrlToBytes(trimmed.slice(2));
      const decompressed = await streamTransform(
        compressed,
        new DecompressionStream('deflate-raw'),
      );
      jsonText = new TextDecoder().decode(decompressed);
    } else if (trimmed.startsWith('r.')) {
      const bytes = base64UrlToBytes(trimmed.slice(2));
      jsonText = new TextDecoder().decode(bytes);
    } else {
      const bytes = base64UrlToBytes(trimmed);
      jsonText = new TextDecoder().decode(bytes);
    }
  } catch {
    return { ok: false, error: 'Malformed or corrupted share token.' };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText);
  } catch {
    return { ok: false, error: 'Share token does not contain valid JSON.' };
  }

  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Invalid share payload structure.' };
  }

  const record = parsed as Record<string, unknown>;
  const graphCheck = parseAndValidateGraphJson(JSON.stringify(record.snapshot ?? {}));
  if (!graphCheck.ok) {
    return { ok: false, error: graphCheck.error };
  }

  const permission: SharePermission = record.permission === 'edit' ? 'edit' : 'view';

  return {
    ok: true,
    envelope: {
      v: 1,
      code: typeof record.code === 'string' ? record.code.trim().slice(0, 24) : undefined,
      title:
        typeof record.title === 'string' && record.title.trim()
          ? record.title.trim().slice(0, 140)
          : 'Shared Mindmap',
      authorName:
        typeof record.authorName === 'string' && record.authorName.trim()
          ? record.authorName.trim().slice(0, 80)
          : 'NodeVerse User',
      authorHandle:
        typeof record.authorHandle === 'string' && record.authorHandle.trim()
          ? record.authorHandle.trim().slice(0, 30)
          : 'user',
      message:
        typeof record.message === 'string' && record.message.trim()
          ? record.message.trim().slice(0, 400)
          : undefined,
      permission,
      createdAt:
        typeof record.createdAt === 'number' && Number.isFinite(record.createdAt)
          ? record.createdAt
          : Date.now(),
      snapshot: graphCheck.payload,
    },
  };
}

export function buildShareUrl(value: string, kind: 'inline' | 'code'): string {
  const origin =
    typeof window !== 'undefined' && window.location
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://nodeverse.app/';
  if (kind === 'code') {
    return `${origin}?share=${encodeURIComponent(value)}`;
  }
  return `${origin}#nv-share=${value}`;
}

export function extractIncomingShareFromLocation(loc: {
  search?: string;
  hash?: string;
}): { kind: 'inline' | 'code'; value: string } | null {
  const hash = loc.hash ?? '';
  const hashIdx = hash.indexOf('nv-share=');
  if (hashIdx !== -1) {
    const raw = hash.slice(hashIdx + 'nv-share='.length).split('&')[0];
    if (raw) {
      return { kind: 'inline', value: decodeURIComponent(raw) };
    }
  }

  const search = loc.search ?? '';
  if (search) {
    const params = new URLSearchParams(search);
    const code = params.get('share');
    if (code && code.trim()) {
      return { kind: 'code', value: code.trim().toUpperCase() };
    }
  }

  return null;
}
