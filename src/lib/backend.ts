import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/**
 * Supabase wants the bare project address, e.g. https://abcd.supabase.co.
 * Settings pages also show longer forms (".../rest/v1/", a trailing slash) or just the
 * project id; any extra path makes Supabase answer "Invalid path specified in request URL".
 */
export function normalizeSupabaseUrl(raw: string | undefined): string | undefined {
  const v = raw?.trim();
  if (!v) return undefined;
  if (/^[a-z0-9]{20}$/i.test(v)) return `https://${v.toLowerCase()}.supabase.co`;
  try {
    return new URL(v.includes('://') ? v : `https://${v}`).origin;
  } catch {
    return v;
  }
}

const url = normalizeSupabaseUrl(import.meta.env.VITE_SUPABASE_URL as string | undefined);
const anonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

/** Null when the app was built without Supabase settings; the app then runs in demo mode. */
export const supabase: SupabaseClient | null = url && anonKey ? createClient(url, anonKey) : null;
