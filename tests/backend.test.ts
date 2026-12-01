import { describe, expect, it } from 'vitest';
import { normalizeSupabaseUrl } from '../src/lib/backend';

describe('normalizeSupabaseUrl', () => {
  it('keeps a bare project URL', () => {
    expect(normalizeSupabaseUrl('https://abcdefghijklmnopqrst.supabase.co')).toBe('https://abcdefghijklmnopqrst.supabase.co');
  });
  it('drops paths, trailing slashes and spaces', () => {
    expect(normalizeSupabaseUrl(' https://abcdefghijklmnopqrst.supabase.co/rest/v1/ ')).toBe('https://abcdefghijklmnopqrst.supabase.co');
    expect(normalizeSupabaseUrl('https://abcdefghijklmnopqrst.supabase.co/')).toBe('https://abcdefghijklmnopqrst.supabase.co');
  });
  it('adds https when missing', () => {
    expect(normalizeSupabaseUrl('abcdefghijklmnopqrst.supabase.co')).toBe('https://abcdefghijklmnopqrst.supabase.co');
  });
  it('builds the URL from a bare project id', () => {
    expect(normalizeSupabaseUrl('abcdefghijklmnopqrst')).toBe('https://abcdefghijklmnopqrst.supabase.co');
  });
  it('returns undefined when unset', () => {
    expect(normalizeSupabaseUrl(undefined)).toBeUndefined();
    expect(normalizeSupabaseUrl('  ')).toBeUndefined();
  });
});
