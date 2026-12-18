// Deleting an account. Needs DELETE /api/profile on the server (see README): only the server can remove the sign-in itself.
import { API_BASE } from './config.js';
import { getAccessToken } from './auth.js';
import { api, ApiError } from './api.js';

/** 'ALL' = data and sign-in are gone, 'DATA' = the data is gone but the sign-in is not, false = the server has no such endpoint. */
export async function deleteAccount() {
  const token = await getAccessToken();
  let res;
  try { res = await fetch(new URL('/api/profile', API_BASE || location.origin), { method: 'DELETE', headers: { Accept: 'application/json', Authorization: `Bearer ${token}` } }); }
  catch { throw new ApiError({ code: 'NETWORK' }); }
  if (res.ok) { const r = await res.json().catch(() => null); return r?.signInRemoved === false ? 'DATA' : 'ALL'; }
  if ([404, 405, 501].includes(res.status)) return false;
  let data = null;
  try { data = await res.json(); } catch { /* no body */ }
  throw new ApiError({ status: res.status, code: data?.code || `HTTP_${res.status}`, message: data?.message || '' });
}

/** Deletes every project, archived ones too, with the calls the server already has. Stops at the first failure. */
export async function deleteAllProjects() {
  const r = await api.listProjects();
  for (const p of Array.isArray(r) ? r : r?.content || []) { await api.deleteProject(p.id); forget(`bm.growth.${p.id}`); }
  forget('bm.growth.last');
}
const forget = (k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } };
/** Personal notes and reports kept on this device. Theme and language stay. */
export function clearDeviceData() {
  try { Object.keys(localStorage).filter((k) => k.startsWith('bm.') && !['bm.theme', 'bm.lang'].includes(k)).forEach(forget); } catch { /* ignore */ }
}
