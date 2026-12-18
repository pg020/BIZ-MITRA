// Tiny shared state + helpers. Kept separate from app.js so views never import app.js (no cycles).
export const state = {
  meta: null,          // GET /api/meta
  session: null,       // Supabase session (kept by the Supabase client; we only read it)
  guest: false,        // looking around without an account (this tab only)
  pendingAsk: null,    // a spoken question waiting for the Biz AI page
  profile: null,       // founder profile from POST /api/auth/session or GET /api/profile
  flash: null,         // one-shot message for the next welcome screen (e.g. session expired)
  cache: { projects: null, projectById: new Map() },
  dirtyGuards: new Set(), // fns returning true while a view holds unsaved edits
  hooks: {},           // set by app.js: afterSignIn, signOut, refreshChrome, routeAgain
};

export function navigate(hash) {
  if (location.hash === hash) { state.hooks.routeAgain?.(); return; }
  location.hash = hash;
}
// Change the URL without triggering the router (used for tab switches inside a page).
export function replaceHash(hash) {
  history.replaceState(null, '', hash);
}
export function isDirty() {
  for (const g of state.dirtyGuards) { try { if (g()) return true; } catch { /* ignore */ } }
  return false;
}
