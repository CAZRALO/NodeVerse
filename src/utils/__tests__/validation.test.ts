import { describe, expect, it } from 'vitest';
import {
  isValidSupabaseUrl,
  MAX_COORDINATE_ABS,
  sanitizeCoordinate,
  sanitizeHexColor,
} from '../validation';

describe('validation utilities', () => {
  it('sanitizes valid 6-digit and 3-digit hex colors', () => {
    expect(sanitizeHexColor('#22c55e')).toBe('#22C55E');
    expect(sanitizeHexColor(' #0f8 ')).toBe('#00FF88');
  });

  it('rejects CSS injection strings and falls back safely', () => {
    expect(sanitizeHexColor('red; background-image: url(evil)', '#38BDF8')).toBe('#38BDF8');
    expect(sanitizeHexColor('rgb(0,0,0)', '#22C55E')).toBe('#22C55E');
    expect(sanitizeHexColor(null)).toBe('#38BDF8');
  });

  it('bounds finite coordinates and replaces NaN/Infinity with fallback', () => {
    expect(sanitizeCoordinate(123.7)).toBe(124);
    expect(sanitizeCoordinate(Number.NaN, 50)).toBe(50);
    expect(sanitizeCoordinate(Number.POSITIVE_INFINITY, 25)).toBe(25);
    expect(sanitizeCoordinate(999_999)).toBe(MAX_COORDINATE_ABS);
    expect(sanitizeCoordinate(-999_999)).toBe(-MAX_COORDINATE_ABS);
  });

  it('validates Supabase URLs strictly', () => {
    expect(isValidSupabaseUrl('https://abc.supabase.co')).toBe(true);
    expect(isValidSupabaseUrl('http://localhost:54321')).toBe(true);
    expect(isValidSupabaseUrl('http://127.0.0.1:54321')).toBe(true);
    expect(isValidSupabaseUrl('http://example.com')).toBe(false);
    expect(isValidSupabaseUrl('javascript:alert(1)')).toBe(false);
    expect(isValidSupabaseUrl('')).toBe(false);
  });
});
