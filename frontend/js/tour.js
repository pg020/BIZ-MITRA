// Guided tour: a spotlight on one part of the page, a numbered bubble, and a Skip / dots / Next bar.
// Runs once per page after sign-in (localStorage "bm.tour.<page>"); the Tour button replays it.
// With a voice on the device each step is read out and the tour moves on by itself; at the end it asks what to do next.
import { h, icon, mount, prefersReducedMotion } from './ui.js';
import { t } from './i18n.js';
import { state } from './state.js';
import { talk, hush, askNext } from './guide.js';

// page → steps; a step is one callout, or a group of callouts shown together on a wide screen.
// callout = [what to light up, title key (mostly strings the page already uses), text key]
const TOURS = {
  dashboard: [
    [['.menu-btn', 'tour.menu.t', 'tour.menu.x'], ['.hdr-search', 'common.search', 'tour.dash.search'], ['.header-opts', 'tour.lang.t', 'tour.lang.x'], ['.site-nav ul', 'tour.nav.t', 'tour.nav.x']],
    [['.grow-form', 'grow.k', 'tour.dash.planner'], ['#map-panel', 'map.k', 'tour.dash.map']],
    [['.grow-result', 'grow.forecast', 'tour.dash.graph'], ['.dash-foot > :first-child', 'dash.recent', 'tour.dproj.x'], ['.dash-foot > :last-child', 'dash.quick', 'tour.tools.x']],
    [['.kpi-grid', 'dash.k.health', 'tour.dash.kpi'], ['.voice-fab', 'voice.fab', 'tour.dash.mic']],
  ],
  projects: [
    ['.page-head .btn-primary', 'projects.new', 'tour.proj.new'],
    ['.project-card', 'projects.title', 'tour.proj.card'],
  ],
  prices: [
    ['.page > .notice-warn', 'sup.honestTitle', 'tour.price.note'],
    ['.filters', 'sup.searchLabel', 'tour.price.find'],
    ['.results', 'sup.prices', 'tour.price.cards'],
  ],
  loans: [
    ['.filters', 'sch.askBiz', 'tour.loan.ask'],
    ['.filters .choice', 'sch.match', 'tour.loan.match'],
    ['.results', 'sch.title', 'tour.loan.cards'],
  ],
  licences: [
    ['.filters', 'legal.title', 'tour.lic.pick'],
    ['.filters [type="submit"]', 'legal.show', 'tour.lic.show'],
  ],
  bizai: [
    ['.biz-composer', 'nav.bizai', 'tour.biz.ask'],
    ['.biz-tools', 'biz.tools', 'tour.biz.tools'],
  ],
  roadmap: [['.road-grid', 'road.title', 'tour.road.cards']],
  profile: [
    ['.pf-nav', 'profile.title', 'tour.prof.nav'],
    ['.pf-lang', 'profile.language', 'tour.prof.lang'],
    ['.pf-form [type="submit"]', 'common.saveChanges', 'tour.prof.save'],
  ],
  'project-mentor': [
    ['.tabs-4', 'project.sections', 'tour.ment.tabs'],
    ['.mentor .quick', 'mentor.quickLabel', 'tour.ment.quick'],
    ['.mentor .composer', 'mentor.inputLabel', 'tour.ment.ask'],
  ],
  'project-plan': [['.plan', 'plan.title', 'tour.plan.make']],
  'project-tasks': [
    ['.add-task', 'tasks.newTask', 'tour.task.add'],
    ['.task-board', 'tab.tasks', 'tour.task.list'],
  ],
  'project-slides': [
    ['.slide-stage', 'tab.slides', 'tour.slide.view'],
    ['.slide-controls', 'slides.read', 'tour.slide.use'],
  ],
};

