import { h, icon, field, chip, richText, enumLabel, formatINR, formatDate, extLink, skeleton, emptyState, errorState, errorText, notice, debounce, mount, append, nextId, prefersReducedMotion } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';
import { fillBar } from '../voice-fill.js';
import { pageHead, sideIcon, iconTitle } from '../deco.js';

/** Amount and interest stay visible; everything else opens with "View Details". */
function detailsToggle(rows) {
  const id = nextId('sd');
  const body = h('dl', { class: 'kv-list scheme-more', id, hidden: true }, rows);
  const label = h('span', { text: t('sch.details') });
  const btn = h('button', { type: 'button', class: 'btn btn-small btn-mint', 'aria-expanded': 'false', 'aria-controls': id, onclick: () => {
    body.hidden = !body.hidden; btn.setAttribute('aria-expanded', String(!body.hidden)); label.textContent = body.hidden ? t('sch.details') : t('sch.hide');
  } }, icon('doc', { size: 20 }), label, icon('arrow', { size: 18, flip: true, cls: 'i-go' }));
  return { btn, body };
}

const asText = (v) => (Array.isArray(v) ? v.join(', ') : v ?? '');
const dlRow = (label, value) => (value === undefined || value === null || value === '' ? null : h('div', { class: 'kv' }, h('dt', { text: label }), h('dd', { text: String(value) })));
function amountRange(s) {
  if (s.amountMin == null && s.amountMax == null) return null;
  if (s.amountMin != null && s.amountMax != null) return `${formatINR(s.amountMin)} – ${formatINR(s.amountMax)}`;
  return s.amountMax != null ? t('sch.upTo', { amount: formatINR(s.amountMax) }) : t('sch.from', { amount: formatINR(s.amountMin) });
}

/* the provider's name stands in for a logo: we hold no bank or scheme logos */
const logoTile = (provider) => h('span', { class: 'sch-logo', 'aria-hidden': 'true' }, icon('bank', { size: 28 }), h('b', { text: String(provider || '').replace(/\(.*?\)/g, '').trim().split(/\s+/).slice(0, 2).join(' ').slice(0, 14) }));
const fact = (ic, label, value) => (value === undefined || value === null || value === '' ? null : h('div', { class: 'fact' }, h('dt', {}, icon(ic, { size: 18 }), label), h('dd', { text: String(value) })));
const cardTop = (s) => [logoTile(s.provider), h('div', { class: 'sch-top' }, h('div', { class: 'sch-name' }, h('p', { class: 'provider', text: s.provider }), h('h3', { text: s.name })), chip(enumLabel('providerType', s.providerType) || s.providerType || '', 'chip-cat'))];

