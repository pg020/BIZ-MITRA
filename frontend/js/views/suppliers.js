import { h, icon, field, chip, richText, enumLabel, formatINR, formatDate, safeUrl, skeleton, emptyState, errorState, errorText, toast, statusLine, applyFieldErrors, notice, nextId, mount, append } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';
import { dictateButton } from '../voice.js';
import { fillBar } from '../voice-fill.js';
import { storeArt } from '../art.js';
import { pageHead, sideIcon } from '../deco.js';

const SRC_CLASS = { VERIFIED_QUOTE: 'badge-founder', COMMUNITY_SUBMITTED: 'badge-ai', AI_ESTIMATE: 'badge-assume' };

const isDemoSupplier = (s) => /\(demo\)/i.test(s?.name || '') || (Array.isArray(s?.prices) && s.prices.length > 0 && s.prices.every((p) => /synthetic demo/i.test(p?.note || '')));

function aiMarketCard(m) {
  const map = safeUrl(m.mapsUrl);
  const call = safeUrl(m.callUrl, ['tel:']);
  const traders = safeUrl(m.tradersUrl);
  const mapHost = h('div', { class: 'gmap-inline-host', hidden: true });
  let mapBtn = null;
  if (m.mapsQuery || m.name) {
    const q = m.mapsQuery || `${m.name}, ${m.location || ''}`;
    mapBtn = h('button', {
      type: 'button',
      class: 'btn btn-small btn-quiet',
      onclick: () => {
        const show = mapHost.hidden;
        mapHost.hidden = !show;
        if (show && !mapHost.firstChild) {
          mount(mapHost, h('iframe', {
            class: 'gmap-inline',
            src: `https://maps.google.com/maps?q=${encodeURIComponent(q)}&t=&z=15&ie=UTF8&iwloc=&output=embed`,
            title: m.name,
            loading: 'lazy',
            referrerpolicy: 'no-referrer-when-downgrade',
          }));
        }
      },
    }, icon('pin', { size: 18 }), t('map.show'));
  }
  const rows = (m.prices || []).map((p) => h('tr', {},
    h('th', { scope: 'row', 'data-label': t('sup.material'), text: p.material }),
    h('td', { 'data-label': t('sup.unit'), text: p.unit || '—' }),
    h('td', { 'data-label': t('sup.price'), class: 'num', text: p.priceRange || (p.estimatedPrice != null ? formatINR(p.estimatedPrice, { paise: true }) : '—') }),
    h('td', { 'data-label': t('sup.source') }, h('span', { class: 'badge badge-assume', text: enumLabel('priceSource', p.sourceType || 'AI_ESTIMATE') })),
    h('td', { 'data-label': t('sup.checked'), text: formatDate(p.checkedAt) }),
    h('td', { 'data-label': t('sup.note'), text: p.note || '—' })));
  return h('article', { class: 'card supplier-card' },
    h('div', { class: 'row-between' }, h('h2', { text: m.name }), chip(enumLabel('supplierType', m.type || 'WHOLESALER'), 'chip-cat')),
    m.location && h('p', { class: 'meta-line' }, icon('pin', { size: 18 }), m.location),
    m.phone && h('p', { class: 'meta-line' }, icon('phone', { size: 18 }), m.phone, ' ', h('span', { class: 'badge badge-assume', text: enumLabel('priceSource', 'AI_ESTIMATE') })),
    (m.materials || []).length ? h('p', { class: 'chips' }, m.materials.map((mat) => chip(mat))) : null,
    h('div', { class: 'card-actions' },
      call && h('a', { class: 'btn btn-small btn-primary', href: call }, icon('phone', { size: 18 }), `${t('sup.call')} ${m.phone || ''}`),
      traders && h('a', { class: 'btn btn-small btn-quiet', href: traders, target: '_blank', rel: 'noopener noreferrer' }, icon('phone', { size: 18 }), t('sup.phones'), h('span', { class: 'sr-only', text: ` (${t('common.opensNewTab')})` })),
      mapBtn,
      map && h('a', { class: 'btn btn-small btn-quiet', href: map, target: '_blank', rel: 'noopener noreferrer' }, icon('map', { size: 18 }), t('sup.maps'), h('span', { class: 'sr-only', text: ` (${t('common.opensNewTab')})` }))),
    mapHost,
    rows.length ? h('div', { class: 'table-wrap' }, h('table', { class: 'table stack' },
      h('thead', {}, h('tr', {}, ['sup.material', 'sup.unit', 'sup.price', 'sup.source', 'sup.checked', 'sup.note'].map((k) => h('th', { scope: 'col', text: t(k) })))),
      h('tbody', {}, rows))) : null);
}

