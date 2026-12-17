// Shared profile form used by onboarding and the profile page.
import { h, icon, field, statusLine, applyFieldErrors, errorText, nextId, append } from '../ui.js';
import { t, LANGS, setLang, getLang } from '../i18n.js';
import { state } from '../state.js';
import { api } from '../api.js';
import { enumLabel } from '../ui.js';
import { fillBar } from '../voice-fill.js';
import { openLanguagePicker } from '../langpicker.js';
import { inIcon, iconTitle } from '../deco.js';

export function languageOptions() {
  const codes = state.meta?.languages?.map((l) => l.code) || LANGS.map((l) => l.code);
  return LANGS.filter((l) => codes.includes(l.code)).map((l) => ({ value: l.code, label: `${l.name}${l.code !== 'en' ? ` (${l.english})` : ''}` }));
}

export function buildProfileForm({ submitText, onSaved, emailReadOnly = false, extraTop, extraSections, extraActions, preferLocalLanguage = false }) {
  const p = state.profile || {};
  const genders = state.meta?.genders || ['FEMALE', 'MALE', 'OTHER', 'PREFER_NOT_TO_SAY'];
  const modes = state.meta?.assistanceModes || ['MANUAL', 'AUTOMATIC'];
  const initialLang = preferLocalLanguage ? getLang() : (p.preferredLanguage || getLang());

  const form = h('form', { class: 'form pf-form', novalidate: true });
  const status = statusLine();
  const submit = h('button', { type: 'submit', class: 'btn btn-primary' }, icon('save', { size: 20 }), submitText);

  const name = field({ label: t('profile.fullName'), name: 'fullName', value: p.fullName || '', required: true, attrs: { autocomplete: 'name', maxlength: 120 } });
  const age = field({ label: t('profile.age'), name: 'age', type: 'number', value: p.age ?? '', attrs: { min: 10, max: 110, inputmode: 'numeric' }, hint: t('profile.ageHint') });
  const gender = field({ label: t('profile.gender'), name: 'gender', value: p.gender || '', options: [{ value: '', label: t('profile.genderNone') }, ...genders.map((g) => ({ value: g, label: enumLabel('gender', g) }))] });
  const lang = field({ label: t('profile.language'), name: 'preferredLanguage', value: initialLang, options: languageOptions(), hint: t('profile.languageHint') });

  const modeName = nextId('mode');
  const modeSet = h('fieldset', { class: 'field fieldset' }, h('legend', {}, iconTitle('span', 'target', t('profile.mode'))),
    ...modes.map((m) => {
      const id = nextId('m');
      return h('label', { class: 'choice', for: id },
        h('input', { type: 'radio', id, name: 'assistanceMode', value: m, checked: (p.assistanceMode || 'MANUAL') === m }),
        h('span', {}, h('strong', { text: enumLabel('mode', m) }), h('small', { text: t(`profile.mode.${m}`) })));
    }));
  const autoId = nextId('auto');
  const auto = h('label', { class: 'choice', for: autoId },
    h('input', { type: 'checkbox', id: autoId, name: 'autoDetectLanguage', checked: !!p.autoDetectLanguage }),
    h('span', {}, h('strong', { text: t('profile.autoDetect') }), h('small', { text: t('profile.autoDetectHint') })));

  // the native-script picker sets the same <select>, so saving works exactly as before
  const langSel = lang.querySelector('select');
  const pickBtn = h('button', { type: 'button', class: 'link-btn pf-lang-btn', onclick: () => openLanguagePicker({
    value: langSel.value, codes: [...langSel.options].map((o) => o.value),
    onPick: (code) => { langSel.value = code; langSel.dispatchEvent(new Event('change', { bubbles: true })); },
  }) }, icon('globe', { size: 18 }), t('lang.pick'));

  append(form, [extraTop, fillBar(),
    h('section', { class: 'panel pf-group pf-wide' }, iconTitle('h2', 'doc', t('profile.details')), h('div', { class: 'pf-grid' }, inIcon(name, 'user'), inIcon(age, 'calendar'), inIcon(gender, 'users'), inIcon(lang, 'globe'))),
    h('section', { class: 'panel pf-group' }, modeSet),
    h('section', { class: 'panel pf-group pf-lang' }, iconTitle('h2', 'translate', t('prof.langPref')), auto, pickBtn),
    extraSections]);
  if (emailReadOnly) {
    const email = state.session?.user?.email || p.email || '';
    name.before(inIcon(h('div', { class: 'field' }, h('label', { for: 'ro-email', text: t('profile.email') }), h('input', { id: 'ro-email', value: email, readonly: true, 'aria-describedby': 'ro-email-h' }), h('p', { class: 'hint', id: 'ro-email-h', text: t('profile.emailHint') })), 'mail'));
  }
  append(form, [h('div', { class: 'actions pf-save' }, submit, extraActions, status.el)]);

  const diff = () => {
    const f = form.elements;
    const out = {};
    const fullName = f.fullName.value.trim();
    if (fullName !== (p.fullName || '')) out.fullName = fullName;
    const ageVal = f.age.value === '' ? null : Number(f.age.value);
    if (ageVal !== (p.age ?? null)) out.age = ageVal;
    const g = f.gender.value || null;
    if (g !== (p.gender || null)) out.gender = g;
    if (f.preferredLanguage.value !== (p.preferredLanguage || '')) out.preferredLanguage = f.preferredLanguage.value;
    const mode = form.querySelector('input[name="assistanceMode"]:checked')?.value;
    if (mode && mode !== (p.assistanceMode || 'MANUAL')) out.assistanceMode = mode;
    if (f.autoDetectLanguage.checked !== !!p.autoDetectLanguage) out.autoDetectLanguage = f.autoDetectLanguage.checked;
    return out;
  };

  const doSave = async () => {
    applyFieldErrors(form, null);
    const nameVal = form.elements.fullName.value.trim();
    if (!nameVal) { applyFieldErrors(form, { fullName: t('profile.nameRequired') }); form.elements.fullName.focus(); return; }
    const changes = diff();
    submit.disabled = true; status.set('saving', t('common.saving'));
    try {
      let saved = state.profile;
      if (Object.keys(changes).length) saved = await api.updateProfile(changes);
      state.profile = saved;
      if (changes.preferredLanguage) setLang(changes.preferredLanguage);
      status.set('saved', Object.keys(changes).length ? t('common.savedAt', { time: new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) }) : t('profile.nothingChanged'));
      await onSaved?.(saved, changes);
    } catch (e) {
      if (e.fieldErrors) applyFieldErrors(form, e.fieldErrors);
      status.set('error', errorText(e), doSave);
    } finally { submit.disabled = false; }
  };
  form.addEventListener('submit', (e) => { e.preventDefault(); doSave(); });
  return { form, status };
}
