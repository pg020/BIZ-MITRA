// Supabase Auth wrapper. Tokens live ONLY in the Supabase client's own storage.
// Pinned CDN build (no bundler). Nothing here ever logs a token.
import { API_BASE } from './config.js';

export const SUPABASE_CDN = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm';

let client = null;

export async function fetchMeta() {
  const res = await fetch(`${API_BASE}/api/meta`, { headers: { Accept: 'application/json' } });
  if (!res.ok) throw new Error(`meta ${res.status}`);
  return res.json();
}

// detectSessionInUrl is true ONLY on auth-callback.html.
export async function createSupabase(meta, { detectSessionInUrl = false } = {}) {
  const { createClient } = await import(SUPABASE_CDN);
  return createClient(meta.supabaseUrl, meta.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl, flowType: 'pkce' },
  });
}

export async function initAuth(meta) {
  if (!meta.authConfigured || !meta.supabaseUrl || !meta.supabaseAnonKey) { client = null; return null; }
  client = await createSupabase(meta, { detectSessionInUrl: false });
  return client;
}
export const authReady = () => !!client;

export async function getSession() {
  if (!client) return null;
  const { data } = await client.auth.getSession();
  return data.session || null;
}
export async function getAccessToken() {
  const s = await getSession();
  return s ? s.access_token : null;
}
export function onAuthChange(cb) {
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((event, session) => cb(event, session));
  return () => data.subscription.unsubscribe();
}
export async function sendEmailCode(email) {
  const { error } = await client.auth.signInWithOtp({ email, options: { shouldCreateUser: true } });
  if (error) throw error;
}
export async function verifyEmailCode(email, token) {
  const { data, error } = await client.auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
  return data.session;
}
export async function signInWithGoogle() {
  const redirectTo = new URL('auth-callback.html', location.href).href;
  const { error } = await client.auth.signInWithOAuth({ provider: 'google', options: { redirectTo } });
  if (error) throw error;
}
export async function signOut() {
  if (!client) return;
  try { await client.auth.signOut(); } catch { /* still clear locally below */ }
  try { await client.auth.signOut({ scope: 'local' }); } catch { /* ignore */ }
}