function schemeCard(s) {
  const explainHost = h('div', { 'aria-live': 'polite' });
  const btn = h('button', { type: 'button', class: 'btn btn-small btn-quiet' }, icon('spark', { size: 18 }), t('sch.explain'));
  btn.addEventListener('click', async () => {
    btn.disabled = true; mount(explainHost, skeleton(3));
    try {
      const r = await api.explainScheme(s.id, state.profile?.preferredLanguage || getLang());
      mount(explainHost, h('div', { class: 'explain' },
        h('h3', { text: t('sch.explainTitle') }),
        h('p', { class: 'explain-text' }, richText(r.explanation)),
        h('p', { class: 'meta-line' }, h('span', { class: `badge ${r.source === 'GEMINI' ? 'badge-ai' : 'badge-assume'}`, text: r.source === 'GEMINI' ? t('src.ai') : t('src.local') }), ' ', t('sch.verified', { date: formatDate(r.lastVerifiedDate || s.lastVerifiedDate) })),
        r.disclaimer && h('p', { class: 'disclaimer', text: r.disclaimer }),
        extLink(r.applyUrl || s.applyUrl, t('sch.apply'), { cls: 'btn btn-small btn-quiet' })));
    } catch (e) { mount(explainHost, errorState(e, () => btn.click())); }
    finally { btn.disabled = false; }
  });
  if (!state.session) btn.hidden = true;
  const apply = extLink(s.applyUrl, t('sch.apply'), { cls: 'btn btn-small btn-quiet' });
  const rate = [s.interestRateRange, s.rateType ? `(${enumLabel('rateType', s.rateType) || s.rateType})` : ''].filter(Boolean).join(' ');
  const more = detailsToggle([dlRow(t('sch.fees'), s.fees), dlRow(t('sch.collateral'), s.collateral), dlRow(t('sch.eligibility'), asText(s.eligibility)), dlRow(t('sch.documents'), asText(s.documents))]);
  const tags = (Array.isArray(s.demographicTags) ? s.demographicTags : String(s.demographicTags || '').split(',')).map((d) => d.trim()).filter(Boolean);
  return h('article', { class: 'card scheme-card' },
    cardTop(s),
    s.schemeTier && h('p', { class: 'hint', text: s.schemeTier }),
    tags.length ? h('p', { class: 'chips' }, tags.map((d) => chip(enumLabel('demographic', d) || d, 'chip-stage'))) : null,
    h('dl', { class: 'facts' }, fact('rupee', t('sch.amount'), amountRange(s)), fact('percent', t('sch.interest'), rate), fact('calendar', t('sch.tenure'), s.tenure)), more.body,
    h('p', { class: 'source-line' }, icon('info', { size: 16 }), `${t('sch.source')}: ${s.source || '—'} · ${t('sch.verified', { date: formatDate(s.lastVerifiedDate) })}`),
    h('div', { class: 'card-actions' }, more.btn, btn, apply),
    explainHost);
}

function aiSchemeCard(s) {
  const more = detailsToggle([dlRow(t('sch.collateral'), s.collateral), dlRow(t('sch.eligibility'), s.eligibility), dlRow(t('sch.documents'), s.documents)]);
  const apply = extLink(s.applyUrl, t('sch.apply'), { cls: 'btn btn-small btn-quiet' });
  return h('article', { class: 'card scheme-card' },
    cardTop(s),
    s.schemeTier && h('p', { class: 'hint', text: s.schemeTier }),
    s.whyItFits && h('p', { class: 'explain-text' }, richText(s.whyItFits)),
    h('dl', { class: 'facts' }, fact('rupee', t('sch.amount'), s.amountRange), fact('percent', t('sch.interest'), s.interestRateRange), fact('calendar', t('sch.tenure'), s.tenure)), more.body,
    h('p', { class: 'source-line' }, icon('spark', { size: 16 }), `Biz AI · ${t('sch.verified', { date: formatDate(s.lastVerifiedDate) })}`),
    h('div', { class: 'card-actions' }, more.btn, apply));
}

