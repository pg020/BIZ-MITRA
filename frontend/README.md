# BIZ MITRA — frontend

Vanilla HTML/CSS/JS (ES modules), no build step. Talks to the Spring Boot API in `../backend`
using `docs/API_CONTRACT.md`. Supabase Auth is the only login path (Google or email 6-digit code).

## Run

1. Start the backend (`http://localhost:8080`) with `APP_CORS_ORIGINS=http://localhost:5173`.
2. Serve this folder with any static server, e.g. `python3 -m http.server 5173` (or `npx serve -l 5173`).
3. Open `http://localhost:5173/`.
4. In Supabase → Authentication → URL Configuration, add `http://localhost:5173/auth-callback.html`
   as a redirect URL (needed for Google sign-in).

The API base URL lives in one line: `js/config.js`. The Supabase URL and anon key are read from `GET /api/meta`.
If `authConfigured` is false the sign-in panel says so instead of failing.

## Structure

```
index.html, auth-callback.html
css/app.css                 design tokens, components, print + reduced-motion rules
js/config.js                API base URL (only place)
js/api.js                   fetch wrapper, auth header, ApiError, 401 / PROFILE_NOT_READY handling
js/auth.js                  Supabase wrapper (pinned CDN build, PKCE)
js/i18n.js                  en + hi dictionaries, 13 language codes, RTL for Urdu
js/ui.js                    h() DOM helper (text nodes only), icons, toasts, dialogs, formatters, voice helpers
js/state.js, js/app.js      shared state, router, session bootstrap
js/views/*                  welcome, onboarding, projects, project (mentor/plan/tasks/slides), suppliers, schemes, legal, profile, roadmap
tests/                      mock API + Playwright end-to-end script (see below)
```

## Behaviours worth knowing

- Honest states everywhere: Loading skeletons, Saving…, Saved only after 200/201, Error + Retry.
- Server text is only ever rendered as text nodes; links are checked (`http(s):` / `tel:` only).
- Mentor, plan sections, supplier prices, schemes and legal explanations all show their `source` / `label`.
- Plan: edited sections are sent as `PUT {sections}`; badges update from the server response.
  Unsaved edits trigger a leave-page confirmation.
- Tasks: status changes are optimistic and roll back with a message if the PATCH fails.
- Slides: built from plan sections + tasks that are not DONE (TODO and IN_PROGRESS). Read-aloud only runs if the
  device has a voice for the project language; otherwise it says so. Voice commands: next / back / read / done
  (plus Hindi words). Speech and the microphone stop when you leave the tab or page.
- UI is translated in English and Hindi. The other 11 languages get the English UI plus a note; the mentor,
  plan and explanations still arrive in the chosen language from the server.
- Legal checklist: print (print stylesheet) or download a `.txt` generated from the JSON.

## Assumptions to verify against the live API

The contract does not spell these out, so the code is defensive about them:

- Task objects: `{ id, title, description, dueDate, status }`.
- Legal checklist response: an array, or an object with `items` / `requirements` / `checklist`, plus optional
  `disclaimer` and a note field (`note` / `notes` / `stateNote`). Item id is `id` or `requirementId`.
- `POST /suppliers/{id}/prices` may return the new price or the whole supplier; both are handled.
- Scheme `eligibility` / `documents` may be a string or an array.

## Delete account: server endpoint needed

Profile → Account & security → Delete account calls `DELETE /api/profile` with the user's Bearer token.
The server should delete, for that user only: profile, projects, chats, plans, tasks, and then the Supabase Auth
user (Admin API `DELETE /auth/v1/admin/users/{id}` with the service-role key, which must stay on the server).
Take the user id from the verified token, never from the request. Answer `204`. CORS must allow `DELETE`.
While the endpoint is missing (404, 405 or 501) the dialog says that nothing was deleted and offers to delete
all projects with the existing `DELETE /api/projects/{id}`.

## Tests

`tests/e2e.mjs` runs the whole journey in Chromium against `tests/mock-server.mjs` with a stubbed Supabase module:

```
node tests/mock-server.mjs & node tests/static.mjs &
node tests/e2e.mjs        # needs playwright
```

Not covered (needs real credentials/devices): live Google sign-in, the real Resend email code,
real microphone speech recognition and text-to-speech voices.