function priceTable(prices) {
  if (!prices.length) return h('p', { class: 'hint', text: t('sup.noPrices') });
  return h('div', { class: 'table-wrap' }, h('table', { class: 'table stack' },
    h('caption', { class: 'sr-only', text: t('sup.priceCaption') }),
    h('thead', {}, h('tr', {}, ['sup.material', 'sup.unit', 'sup.price', 'sup.source', 'sup.checked', 'sup.note'].map((k) => h('th', { scope: 'col', text: t(k) })))),
    h('tbody', {}, prices.map((p) => h('tr', {},
      h('th', { scope: 'row', 'data-label': t('sup.material'), text: p.material }),
      h('td', { 'data-label': t('sup.unit'), text: p.unit || '—' }),
      h('td', { 'data-label': t('sup.price'), class: 'num', text: formatINR(p.price, { paise: true }) }),
      h('td', { 'data-label': t('sup.source') }, h('span', { class: `badge ${SRC_CLASS[p.sourceType] || 'badge-ai'}`, text: enumLabel('priceSource', p.sourceType) })),
      h('td', { 'data-label': t('sup.checked'), text: formatDate(p.lastVerifiedAt) }),
      h('td', { 'data-label': t('sup.note'), text: p.note || '—' }))))));
}

function supplierCard(s) {
  let prices = Array.isArray(s.prices) ? s.prices : null;
  const tableHost = h('div');
  const form = h('form', { class: 'form price-form', novalidate: true });
  const status = statusLine();
  const submit = h('button', { type: 'submit', class: 'btn btn-primary', text: t('sup.addPrice') });
  const matId = nextId('mat');
  append(form, [
    field({ label: t('sup.material'), name: 'material', required: true, datalist: s.materials || [], attrs: { maxlength: 80, autocomplete: 'off' } }),
    field({ label: t('sup.unit'), name: 'unit', required: true, attrs: { placeholder: t('sup.unitEx'), maxlength: 40 } }),
    field({ label: t('sup.priceInr'), name: 'price', type: 'number', required: true, attrs: { min: 0, step: '0.01', inputmode: 'decimal' } }),
    field({ label: t('sup.noteField'), name: 'note', type: 'textarea', rows: 2, hint: t('sup.communityHint') }),
    h('div', { class: 'actions' }, submit, status.el)]);
  form.elements.note.after(dictateButton(form.elements.note) || '');
  form.addEventListener('submit', async (e) => {
    e.preventDefault(); applyFieldErrors(form, null);
    const f = form.elements; const errs = {};
    if (!f.material.value.trim()) errs.material = t('sup.reqMaterial');
    if (!f.unit.value.trim()) errs.unit = t('sup.reqUnit');
    const price = Number(f.price.value);
    if (f.price.value === '' || Number.isNaN(price) || price <= 0) errs.price = t('sup.reqPrice');
    if (Object.keys(errs).length) { applyFieldErrors(form, errs); form.querySelector('[aria-invalid]')?.focus(); return; }
    submit.disabled = true; status.set('saving', t('common.saving'));
    try {
      const body = { material: f.material.value.trim(), unit: f.unit.value.trim(), price }; if (f.note.value.trim()) body.note = f.note.value.trim();
      const r = await api.submitPrice(s.id, body);
      if (r && Array.isArray(r.prices)) prices = r.prices;
      else if (r && r.material) prices = [...(prices || []), r];
      else prices = (await api.getSupplier(s.id)).prices || [];
      renderPrices(); form.reset(); status.set('saved', t('sup.added')); toast(t('sup.added'), { type: 'success' });
    } catch (err) { if (err.fieldErrors) applyFieldErrors(form, err.fieldErrors); status.set('error', errorText(err)); }
    finally { submit.disabled = false; }
  });
  const renderPrices = () => mount(tableHost, priceTable(prices || []));
  const details = h('details', { class: 'prices-details' }, h('summary', {}, t('sup.prices'), prices ? ` (${prices.length})` : ''),
    tableHost, state.session && h('details', { class: 'add-price' }, h('summary', { text: t('sup.addPriceTitle') }), form));
  details.addEventListener('toggle', async () => {
    if (!details.open || prices) { if (details.open) renderPrices(); return; }
    mount(tableHost, skeleton(3));
    try { prices = (await api.getSupplier(s.id)).prices || []; renderPrices(); } catch (e) { mount(tableHost, errorState(e, () => details.dispatchEvent(new Event('toggle')))); }
  });
  if (prices) renderPrices();
  const call = safeUrl(s.callUrl, ['tel:']); const map = safeUrl(s.mapsUrl);
  return h('article', { class: 'card supplier-card' },
    h('div', { class: 'row-between' }, h('h2', { text: s.name }), chip(enumLabel('supplierType', s.type), 'chip-cat')),
    s.location && h('p', { class: 'meta-line' }, icon('pin', { size: 18 }), s.location),
    (s.materials || []).length ? h('p', { class: 'chips' }, (s.materials || []).map((m) => chip(m))) : null,
    h('div', { class: 'card-actions' },
      call && h('a', { class: 'btn btn-small btn-quiet', href: call }, icon('phone', { size: 18 }), `${t('sup.call')}${s.phone ? ` ${s.phone}` : ''}`),
      map && h('a', { class: 'btn btn-small btn-quiet', href: map, target: '_blank', rel: 'noopener noreferrer' }, icon('map', { size: 18 }), t('sup.maps'), h('span', { class: 'sr-only', text: ` (${t('common.opensNewTab')})` }))),
    details);
}