/** Name of the page on screen, or '' when it has no tour. */
export function tourPage() {
  const [path, qs] = location.hash.replace(/^#\/?/, '').split('?');
  const [a, b] = path.split('/');
  if (a === 'projects' && b) { const tab = new URLSearchParams(qs || '').get('tab') || 'mentor'; if (tab === 'blueprint') return ''; return TOURS[`project-${tab}`] ? `project-${tab}` : 'project-mentor'; }
  if (a === 'tools') return { suppliers: 'prices', schemes: 'loans', legal: 'licences' }[b] || '';
  return TOURS[a] ? a : '';
}
const key = (page) => `bm.tour.${page}`;
const seen = (page) => { try { return localStorage.getItem(key(page)) === '1'; } catch { return true; } }; // no storage: never nag
const markSeen = (page) => { try { localStorage.setItem(key(page), '1'); } catch { /* ignore */ } };

const find = (sel) => [...document.querySelectorAll(sel)].find((el) => el.getClientRects().length) || null;
let active = null, timer = 0;

export function stopTour() { clearTimeout(timer); active?.close(false); }

/** First visit to this page: start once it has settled, unless the founder is already busy on it. */
export function autoTour() {
  stopTour();
  const page = tourPage();
  if (!state.session || !page || seen(page)) return false;
  let tries = 0;
  const tick = () => {
    if (tourPage() !== page) return;
    if (document.activeElement?.matches('main input, main textarea, main select')) return;
    if (document.querySelector('dialog[open]')) { if (tries++ < 20) timer = setTimeout(tick, 500); return; }
    startTour(page);
  };
  timer = setTimeout(tick, 1100);
  return true;
}

const NS = 'http://www.w3.org/2000/svg';
const svg = (tag, attrs, ...kids) => { const el = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); el.append(...kids); return el; };
const hit = (a, b, gap = 0) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l) + gap) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t) + gap);

const n3 = (group) => group.length > 2;   // three stacked areas: callouts go above and below

