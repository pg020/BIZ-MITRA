// Emerald & Ivory (light, default) and a deep-emerald dark variant. Applied before first paint
// by the tiny inline script in index.html; this module owns the toggle after that.
const KEY = 'bm.theme';
export function getTheme() {
  let saved = null;
  try { saved = localStorage.getItem(KEY); } catch { /* storage blocked */ }
  return saved === 'dark' ? 'dark' : 'light';   // Emerald & Ivory is the brand look; dark is opt-in
}
export function applyTheme(theme = getTheme()) {
  document.documentElement.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', theme === 'light' ? '#064E3B' : '#052E22');
}
export function setTheme(theme) {
  try { localStorage.setItem(KEY, theme); } catch { /* ignore */ }
  const go = () => applyTheme(theme);
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (document.startViewTransition && !calm) { const vt = document.startViewTransition(go); [vt.ready, vt.finished, vt.updateCallbackDone].forEach((p) => p?.catch?.(() => {})); } else go();
  window.dispatchEvent(new CustomEvent('themechange', { detail: theme }));
}
export const toggleTheme = () => setTheme(getTheme() === 'dark' ? 'light' : 'dark');
applyTheme();
