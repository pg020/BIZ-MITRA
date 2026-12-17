// "Choose your language": all 13 languages in their own script, Cancel / Continue.
import { h, icon, openModal, confirmDialog } from './ui.js';
import { t, LANGS, getLang, setLang } from './i18n.js';
import { state, isDirty } from './state.js';

/** onPick(code) replaces the default action (change the interface language). onContinue runs after Continue, also when the language stays the same. */
export function openLanguagePicker({ value = getLang(), codes = null, onPick, onContinue } = {}) {
  let chosen = value;
  const list = LANGS.filter((l) => !codes || codes.includes(l.code));
  const grid = h('div', { class: 'lang-grid', role: 'radiogroup', 'aria-label': t('lang.pick') }, list.map((l) =>
    h('label', { class: 'lang-tile', lang: l.code },
      h('input', { type: 'radio', name: 'lang-choice', value: l.code, checked: l.code === value, onchange: () => { chosen = l.code; } }),
      h('span', { class: 'lang-native', dir: l.rtl ? 'rtl' : 'ltr', text: l.name }),
      h('span', { class: 'lang-en', lang: 'en', text: l.english }),
      h('span', { class: 'lang-tick' }, icon('check', { size: 14 })))));
  const go = async () => {
    modal.close();
    if (chosen === value) { onContinue?.(); return; }
    if (onPick) { onPick(chosen); return; }
    if (isDirty() && !(await confirmDialog({ title: t('lang.changeTitle'), message: t('lang.changeText'), confirmText: t('lang.change') }))) return;
    state.dirtyGuards.clear(); setLang(chosen); onContinue?.();
  };
  const modal = openModal({ title: t('lang.pick'), wide: true, content: [grid,
    h('div', { class: 'actions lang-actions' },
      h('button', { type: 'button', class: 'btn btn-quiet', text: t('common.cancel'), onclick: () => modal.close() }),
      h('button', { type: 'button', class: 'btn btn-primary', onclick: go }, t('lang.continue'), icon('arrow', { size: 20, flip: true })))] });
  modal.el.classList.add('lang-modal');
  const title = modal.el.querySelector('.modal-head h2');
  const text = h('div', { class: 'lang-head-t' });
  title.before(h('span', { class: 'lang-badge', 'aria-hidden': 'true' }, icon('globe', { size: 40 }), h('b', { text: 'Aअ' })), text);
  text.append(title, h('p', { text: t('lang.sub') }));
  grid.querySelector('input:checked')?.focus();
}