export function startTour(page = tourPage()) {
  stopTour();
  const wide = window.innerWidth >= 1100 && window.innerHeight >= 600;
  const groups = (TOURS[page] || []).map((s) => (Array.isArray(s[0]) ? s : [s])).map((g) => g.filter(([sel]) => find(sel))).filter((g) => g.length);
  const steps = wide ? groups : groups.flat().map((c) => [c]);
  if (!steps.length) return false;
  const before = steps.map((_, i) => steps.slice(0, i).reduce((n, g) => n + g.length, 0)); // callouts are numbered through the whole tour
  let at = 0;
  const back = document.activeElement;

  const holes = svg('g', { fill: '#000' }), rims = svg('g', { class: 'tour-rims' }), arrows = svg('g', { class: 'tour-arrows' });
  const dim = svg('svg', { class: 'tour-dim', 'aria-hidden': 'true' },
    svg('defs', {}, svg('mask', { id: 'tour-mask' }, svg('rect', { width: '100%', height: '100%', fill: '#fff' }), holes),
      svg('marker', { id: 'tour-tip', viewBox: '0 0 12 12', refX: 9, refY: 6, markerWidth: 5, markerHeight: 5, orient: 'auto-start-reverse' }, svg('path', { d: 'M2 1 L10 6 L2 11', class: 'tour-tip' }))),
    svg('rect', { class: 'tour-shade', width: '100%', height: '100%', mask: 'url(#tour-mask)' }), rims, arrows);
  const bubbles = h('div', { id: 'tour-b', 'aria-live': 'polite' });
  const dots = h('div', { class: 'tour-dots' }, steps.map((_, i) => h('button', { type: 'button', class: 'tour-dot', 'aria-label': t('tour.step', { n: i + 1, total: steps.length }), onclick: () => show(i) })));
  const next = h('button', { type: 'button', class: 'btn btn-primary tour-next', 'aria-describedby': 'tour-b', onclick: () => (at < steps.length - 1 ? show(at + 1) : close(true, true)) });
  const foot = h('div', { class: 'tour-foot' }, h('button', { type: 'button', class: 'tour-skip', text: t('tour.skip'), onclick: () => close(true) }), dots, next);
  const root = h('div', { class: 'tour no-print', role: 'dialog', 'aria-modal': 'true', 'aria-label': t('tour.btn') }, dim, bubbles, foot);

  function place() {
    const vw = document.documentElement.clientWidth, vh = window.innerHeight, pad = 8;
    const footTop = foot.getBoundingClientRect().top - 8;
    const boxes = steps[at].map(([sel]) => {
      const r = find(sel)?.getBoundingClientRect(); if (!r) return null;
      return { l: Math.max(5, r.left - pad), t: Math.max(5, r.top - pad), r: Math.min(vw - 5, r.right + pad), b: Math.max(r.top, Math.min(vh - 5, r.bottom + pad)) };
    });
    const rr = (b) => ({ x: b.l, y: b.t, width: Math.max(0, b.r - b.l), height: Math.max(0, b.b - b.t), rx: 18 });
    holes.replaceChildren(...boxes.filter(Boolean).map((b) => svg('rect', rr(b)))); rims.replaceChildren(...boxes.filter(Boolean).map((b) => svg('rect', rr(b))));
    const fit = (x, lo, hi) => Math.max(lo, Math.min(hi, x));
    const taken = [], lines = [];
    [...bubbles.children].forEach((el, n) => {
      const box = boxes[n]; el.hidden = !box; if (!box) return;
      const w = el.offsetWidth, hh = el.offsetHeight, cx = (box.l + box.r) / 2, cy = (box.t + box.b) / 2, gap = 40;
      // header controls sit right above the lit tab row: start below that row instead of on top of it
      const under = boxes.reduce((y, b) => (b && b.b - b.t < 90 && b.t - box.b < 60 && b.r > box.l && b.l < box.r ? Math.max(y, b.b) : y), box.b);
      const at2 = (side, x, y) => { x = fit(x, 12, vw - w - 12); y = fit(y, 8, footTop - hh); return { side, l: x, t: y, r: x + w, b: y + hh }; };
      const options = [['below', 0], ['above', 0]].flatMap(([side]) => [cx + 40, cx - w - 40, box.l + 30, box.r - w - 30, cx - w / 2, box.l + (box.r - box.l) * 0.3 - w / 2, box.l + (box.r - box.l) * 0.7 - w / 2].map((x) => at2(side, x, side === 'below' ? under + gap : box.t - gap - hh)))
        .concat([cx + 40, cx - w - 40].map((x) => at2('below', x, under + gap + 150)))   // second row, when the first is taken
        .concat([at2('after', box.r + gap + 20, cy - hh / 2), at2('before', box.l - gap - 20 - w, cy - hh / 2), at2('over', cx - w / 2, box.b - hh - 24), at2('over', cx - w / 2, footTop - hh)]);
      // the best spot covers no lit area and no other callout
      const cost = (o) => boxes.reduce((s, b, k) => s + (b ? hit(o, b) * (k === n ? 1 : 3) : 0), 0) + taken.reduce((s, b) => s + hit(o, b, 12) * 8, 0) + (o.side === 'over' ? 400 : 0) + Math.abs((o.l + o.r) / 2 - cx) * 0.5 + Math.max(0, o.t - under, box.t - o.b) * 2;
      const best = options.reduce((a, o) => (cost(o) < cost(a) - 0.5 ? o : a));
      taken.push(best); el.style.left = `${best.l}px`; el.style.top = `${best.t}px`; el.dataset.side = best.side;
      if (hit(best, box) > 0) return;
      // curved arrow from the callout to the nearest edge of the lit area
      const bx = (best.l + best.r) / 2, below = best.t >= box.b, above = best.b <= box.t;
      if (below || above) {
        const right = bx >= cx, sx = right ? best.l + 4 : best.r - 4, sy = fit((best.t + best.b) / 2, best.t + 16, best.b - 16), ex = fit(sx + (right ? -26 : 26), box.l + 14, box.r - 14), ey = below ? box.b + 5 : box.t - 5;
        const from = Math.abs(sx - ex) < 10 ? [fit(ex, best.l + 20, best.r - 20), below ? best.t : best.b] : [sx, sy];
        lines.push(`M${from[0]} ${from[1]} Q${ex} ${from[1]} ${ex} ${ey}`);
      } else { const right = best.l >= box.r, sx = right ? best.l : best.r, ex = right ? box.r + 5 : box.l - 5, ey = fit(cy, box.t + 14, box.b - 14); lines.push(`M${sx} ${(best.t + best.b) / 2} Q${(sx + ex) / 2} ${ey - 26} ${ex} ${ey}`); }
    });
    arrows.replaceChildren(...lines.map((d) => svg('path', { d, 'marker-end': 'url(#tour-tip)' })));
  }

  function show(i) {
    at = i;
    const last = i === steps.length - 1;
    mount(bubbles, steps[i].map(([, title, text], n) => h('div', { class: 'tour-bubble' }, h('span', { class: 'tour-num', 'aria-hidden': 'true', text: String(before[i] + n + 1) }),
      h('div', {}, h('h2', { text: t(title) }), h('p', { text: t(text) })))));
    mount(next, last ? t('tour.finish') : t('slides.next'), icon(last ? 'check' : 'arrow', { size: 18, flip: !last }));
    [...dots.children].forEach((d, n) => { if (n === i) d.setAttribute('aria-current', 'step'); else d.removeAttribute('aria-current'); });
    const inPage = steps[i].map(([sel]) => find(sel)).filter((el) => el && getComputedStyle(el).position !== 'fixed' && !el.closest('.site-header, .site-nav')).map((el) => el.getBoundingClientRect());
    if (inPage.length) {
      const top = Math.min(...inPage.map((r) => r.top)), bottom = Math.max(...inPage.map((r) => r.bottom));
      const room = foot.getBoundingClientRect().top - (bottom - top), head = wide ? 135 : 80;
      window.scrollTo({ top: Math.max(0, window.scrollY + top - Math.max(head + (n3(steps[i]) ? 110 : 0), room > 330 ? room / 2 + 30 : room - 170)), behavior: 'instant' });
    } else window.scrollTo({ top: 0, behavior: 'instant' });
    place(); next.focus({ preventScroll: true });
    // read the step out; when it has been said to the end, go on to the next one by itself
    talk(steps[i].map(([, title, text]) => `${t(title)}. ${t(text)}`).join(' '), {
      keepHold: true,
      after: () => setTimeout(() => { if (active === me && at === i) { if (i < steps.length - 1) show(i + 1); else close(true, true); } }, 700),
    });
  }

  function close(finished, toEnd = false) {
    if (!active) return;
    active = null;
    if (toEnd) askNext(); else hush();   // the whole page was explained: ask what to do now
    if (finished) markSeen(page);
    resize.disconnect();
    window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true);
    document.removeEventListener('keydown', onKey, true);
    blocked.forEach((el) => { el.inert = false; });
    root.remove(); document.body.classList.remove('touring');
    if (finished) { window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' }); (back?.isConnected ? back : document.getElementById('page-title'))?.focus?.({ preventScroll: true }); }
  }
  function onKey(e) {
    const rtl = document.documentElement.dir === 'rtl';
    if (e.key === 'Escape') { e.preventDefault(); close(true); }
    else if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) { e.preventDefault(); if (at < steps.length - 1) show(at + 1); }
    else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) { e.preventDefault(); if (at > 0) show(at - 1); }
  }
  const resize = new ResizeObserver(() => place());   // results that arrive late move the target
  const blocked = [...document.body.children].filter((el) => !el.inert && el.tagName !== 'SCRIPT');
  blocked.forEach((el) => { el.inert = true; });
  document.body.classList.add('touring');   // spare room at the end of the page for callouts
  document.body.append(root);
  const me = active = { close };
  window.addEventListener('resize', place); window.addEventListener('scroll', place, true);
  document.addEventListener('keydown', onKey, true);
  show(0); resize.observe(document.getElementById('main'));
  return true;
}
