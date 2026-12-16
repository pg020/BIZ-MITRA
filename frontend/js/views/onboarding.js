import { h, icon, toast } from '../ui.js';
import { t } from '../i18n.js';
import { state, navigate } from '../state.js';
import { buildProfileForm } from './profileform.js';
import { getSavedIdea } from './welcome.js';

export const ONBOARD_KEY = 'bm.onboarding';
export function markOnboardingPending() { try { localStorage.setItem(ONBOARD_KEY, '1'); } catch { /* ignore */ } }
export function onboardingPending() { try { return localStorage.getItem(ONBOARD_KEY) === '1'; } catch { return false; } }

export default function onboarding() {
  const idea = getSavedIdea();
  const banner = idea ? h('div', { class: 'notice notice-info idea-banner' }, icon('spark', { size: 22 }),
    h('div', {}, h('p', { class: 'notice-title', text: t('onboard.ideaTitle') }), h('p', { class: 'quote', text: idea }), h('p', { class: 'hint', text: t('onboard.ideaHint') }))) : null;

  const { form } = buildProfileForm({
    submitText: t('onboard.continue'),
    extraTop: banner, preferLocalLanguage: true,
    onSaved: () => {
      try { localStorage.removeItem(ONBOARD_KEY); } catch { /* ignore */ }
      toast(t('onboard.done'), { type: 'success' });
      navigate(idea ? '#/projects?new=1' : '#/projects');
    },
  });
  const el = h('div', { class: 'page page-narrow' },
    h('h1', { id: 'page-title', tabindex: '-1', text: t('onboard.title') }),
    h('p', { class: 'lead', text: t('onboard.sub') }), form);
  return { el, title: t('onboard.title') };
}
