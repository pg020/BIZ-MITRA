// API client: one place for the base URL, auth header, error mapping and the 401 rules.
import { API_BASE } from './config.js';
import { getAccessToken } from './auth.js';

export class ApiError extends Error {
  constructor({ status = 0, code = 'NETWORK', message = '', fieldErrors = null, path = '' }) {
    super(message || code);
    this.status = status; this.code = code; this.fieldErrors = fieldErrors; this.path = path;
  }
}

const hooks = { onUnauthorized: () => {}, ensureProfile: async () => {} };
export function configureApi(h) { Object.assign(hooks, h); }

async function request(method, path, { body, query, auth = true, _retried = false, timeout = 70000 } = {}) {
  const base = API_BASE || (typeof location !== 'undefined' && location.origin !== 'null' ? location.origin : 'http://localhost:8081');
  const url = new URL(path, base);
  if (query) for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, String(v));
  }
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth) {
    const token = await getAccessToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  let res;
  try {
    res = await fetch(url, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal });
  } catch (e) {
    throw new ApiError({ status: 0, code: e.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK', path });
  } finally { clearTimeout(timer); }

  if (res.status === 204) return null;
  let data = null;
  const text = await res.text();
  if (text) { try { data = JSON.parse(text); } catch { data = null; } }

  if (res.ok) return data;

  const err = new ApiError({
    status: res.status, code: data?.code || `HTTP_${res.status}`, message: data?.message || '',
    fieldErrors: data?.fieldErrors || null, path: data?.path || path,
  });
  if (res.status === 401 && auth) {
    if (err.code === 'PROFILE_NOT_READY' && !_retried) {
      await hooks.ensureProfile();
      return request(method, path, { body, query, auth, timeout, _retried: true });
    }
    hooks.onUnauthorized(err);
  }
  throw err;
}

const enc = encodeURIComponent;
export const api = {
  meta: () => request('GET', '/api/meta', { auth: false }),
  session: () => request('POST', '/api/auth/session'),
  getProfile: () => request('GET', '/api/profile'),
  updateProfile: (b) => request('PUT', '/api/profile', { body: b }),

  listProjects: (archived) => request('GET', '/api/projects', { query: { archived } }),
  getProject: (id) => request('GET', `/api/projects/${enc(id)}`),
  createProject: (b) => request('POST', '/api/projects', { body: b }),
  updateProject: (id, b) => request('PUT', `/api/projects/${enc(id)}`, { body: b }),
  archiveProject: (id) => request('POST', `/api/projects/${enc(id)}/archive`),
  reopenProject: (id) => request('POST', `/api/projects/${enc(id)}/reopen`),
  deleteProject: (id) => request('DELETE', `/api/projects/${enc(id)}`),

  chatHistory: (id) => request('GET', `/api/projects/${enc(id)}/mentor/chat`),
  chatSend: (id, b) => request('POST', `/api/projects/${enc(id)}/mentor/chat`, { body: b }),

  getPlan: (id) => request('GET', `/api/projects/${enc(id)}/plan`),
  generatePlan: (id, extraContext) => request('POST', `/api/projects/${enc(id)}/plan/generate`, { body: extraContext ? { extraContext } : {} }),
  savePlan: (id, sections) => request('PUT', `/api/projects/${enc(id)}/plan`, { body: { sections } }),

  listTasks: (id) => request('GET', `/api/projects/${enc(id)}/tasks`),
  createTask: (id, b) => request('POST', `/api/projects/${enc(id)}/tasks`, { body: b }),
  patchTask: (id, taskId, b) => request('PATCH', `/api/projects/${enc(id)}/tasks/${enc(taskId)}`, { body: b }),
  deleteTask: (id, taskId) => request('DELETE', `/api/projects/${enc(id)}/tasks/${enc(taskId)}`),

  searchSuppliers: (q) => request('GET', '/api/suppliers', { query: q }),
  aiSuppliers: (b) => request('POST', '/api/suppliers/ai-lookup', { body: b }),
  getSupplier: (id) => request('GET', `/api/suppliers/${enc(id)}`),
  submitPrice: (id, b) => request('POST', `/api/suppliers/${enc(id)}/prices`, { body: b }),

  listSchemes: (q) => request('GET', '/api/schemes', { query: q }),
  aiSchemes: (b) => request('POST', '/api/schemes/ai-advisor', { body: b }),
  explainScheme: (id, language) => request('POST', `/api/schemes/${enc(id)}/explain`, { query: { language } }),

  legalChecklist: (q) => request('GET', '/api/legal/checklist', { query: q }),
  explainLegal: (id, language) => request('POST', `/api/legal/explain/${enc(id)}`, { query: { language } }),

  // sends the sign-in when there is one: founders get a higher daily limit than guests
  voiceInterpret: (b) => request('POST', '/api/voice/interpret', { body: b }),

  listChats: () => request('GET', '/api/assistant/chats'),
  getChat: (id) => request('GET', `/api/assistant/chats/${enc(id)}`),
  renameChat: (id, title) => request('PATCH', `/api/assistant/chats/${enc(id)}`, { body: { title } }),
  deleteChat: (id) => request('DELETE', `/api/assistant/chats/${enc(id)}`),
  askBizAi: (b) => request('POST', '/api/assistant/chat', { body: b }),
  askAsGuest: (b) => request('POST', '/api/guest/chat', { body: b, auth: false }),

  getBlueprint: (id) => request('GET', `/api/projects/${enc(id)}/blueprint`),
  makeBlueprint: (id) => request('POST', `/api/projects/${enc(id)}/blueprint`),

  radarScan: (b) => request('POST', '/api/radar', { body: b }),
};
