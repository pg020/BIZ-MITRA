// Public landing page: explains what BIZ MITRA does, then "Get started" → sign-in.
import { h, icon, createRecognizer, recognitionSupported, micErrorText, prefersReducedMotion } from '../ui.js';
import { t, LANGS, getLang, setLang, fallbackNote, langMeta } from '../i18n.js';
import { lineChart, gauge } from '../charts.js';
import { getSavedIdea, saveIdea } from './welcome.js';
import { createMapPanel } from '../map.js';
import { openLanguagePicker } from '../langpicker.js';
import { state } from '../state.js';

const SAMPLE_BASE = [40000, 41200, 42500, 43500, 44800, 46000, 47300];
const SAMPLE_UP = [40000, 44500, 49800, 56200, 63800, 72500, 82000];

export default function landing() {
  const cleanups = [];
  // language first, so sign-in and everything after it are in the founder's own language
  const go = () => openLanguagePicker({ onContinue: () => {
    if (!state.session) { try { sessionStorage.setItem('bm.langPicked', '1'); } catch { /* ignore */ } }   // read after sign-in, see app.js
    location.hash = '#/welcome';
  } });
  const ctaBtn = (cls = '') => h('button', { type: 'button', class: `btn btn-primary btn-lg btn-glow ${cls}`.trim(), onclick: go }, t('land.cta'), icon('right', { size: 20, flip: true }));
  const reveal = (el, i = 0) => { el.classList.add('reveal'); el.style.setProperty('--d', `${i * 0.08}s`); return el; };

  /* ---- hero ---- */
  const labels = ['·', 'M1', 'M2', 'M3', 'M4', 'M5', 'M6'].map((x, i) => (i === 0 ? t('grow.now') : t('grow.m', { n: i })));
  const heroChart = lineChart({ labels, tipLabels: labels, base: SAMPLE_BASE, better: SAMPLE_UP, baseName: t('land.demo.base'), betterName: t('land.demo.better'), ariaLabel: t('grow.chartLabel'), caption: t('grow.tableCaption'), height: 260 });
  cleanups.push(heroChart.destroy);
  const heroGauge = gauge(78, { label: t('grow.health'), outOf: t('grow.of100') });
  heroGauge.classList.add('gauge-sm');
  cleanups.push(heroGauge.destroy);
  const note = fallbackNote();
  const hero = h('section', { class: 'land-hero land-wrap', 'aria-labelledby': 'page-title' },
    h('div', {},
      h('p', { class: 'land-badge' }, icon('spark', { size: 16 }), t('land.badge')),
      h('h1', { id: 'page-title', tabindex: '-1', class: 'land-title', text: t('land.title') }),
      h('p', { class: 'land-sub', text: t('land.sub') }),
      h('div', { class: 'land-cta' }, ctaBtn('btn-xl'), h('button', { type: 'button', class: 'btn btn-quiet btn-lg', onclick: () => document.getElementById('how')?.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth' }), text: t('land.cta2') })),
      h('p', { class: 'land-free', text: t('land.free') }),
      note && h('p', { class: 'hint', role: 'status', text: note }),
      h('div', { class: 'land-stats' },
        [['land.stat1', 'land.stat1t'], ['land.stat2', 'land.stat2t'], ['land.stat3', 'land.stat3t']].map(([a, b]) => h('div', { class: 'land-stat' }, h('b', { text: t(a) }), h('span', { text: t(b) }))))),
    h('div', { class: 'hero-visual', 'aria-hidden': 'false' },
      h('div', { class: 'device' },
        h('div', { class: 'device-top' }, h('strong', { text: t('grow.forecast') }), h('span', { class: 'pill' }, icon('trend', { size: 14 }), t('grow.lift', { n: 73 }))),
        heroChart,
        h('div', { class: 'row-between' }, h('span', { class: 'hint', text: t('land.demo.sample') }), heroGauge))));

  /* ---- what we do ---- */
  const feats = [['brain', 'f1'], ['chart', 'f2'], ['clipboard', 'f3'], ['store', 'f4'], ['bank', 'f5'], ['shield', 'f6']];
  const what = h('section', { id: 'what', class: 'land-section land-wrap', 'aria-labelledby': 'what-h' },
    reveal(h('div', {}, h('p', { class: 'section-k grad-text', text: t('land.what.k') }), h('h2', { id: 'what-h', class: 'section-t', text: t('land.what.t') }), h('p', { class: 'section-s', text: t('land.what.s') }))),
    h('div', { class: 'feature-grid' }, feats.map(([ic, k], i) => {
      const el = reveal(h('article', { class: 'feature spot' }, h('span', { class: 'feature-ic' }, icon(ic, { size: 26 })), h('h3', { text: t(`land.${k}.t`) }), h('p', { text: t(`land.${k}.x`) })), i % 3);
      el.addEventListener('pointermove', (e) => { const r = el.getBoundingClientRect(); el.style.setProperty('--mx', `${e.clientX - r.left}px`); el.style.setProperty('--my', `${e.clientY - r.top}px`); });
      return el;
    })));

  /* ---- how it works ---- */
  const how = h('section', { id: 'how', class: 'land-section land-wrap', 'aria-labelledby': 'how-h' },
    reveal(h('div', {}, h('p', { class: 'section-k grad-text', text: t('land.how.k') }), h('h2', { id: 'how-h', class: 'section-t', text: t('land.how.t') }))),
    h('ol', { class: 'steps' }, ['s1', 's2', 's3', 's4'].map((k, i) => reveal(h('li', { class: 'step' }, h('h3', { text: t(`land.${k}.t`) }), h('p', { text: t(`land.${k}.x`) })), i))));

  /* ---- demo graph ---- */
  const demoChart = lineChart({ labels, tipLabels: labels, base: SAMPLE_BASE, better: SAMPLE_UP, baseName: t('land.demo.base'), betterName: t('land.demo.better'), ariaLabel: t('grow.chartLabel'), caption: t('grow.tableCaption') });
  cleanups.push(demoChart.destroy);
  const demo = h('section', { class: 'land-section land-wrap', 'aria-labelledby': 'demo-h' },
    reveal(h('div', {}, h('p', { class: 'section-k grad-text', text: t('land.demo.k') }), h('h2', { id: 'demo-h', class: 'section-t', text: t('land.demo.t') }), h('p', { class: 'section-s', text: t('land.demo.s') }))),
    reveal(h('div', { class: 'demo-card' }, h('div', { class: 'row-between' }, h('strong', { text: t('grow.forecast') }), h('span', { class: 'src-badge ai' }, icon('spark', { size: 14 }), t('land.demo.sample'))), demoChart,
      h('div', { class: 'legend-row' }, h('span', {}, h('i', { class: 'lg-up' }), t('land.demo.better')), h('span', {}, h('i', { class: 'lg-base' }), t('land.demo.base'))))));

  /* ---- languages ---- */
  const langs = h('section', { class: 'land-section land-wrap', 'aria-labelledby': 'lang-h' },
    reveal(h('div', {}, h('p', { class: 'section-k grad-text', text: t('land.lang.k') }), h('h2', { id: 'lang-h', class: 'section-t', text: t('land.lang.t') }))),
    reveal(h('div', { class: 'lang-cloud', role: 'group', 'aria-label': t('lang.pick') }, LANGS.map((l) => h('button', { type: 'button', class: 'lang-pill', lang: l.code, 'aria-pressed': String(l.code === getLang()), text: l.name, onclick: () => setLang(l.code) })))));

  /* ---- idea box (voice or text), carried into the first project ---- */
  let rec = null, listening = false;
  cleanups.push(() => { try { rec?.abort(); } catch { /* ignore */ } });
  const idea = h('textarea', { id: 'idea', rows: 4, maxlength: 600, placeholder: t('voice.placeholder'), text: getSavedIdea() });
  const ideaStatus = h('p', { class: 'hint', role: 'status', 'aria-live': 'polite' });
  const micLabel = h('span', { text: t('welcome.talk') });
  const micBtn = h('button', { type: 'button', class: 'mic-big', 'aria-pressed': 'false' }, icon('mic', { size: 26 }), micLabel);
  idea.addEventListener('input', () => { saveIdea(idea.value); ideaStatus.textContent = idea.value.trim() ? t('voice.kept') : ''; });
  if (!recognitionSupported()) { micBtn.disabled = true; ideaStatus.textContent = t('voice.unsupported'); }
  micBtn.addEventListener('click', () => {
    if (listening) { rec?.stop(); return; }
    const base = idea.value.trim();
    rec = createRecognizer({
      lang: langMeta(getLang()).bcp47, interim: true,
      onStart: () => { listening = true; micBtn.classList.add('listening'); micBtn.setAttribute('aria-pressed', 'true'); micLabel.textContent = t('voice.listening'); ideaStatus.textContent = t('voice.listeningHint'); },
      onResult: (text) => { idea.value = (base ? `${base} ` : '') + text; },
      onError: (code) => { ideaStatus.textContent = micErrorText(code); },
      onEnd: () => { listening = false; micBtn.classList.remove('listening'); micBtn.setAttribute('aria-pressed', 'false'); micLabel.textContent = t('welcome.talk'); saveIdea(idea.value); },
    });
    try { rec.start(); } catch { ideaStatus.textContent = micErrorText('unknown'); }
  });
  const mapPanel = createMapPanel({ getIdea: () => idea.value });
  cleanups.push(mapPanel.destroy);
  let mapTimer = null;
  idea.addEventListener('input', () => { clearTimeout(mapTimer); mapTimer = setTimeout(() => mapPanel.refresh(), 700); });
  cleanups.push(() => clearTimeout(mapTimer));
  if (idea.value) mapPanel.refresh();
  const ideaSec = h('section', { class: 'land-section land-wrap', 'aria-labelledby': 'idea-h' },
    reveal(h('div', { class: 'idea-box' },
      h('div', {}, h('h2', { id: 'idea-h', class: 'section-t', style: 'font-size:clamp(1.5rem,4vw,2.1rem)', text: t('land.idea.t') }), h('p', { class: 'section-s', style: 'margin:0', text: t('land.idea.s') })),
      h('div', {}, h('div', { class: 'mic-row' }, micBtn), h('label', { for: 'idea', class: 'sr-only', text: t('voice.ideaLabel') }), idea, ideaStatus))),
    reveal(mapPanel.el, 1));

  /* ---- final CTA ---- */
  const end = h('section', { class: 'land-section land-wrap' },
    reveal(h('div', { class: 'end-cta' }, h('h2', { class: 'section-t', text: t('land.end.t') }), h('p', { class: 'section-s', text: t('land.end.s') }), ctaBtn('btn-xl'))));
  const foot = h('footer', { class: 'land-foot land-wrap' }, h('p', { text: t('land.foot') }));

  const el = h('div', { class: 'land' }, hero, what, how, demo, langs, ideaSec, end, foot);

  /* scroll reveal */
  if (!prefersReducedMotion() && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    requestAnimationFrame(() => el.querySelectorAll('.reveal').forEach((n) => io.observe(n)));
    cleanups.push(() => io.disconnect());
  } else requestAnimationFrame(() => el.querySelectorAll('.reveal').forEach((n) => n.classList.add('in')));

  return { el, title: t('land.title'), cleanup: () => cleanups.forEach((c) => c?.()) };
}