export default function suppliers(ctx) {
  const aiHost = h('div', { 'aria-live': 'polite' });
  const listHost = h('div', { class: 'card-grid card-grid-wide', 'aria-live': 'polite' });
  const form = h('form', { class: 'filters filters-prices', role: 'search', 'aria-label': t('sup.searchLabel') });
  const f = (label, name, ph) => field({ label, name, value: ctx?.query.get(name) || '', attrs: { placeholder: ph, autocomplete: 'off' } });
  const clearBtn = h('button', { type: 'button', class: 'btn btn-quiet', onclick: () => { ['material', 'location', 'q'].forEach((k) => { form.elements[k].value = ''; }); showStart(); } }, icon('refresh', { size: 20 }), t('common.clear'));
  append(form, [fillBar(), sideIcon(f(t('sup.fMaterial'), 'material', t('sup.fMaterialEx')), 'box'), sideIcon(f(t('sup.fLocation'), 'location', t('sup.fLocationEx')), 'pin'), sideIcon(f(t('sup.fQ'), 'q', t('sup.fQEx')), 'tag'),
    h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'btn btn-primary' }, icon('search', { size: 20 }), t('common.search')), clearBtn)]);
  let seq = 0;
  function showStart() { seq++; mount(listHost, null); mount(aiHost, emptyState({ art: storeArt(), title: t('sup.startTitle'), text: t('sup.startText') })); }
  async function search() {
    const my = ++seq; const v = Object.fromEntries(new FormData(form).entries());
    Object.keys(v).forEach((k) => { v[k] = String(v[k]).trim(); });
    mount(aiHost, h('div', { class: 'ai-panel' }, h('p', { class: 'hint', text: t('sup.aiSearching') }), skeleton(3)));
    mount(listHost, skeleton(2, 'sk-card'));
    const lang = state.profile?.preferredLanguage || getLang();
    const [aiRes, dbRes] = await Promise.allSettled([
      state.session ? api.aiSuppliers({ material: v.material, location: v.location, query: v.q, language: lang }) : null,
      api.searchSuppliers(v),
    ]);
    if (my !== seq) return;

    if (aiRes.status === 'fulfilled' && aiRes.value) {
      const r = aiRes.value;
      const markets = r.markets || [];
      mount(aiHost, h('section', { class: 'ai-panel' },
        h('div', { class: 'ai-panel-head' },
          h('h2', { text: t('sup.aiTitle') }),
          h('span', { class: `badge ${r.source === 'GEMINI' ? 'badge-ai' : 'badge-assume'}`, text: r.source === 'GEMINI' ? 'Gemini AI' : t('src.local') })),
        r.summary && h('p', { class: 'explain-text' }, richText(r.summary)),
        markets.length ? h('div', { class: 'card-grid card-grid-wide' }, markets.map(aiMarketCard)) : emptyState({ art: storeArt(), title: t('sup.emptyTitle'), text: t('sup.aiEmpty') }),
        r.disclaimer && h('p', { class: 'disclaimer', text: r.disclaimer })));
    } else if (!state.session) {
      mount(aiHost, notice('info', t('guest.ai')));
    } else {
      mount(aiHost, aiRes.status === 'rejected' ? errorState(aiRes.reason, search) : null);
    }

    if (dbRes.status === 'fulfilled') {
      let r = dbRes.value;
      if (!Array.isArray(r)) r = r?.content || r?.suppliers || [];
      const realRows = r.filter((s) => !isDemoSupplier(s)).map((s) => ({
        ...s,
        prices: Array.isArray(s.prices) ? s.prices.filter((p) => !/synthetic demo/i.test(p?.note || '')) : s.prices,
      }));
      if (realRows.length) {
        mount(listHost, h('h2', { text: t('sup.communityTitle'), style: 'grid-column:1/-1;margin:0' }), realRows.map(supplierCard));
      } else {
        mount(listHost, state.session ? null : emptyState({ art: storeArt(), title: t('sup.emptyTitle') }));
      }
    } else {
      mount(listHost, null);
    }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); search(); });
  const el = h('div', { class: 'page' },
    // price history does not exist yet: this opens the roadmap, where live price feeds are marked Planned
    pageHead({ ic: 'tag', cls: 'ph-solid', title: t('sup.title'), sub: t('sup.sub'), action: h('a', { class: 'cta-pill', href: '#/roadmap' }, icon('bars', { size: 24 }), t('sup.trends'), icon('arrow', { size: 18, flip: true })) }),
    notice('warn', t('sup.honest'), t('sup.honestTitle')), form, h('div', { class: 'results' }, aiHost, listHost));
  if (['material', 'location', 'q'].some((k) => form.elements[k].value)) search(); else showStart();
  return { el, title: t('sup.title') };
}
