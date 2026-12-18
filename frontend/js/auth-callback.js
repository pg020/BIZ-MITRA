// Runs ONLY on auth-callback.html: the one place detectSessionInUrl is true.
import { fetchMeta, createSupabase } from './auth.js';

const msg = document.getElementById('msg');
const back = document.getElementById('back');
const params = new URLSearchParams(location.search + '&' + location.hash.replace(/^#/, ''));

function fail(text) {
  msg.textContent = text; document.getElementById('spin').hidden = true; back.hidden = false;
  document.getElementById('cb').style.visibility = 'visible';
}
(async () => {
  const urlError = params.get('error_description') || params.get('error');
  if (urlError) return fail(urlError.replace(/\+/g, ' '));
  try {
    const meta = await fetchMeta();
    if (!meta.authConfigured) return fail('Sign-in is not configured on the server yet.');
    const client = await createSupabase(meta, { detectSessionInUrl: true });
    // getSession() waits for the client to read/exchange the session from the URL and persist it.
    let session = (await client.auth.getSession()).data.session;
    if (!session) { await new Promise((r) => setTimeout(r, 800)); session = (await client.auth.getSession()).data.session; }
    if (!session) return fail('We could not finish signing you in. Please try again.');
    location.replace(new URL('index.html#/', location.href).href);
  } catch (e) {
    fail('We could not finish signing you in. Please check your connection and try again.');
  }
})();
