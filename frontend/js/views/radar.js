// AI Radar: what customers near a place complain about. Uses Google's official Places data through our server only.
import { h, icon, mount, field, notice, skeleton, emptyState, errorState, errorText, extLink } from '../ui.js';
import { t, getLang } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';
import { pageHead, inIcon, iconTitle } from '../deco.js';
import { fillBar } from '../voice-fill.js';
import { TYPES, typeLabel, detectType, geocode } from '../map.js';

export default function radar() {
  const host = h('div', { class: 'results', 'aria-live': 'polite' });
  const on = !!state.meta?.mapsConfigured;
  let dead = false, seq = 0, here = null;
  const p = state.cache.projects?.[0];
  const guess = p && detectType([p.name, p.description, p.category].filter(Boolean).join(' ').replace(/_/g, ' '));

  const form = h('form', { class: 'filters filters-radar', novalidate: true, role: 'search', 'aria-label': t('rad.t') });
  const go = h('button', { type: 'submit', class: 'btn btn-primary', disabled: !on }, icon('radar', { size: 20 }), t('rad.scan'));
  const me = h('button', { type: 'button', class: 'btn btn-quiet', disabled: !on }, icon('target', { size: 20 }), t('map.useMe'));
  const err = h('p', { class: 'field-error', role: 'alert' });
  form.append(fillBar(),
    inIcon(field({ label: t('map.type'), name: 'kind', value: guess ? typeLabel(guess) : '', datalist: TYPES.map(typeLabel), attrs: { maxlength: 80, autocomplete: 'off' } }), 'store'),
    inIcon(field({ label: t('map.where'), name: 'location', value: p?.location || '', attrs: { maxlength: 120, autocomplete: 'off' } }), 'pin'),
    inIcon(field({ label: t('rad.far'), name: 'radius', value: '2000', options: [500, 1000, 2000, 5000].map((m) => ({ value: m, label: m < 1000 ? `${m} m` : `${m / 1000} km` })) }), 'target'),
    h('div', { class: 'actions actions-wrap' }, go, me), err);
  form.elements.location.addEventListener('input', () => { here = null; });

  const finding = (title, ic, rows) => (rows.length ? h('section', { class: 'panel rad-box' }, iconTitle('h3', ic, title),
    h('ol', { class: 'rad-list' }, rows.map((f) => h('li', {}, h('strong', { text: f.point }), h('small', { text: t('rad.basis', { r: f.reviews, p: f.places }) }))))) : null);
  function render(r, km) {
    if (!r.places.length) { mount(host, emptyState({ iconName: 'radar', title: t('map.none', { km }) })); return; }
    mount(host,
      h('p', { class: 'rad-sum' }, icon('radar', { size: 22 }), h('strong', { text: t('rad.found', { n: r.places.length, r: r.reviewsRead }) })),
      !r.analysed && notice('info', t(r.reviewsRead < 3 ? 'rad.few' : 'err.AI_UNAVAILABLE')),
      r.analysed && !(r.complaints.length + r.needs.length + r.improvements.length) && notice('info', t('rad.few')),
      h('div', { class: 'rad-grid' }, finding(t('rad.bad'), 'alert', r.complaints), finding(t('rad.want'), 'heart', r.needs), finding(t('rad.do'), 'bulb', r.improvements)),
      h('ul', { class: 'rad-places' }, r.places.map((x) => h('li', { class: 'card' }, h('h3', { text: x.name }), x.address && h('p', { class: 'hint', text: x.address }),
        h('p', { class: 'rad-meta' }, x.rating != null && h('span', {}, icon('star', { size: 16 }), t('rad.stars', { s: x.rating, n: x.ratingCount ?? 0 })), h('span', {}, icon('pin', { size: 16 }), t('map.away', { d: x.distanceMeters < 1000 ? `${x.distanceMeters} m` : `${(x.distanceMeters / 1000).toFixed(1)} km` }))),
        extLink(x.mapsUrl, t('map.open'), { cls: 'btn btn-small btn-quiet' })))),
      h('p', { class: 'hint', text: t('rad.google') }));
  }
  async function scan() {
    const my = ++seq, kind = form.elements.kind.value.trim(), where = form.elements.location.value.trim(), radius = Number(form.elements.radius.value);
    err.textContent = '';
    if (!kind) { err.textContent = t('map.pickType'); form.elements.kind.focus(); return; }
    if (!where && !here) { err.textContent = t('map.needPlace'); form.elements.location.focus(); return; }
    go.disabled = true; mount(host, h('p', { class: 'hint', role: 'status', text: t('map.searching') }), skeleton(4));
    try {
      const at = here || await geocode(where);
      if (dead || my !== seq) return;
      if (!at) { mount(host, notice('warn', t('map.notFound'))); return; }
      const r = await api.radarScan({ lat: at.lat, lng: at.lon, query: kind, radius, language: getLang() });
      if (!dead && my === seq) render(r, radius / 1000);
    } catch (e) {
      if (dead || my !== seq) return;
      mount(host, e.code === 'MAPS_NOT_CONNECTED' ? off() : e.status === undefined ? notice('warn', t('map.err')) : errorState(e, scan));
    } finally { if (my === seq) go.disabled = !on; }
  }
  form.addEventListener('submit', (e) => { e.preventDefault(); if (on) scan(); });
  me.addEventListener('click', () => {
    err.textContent = '';
    if (!navigator.geolocation) { err.textContent = t('map.geoDenied'); return; }
    navigator.geolocation.getCurrentPosition((pos) => { if (dead) return; form.elements.location.value = t('map.you'); here = { lat: pos.coords.latitude, lon: pos.coords.longitude }; scan(); },
      () => { err.textContent = t('map.geoDenied'); }, { timeout: 12000 });
  });
  const off = () => h('div', { class: 'rad-off' }, icon('radar', { size: 64 }), h('h2', { text: t('rad.off') }), h('p', { text: t('rad.offX') }));
  if (!on) mount(host, off());

  const el = h('div', { class: 'page' },
    h('a', { class: 'back-link', href: '#/analysis' }, icon('left', { size: 20, flip: true }), t('ana.nav')),
    pageHead({ ic: 'radar', title: t('rad.t'), sub: t('rad.sub') }), form, host);
  return { el, title: t('rad.t'), cleanup() { dead = true; } };
}
