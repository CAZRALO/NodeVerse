export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_NODES = 5000;
export const MAX_COORDINATE_ABS = 100_000;

const HEX6_RE = /^#[0-9a-f]{6}$/i;
const HEX3_RE = /^#([0-9a-f]{3})$/i;

/**
 * Sanitizes any color input to a safe `#RRGGBB` hex string so CSS hex-alpha
 * concatenation (`${color}55`) and `<input type="color">` never receive invalid or injected values.
 */
export function sanitizeHexColor(value: unknown, fallback = '#38BDF8'): string {
  const safeFallback = HEX6_RE.test(fallback) ? fallback.toUpperCase() : '#38BDF8';
  if (typeof value !== 'string') return safeFallback;

  const trimmed = value.trim();
  if (HEX6_RE.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  const m3 = trimmed.match(HEX3_RE);
  if (m3) {
    const [r, g, b] = m3[1].split('');
    return `#${r}${r}${g}${g}${b}${b}`.toUpperCase();
  }

  return safeFallback;
}

/**
 * Ensures numeric coordinates are finite and bounded within [-100_000, 100_000].
 */
export function sanitizeCoordinate(value: unknown, fallback = 0): number {
  const safeFallback = Number.isFinite(fallback) ? fallback : 0;
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    return Math.round(safeFallback);
  }
  const clamped = Math.max(-MAX_COORDINATE_ABS, Math.min(MAX_COORDINATE_ABS, value));
  return Math.round(clamped);
}

/**
 * Validates a remote cloud/API URL: must be `https:` or local dev `http://localhost` / `http://127.0.0.1`.
 */
export function isValidHttpsOrLocalUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:') return Boolean(parsed.hostname);
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

/**
 * Validates a Supabase project URL (alias of `isValidHttpsOrLocalUrl`).
 */
export function isValidSupabaseUrl(rawUrl: string): boolean {
  return isValidHttpsOrLocalUrl(rawUrl);
}