export default function schemes(ctx) {
  const aiHost = h('div', { 'aria-live': 'polite' });
  const host = h('div', { class: 'card-grid card-grid-wide', 'aria-live': 'polite' });
  const form = h('form', { class: 'filters filters-loans', novalidate: true, role: 'search', 'aria-label': t('sch.filters') });
  const profileId = 'for-profile';
  const p = state.profile || {};
  const profileHint = h('small', { text: t('sch.matchHint', { gender: p.gender ? enumLabel('gender', p.gender) : t('sch.notSet'), age: p.age ?? t('sch.notSet') }) });
  append(form, [
    fillBar(),
    sideIcon(field({ label: t('sch.askBiz'), name: 'query', value: ctx?.query.get('query') || '', attrs: { placeholder: t('sch.aiQueryEx'), autocomplete: 'off' } }), 'chat'),
    sideIcon(field({ label: t('sch.type'), name: 'category', options: [{ value: '', label: t('sch.typeAll') }, { value: 'BANK', label: t('sch.typeBank') }, { value: 'GOVT', label: t('sch.typeGovt') }] }), 'layers'),
    sideIcon(field({ label: t('sch.who'), name: 'demographic', options: [{ value: '', label: t('sch.whoAll') }, { value: 'WOMEN', label: t('sch.whoWomen') }, { value: 'SENIOR', label: t('sch.whoSenior') }] }), 'users'),
    sideIcon(field({ label: t('sch.needed'), name: 'amount', type: 'number', value: ctx?.query.get('amount') || '', attrs: { min: 0, step: 10000, inputmode: 'numeric', placeholder: t('sch.neededEx') } }), 'wallet'),
    h('label', { class: 'choice', for: profileId }, h('input', { type: 'checkbox', id: profileId, name: 'forProfile' }), h('span', {}, h('strong', { text: t('sch.match') }), profileHint)),
    h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, icon('search', { size: 20 }), t('sch.aiAsk'))),
  ]);
  if (!state.session) { form.elements.forProfile.closest('label').hidden = true; mount(aiHost, notice('info', t('guest.ai'))); }
  let seq = 0;
  async function load() {
    const my = ++seq; const f = form.elements;
    const q = { category: f.category.value, demographic: f.demographic.value, amount: f.amount.value, forProfile: f.forProfile.checked ? 'true' : '' };
    const aiBody = { query: f.query.value.trim(), category: f.category.value || null, demographic: f.demographic.value || null, amount: f.amount.value ? Number(f.amount.value) : null, forProfile: f.forProfile.checked, language: state.profile?.preferredLanguage || getLang() };
    if (state.session) mount(aiHost, h('div', { class: 'ai-panel' }, h('p', { class: 'hint', text: t('sch.aiLoading') }), skeleton(3)));
    mount(host, skeleton(4, 'sk-card'), skeleton(4, 'sk-card'));
    const [aiRes, dirRes] = await Promise.allSettled([state.session ? api.aiSchemes(aiBody) : null, api.listSchemes(q)]);
    if (my !== seq) return;

    if (aiRes.status === 'fulfilled' && aiRes.value) {
      const a = aiRes.value;
      mount(aiHost, h('section', { class: 'ai-open' },
        h('div', { class: 'ai-panel-head' },
          iconTitle('h2', 'spark', t('sch.aiTitle').replace('Gemini AI', 'Biz AI')),
          h('span', { class: `badge ${a.source === 'GEMINI' ? 'badge-ai' : 'badge-assume'}`, text: a.source === 'GEMINI' ? 'Biz AI' : t('src.local') })),
        a.summary && h('p', { class: 'explain-text' }, richText(a.summary)),
        (a.schemes || []).length ? h('div', { class: 'card-grid card-grid-wide' }, a.schemes.map(aiSchemeCard)) : null,
        a.disclaimer && h('p', { class: 'disclaimer', text: a.disclaimer })));
    } else if (state.session) {
      mount(aiHost, null);
    }

    if (dirRes.status === 'fulfilled') {
      let r = dirRes.value;
      if (!Array.isArray(r)) r = r?.content || r?.schemes || [];
      mount(host, r.length ? [iconTitle('h2', 'bank', t('sch.directoryTitle'), { style: 'grid-column:1/-1;margin:0' }), ...r.map(schemeCard)] : emptyState({ iconName: 'bank', title: t('sch.emptyTitle'), text: t('sch.emptyText') }));
    } else {
      mount(host, errorState(dirRes.reason, load));
    }
  }
  const soon = debounce(load, 450);
  form.addEventListener('change', (e) => (e.target.name === 'amount' || e.target.name === 'query' ? soon() : load()));
  form.addEventListener('input', (e) => { if (e.target.name === 'amount') soon(); });
  form.addEventListener('submit', (e) => { e.preventDefault(); soon.cancel(); load(); });
  const el = h('div', { class: 'page' },
    pageHead({ ic: 'bank', title: t('sch.title'), sub: t('sch.sub'), action: h('button', { type: 'button', class: 'cta-pill', onclick: () => { form.elements.query.focus({ preventScroll: true }); form.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'center' }); } }, icon('spark', { size: 24 }), t('sch.checkBiz'), icon('arrow', { size: 18, flip: true })) }),
    notice('warn', t('sch.disclaimer'), t('sch.disclaimerTitle')), form, h('div', { class: 'results' }, aiHost, host));
  load();
  return { el, title: t('sch.title'), cleanup: () => soon.cancel() };
}
