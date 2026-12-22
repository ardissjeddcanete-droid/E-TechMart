import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

// The verification build may authenticate existing accounts and read the store, but cannot submit changes.
export const readOnlyPreview = import.meta.env.VITE_READ_ONLY_PREVIEW === 'true';
export function previewFetch(input, init) {
  const url = new URL(typeof input === 'string' ? input : input.url || input);
  const method = (init?.method || input.method || 'GET').toUpperCase();
  const sessionRequest =
    method === 'POST' &&
    (url.pathname === '/auth/v1/logout' ||
      (url.pathname === '/auth/v1/token' &&
        ['password', 'refresh_token'].includes(url.searchParams.get('grant_type'))));
  if (!['GET', 'HEAD'].includes(method) && !sessionRequest) {
    return Promise.reject(new Error('Read-only preview: changes are disabled.'));
  }
  return fetch(input, init);
}

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, readOnlyPreview ? { global: { fetch: previewFetch } } : {})
  : null;
