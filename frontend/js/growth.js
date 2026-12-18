// Growth analysis. Asks Gemini (through the existing mentor-chat endpoint, so no backend change is
// needed) for a strict JSON forecast, validates every number, and falls back to a clearly-labelled
// local estimate when the model does not return usable JSON.
import { api } from './api.js';
import { langMeta, getLang } from './i18n.js';

/** Founders type one day's figures; the forecast works in months. Saved reports keep monthly figures, as before. */
export const DAYS = 30;
export const perDay = (monthly, digits = 0) => (monthly === null || monthly === undefined || monthly === '' ? null : Math.round((Number(monthly) / DAYS) * 10 ** digits) / 10 ** digits);
export const perMonth = (daily) => (daily === null ? null : Math.round(daily * DAYS));

const key = (pid) => `bm.growth.${pid}`;
export const LAST_KEY = 'bm.growth.last';
export function loadGrowth(pid) { try { const v = JSON.parse(localStorage.getItem(key(pid)) || 'null'); return v && v.result ? v : null; } catch { return null; } }
export function saveGrowth(pid, data) { try { localStorage.setItem(key(pid), JSON.stringify(data)); localStorage.setItem(LAST_KEY, pid); } catch { /* storage full or blocked */ } }
export const lastProjectId = () => { try { return localStorage.getItem(LAST_KEY) || ''; } catch { return ''; } };

const num = (v) => { const n = typeof v === 'string' ? Number(v.replace(/[,₹\s]/g, '')) : v; return Number.isFinite(n) ? n : null; };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

/** Optional cost details, all for one day. Keys are stored with the report. */
export const COST_KEYS = ['raw', 'wages', 'rent', 'transport', 'other'];
const COST_EN = { raw: 'raw material', wages: 'staff wages', rent: 'rent and electricity', transport: 'transport and delivery', other: 'other costs' };
export const HORIZON = 12;

function detailLines(details) {
  if (!details) return [];
  const out = [];
  const parts = COST_KEYS.filter((k) => Number(details.costs?.[k]) > 0).map((k) => `${COST_EN[k]} Rs ${Number(details.costs[k])}`);
  if (parts.length) out.push(`Costs in one day, item by item: ${parts.join(', ')}.`);
  if (Number(details.price) > 0) out.push(`Selling price of one item: Rs ${Number(details.price)}.`);
  if (Number(details.items) > 0) out.push(`Items sold in one day: ${Number(details.items)}.`);
  return out;
}

export function buildPrompt({ project, description, revenue, expenses, customers, team, details }) {
  const language = langMeta(project.projectLanguage || getLang()).english;
  return [
    '[GROWTH_ANALYSIS] You are a business growth analyst for small Indian businesses.',
    'Analyse the business below and reply with ONLY one JSON object. No markdown, no code fences, no text before or after.',
    `Business: ${project.name} (category ${project.category}, stage ${project.stage}${project.location ? `, location ${project.location}` : ''}).`,
    `How it works today: ${description}`,
    `Monthly sales: Rs ${revenue} (Rs ${perDay(revenue)} a day x ${DAYS}). Monthly costs: Rs ${expenses} (Rs ${perDay(expenses)} a day x ${DAYS}). Customers per month: ${customers ?? 'unknown'}. People working: ${team ?? 'unknown'}.`,
    ...detailLines(details),
    'JSON shape: {"summary":"two short sentences","healthScore":0-100 integer,"areas":{"marketing":0-100,"operations":0-100,"finance":0-100,"customers":0-100,"product":0-100},',
    `"baseline":[${HORIZON} numbers = forecast monthly sales in rupees for each of the next ${HORIZON} months if nothing changes],`,
    `"improved":[${HORIZON} numbers = forecast monthly sales for each of the next ${HORIZON} months if the actions below are done],`,
    '"actions":[3 to 5 items, best first: {"title":"short","detail":"one or two sentences","impact":"HIGH|MEDIUM|LOW","effort":"HIGH|MEDIUM|LOW"}],"risks":["2 or 3 short items"]}',
    `Rules: numbers are plain digits with no commas or symbols. Be realistic: improved is never more than 3 times baseline. Write every text value in ${language}.`,
  ].join('\n');
}

export function extractJson(text) {
  if (typeof text !== 'string') return null;
  const clean = text.replace(/```(?:json)?/gi, '');
  const a = clean.indexOf('{'), b = clean.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try { return JSON.parse(clean.slice(a, b + 1)); } catch { return null; }
}

/** Returns a safe, fully-typed result or null. */
export function normalize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const series = (a) => (Array.isArray(a) ? a.map(num) : []).filter((n) => n !== null && n >= 0).slice(0, HORIZON);
  // 12 months when the AI gave them; older reports (and short answers) keep 6
  const months = Math.min(series(raw.baseline).length, series(raw.improved).length) >= HORIZON ? HORIZON : 6;
  const baseline = series(raw.baseline).slice(0, months), improved = series(raw.improved).slice(0, months);
  if (baseline.length < 6 || improved.length < 6) return null;
  const better = improved.map((v, i) => clamp(Math.max(v, baseline[i]), 0, baseline[i] * 1.8));
  const areasRaw = raw.areas && typeof raw.areas === 'object' ? raw.areas : {};
  const areas = {};
  for (const k of ['marketing', 'operations', 'finance', 'customers', 'product']) { const v = num(areasRaw[k]); if (v !== null) areas[k] = clamp(Math.round(v), 0, 100); }
  const score = num(raw.healthScore);
  const lvl = (v, d) => (['HIGH', 'MEDIUM', 'LOW'].includes(String(v).toUpperCase()) ? String(v).toUpperCase() : d);
  const actions = (Array.isArray(raw.actions) ? raw.actions : []).slice(0, 5).map((a) => ({ title: str(a?.title, 120), detail: str(a?.detail, 420), impact: lvl(a?.impact, 'MEDIUM'), effort: lvl(a?.effort, 'MEDIUM') })).filter((a) => a.title);
  if (!actions.length) return null;
  return {
    summary: str(raw.summary, 500), healthScore: score === null ? 60 : clamp(Math.round(score), 0, 100), areas,
    baseline, improved: better, actions, risks: (Array.isArray(raw.risks) ? raw.risks : []).map((r) => str(r, 220)).filter(Boolean).slice(0, 3),
  };
}

/** Honest fallback: simple compounding from the founder's own numbers. */
export function localEstimate({ revenue, expenses, customers }) {
  const margin = revenue > 0 ? (revenue - expenses) / revenue : -1;
  const g0 = margin < 0 ? 0 : 0.015, g1 = g0 + (margin < 0.15 ? 0.03 : 0.04);
  const baseline = [], improved = [];
  for (let i = 1; i <= HORIZON; i++) { baseline.push(Math.round(revenue * (1 + g0) ** i)); improved.push(Math.round(revenue * (1 + g1) ** i)); }
  const areas = { finance: clamp(Math.round(50 + margin * 100), 5, 95) };
  if (customers != null) areas.customers = clamp(Math.round(30 + Math.log10(customers + 1) * 22), 10, 90);
  return {
    summary: '', healthScore: clamp(Math.round(45 + margin * 60), 10, 90), areas, baseline, improved,
    actions: [
      { title: 'Track every rupee weekly', detail: 'Write down sales and costs once a week. You cannot improve a number you do not see.', impact: 'HIGH', effort: 'LOW' },
      { title: 'Ask happy customers to bring one more', detail: 'Repeat and referred customers cost the least. Ask each regular customer for one introduction.', impact: 'HIGH', effort: 'LOW' },
      { title: 'Test a small price rise', detail: 'Raise the price of your best seller by about 5% for two weeks and watch whether sales drop.', impact: 'MEDIUM', effort: 'LOW' },
    ],
    risks: margin < 0.1 ? ['Your costs are close to your sales, so one slow month could hurt.'] : [],
  };
}

export async function runGrowth(inputs) {
  const prompt = buildPrompt(inputs);
  let result = null, source = 'GEMINI';
  try {
    const r = await api.chatSend(inputs.project.id, { message: prompt, inputMode: 'TEXT', language: inputs.project.projectLanguage || getLang() });
    result = r?.source === 'LOCAL_FALLBACK' ? null : normalize(extractJson(r?.reply));
  } catch (e) {
    if (e?.status === 401 || e?.status === 403 || e?.status === 404) throw e;   // real problems are shown to the user
  }
  if (!result) { result = localEstimate(inputs); source = 'LOCAL'; }
  const out = { at: new Date().toISOString(), source, result, inputs: { description: inputs.description, revenue: inputs.revenue, expenses: inputs.expenses, customers: inputs.customers, team: inputs.team, details: inputs.details || null } };
  saveGrowth(inputs.project.id, out);
  return out;
}

export const liftPercent = (r, months = 6) => Math.round((r.improved[months - 1] / Math.max(r.baseline[months - 1], 1) - 1) * 100);

/**
 * The numbers one period of a report shows. months = 1 gives day-by-day figures for the first month,
 * worked out evenly from today's sales to the first month of the forecast (an estimate, not a prediction of each day).
 */
export function periodView(r, startMonthly, monthlyCosts, months) {
  const costs = Number(monthlyCosts) || 0;
  if (months === 1) {
    const d0 = startMonthly / DAYS, b = r.baseline[0] / DAYS, u = r.improved[0] / DAYS;
    const base = [], better = [];
    for (let i = 0; i <= DAYS; i++) { base.push(Math.round(d0 + ((b - d0) * i) / DAYS)); better.push(Math.round(d0 + ((u - d0) * i) / DAYS)); }
    const sum = (a) => a.slice(1).reduce((x, y) => x + y, 0);
    return { daily: true, base, better, salesBase: sum(base), salesBetter: sum(better), costs, endBase: base[DAYS], endBetter: better[DAYS] };
  }
  const base = [startMonthly, ...r.baseline.slice(0, months)], better = [startMonthly, ...r.improved.slice(0, months)];
  const sum = (a) => a.slice(1).reduce((x, y) => x + y, 0);
  return { daily: false, base, better, salesBase: sum(base), salesBetter: sum(better), costs: costs * months, endBase: base[months], endBetter: better[months] };
}
