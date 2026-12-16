# Frontend Redesign Guide & Prompt (for Another Agentic AI)

Use this file when handing off `frontend/` to another agentic AI **only to redesign the look, layout, typography, colors, or components** — without breaking the live backend, Supabase Auth, or Gemini wiring.

---

## 1. Current Verified Wiring (Do Not Break)

- **Backend API Base URL:** `http://localhost:8081` (configured in `frontend/js/config.js`; port `8080` is occupied on this machine by `TNSLSNR`).
- **Allowed Frontend Origins (CORS in `backend/.env`):** `http://localhost:5173,http://localhost:3000`.
- **Google OAuth Callback URL (whitelisted in Supabase):** `http://localhost:5173/auth-callback.html`.
  - If you run the redesigned frontend on a different port or change the callback path, you must update `APP_CORS_ORIGINS` in `backend/.env` and **Supabase → Authentication → URL Configuration → Redirect URLs**.
- **Supabase Auth (Google + 6-digit Email OTP):**
  - `GET /api/meta` provides `supabaseUrl`, `supabaseAnonKey`, `authConfigured`, `geminiConfigured`, and all enum lists.
  - `flowType: 'pkce'` is used in `frontend/js/auth.js`; `detectSessionInUrl: true` is used **only** in `auth-callback.html` / `js/auth-callback.js`.
  - After sign-in, `POST /api/auth/session` must be called with `Authorization: Bearer <access_token>`.
- **Live Backend Quirks Already Solved (preserve these):**
  1. **`/api/schemes` `demographicTags`:** Backend returns a comma-separated string (`"ALL"`, `"WOMEN"`, `"SENIOR"`), not always an array. Always parse strings safely before `.map(...)` (see `frontend/js/views/schemes.js`).
  2. **Gemini Markdown (`**bold**`, `*italic*`, bullets):** Mentor and Explain responses from `gemini-3.5-flash-lite` include Markdown like `**Offer a small snack:**`. Render them with safe DOM nodes (`richText()` in `frontend/js/ui.js`), **never** raw `textContent` (which leaks `**`) and **never** `innerHTML` (XSS risk).
  3. **Windows static server:** `frontend/tests/static.mjs` handles both `/` and `\` trailing paths on port `5173`.

---

## 2. Two Safe Ways to Redesign

### Option A — Pure Visual Redesign in Place (Safest, Zero Auth/API Risk)
Keep the entire data/auth/API layer untouched and redesign **only** the styling and view markup:
- **Keep untouched:**
  - `frontend/js/config.js` (`API_BASE = 'http://localhost:8081'`)
  - `frontend/js/auth.js`, `frontend/js/auth-callback.js`, `frontend/auth-callback.html`
  - `frontend/js/api.js`, `frontend/js/state.js`, `frontend/js/i18n.js`
  - `richText()` and `h()` / `safeUrl()` / `extLink()` helpers in `frontend/js/ui.js`
- **Redesign freely:**
  - `frontend/index.html` (fonts, meta, structural shell — keep `#site-header`, `#site-nav`, `#main`, `#toasts`, `#offline`, and `<script type="module" src="js/app.js">`)
  - `frontend/css/app.css` (complete theme, layout, typography, cards, buttons, animations, responsive breakpoints, RTL `[dir="rtl"]`, print stylesheet)
  - Visual DOM structure / CSS classes inside `frontend/js/views/*` (while keeping existing `api.*` calls, form field `name`s, `aria-live` status feedback, and `richText()` usage).

### Option B — Full Frontend Rebuild (e.g. React / Tailwind / Vite)
If you replace `frontend/` with a brand-new stack:
1. Serve it on `http://localhost:5173` (so backend CORS and Supabase `http://localhost:5173/auth-callback.html` keep working immediately).
2. Read `docs/API_CONTRACT.md` and `docs/FRONTEND_PROMPT.md` completely.
3. Point `API_BASE` to `http://localhost:8081`.
4. Keep `/auth-callback.html` (or map it cleanly) so Google OAuth redirect continues to work.
5. Preserve `demographicTags` string splitting and safe Markdown rendering (`**bold**` without `innerHTML`).

---

## 3. Copy-Paste Prompt for Your Frontend Design Agent

```text
You are redesigning the UI/UX of the BIZ MITRA frontend in `frontend/`.
The Spring Boot backend (`backend/`, running on http://localhost:8081) and Supabase Auth + Gemini wiring are already working and tested end-to-end. DO NOT modify `backend/`.

Your goal is a visual and layout redesign ONLY — preserve every working integration:
1. Keep `frontend/js/config.js` pointing to `http://localhost:8081`.
2. Do NOT break or rewrite `frontend/js/auth.js`, `frontend/auth-callback.html`, `frontend/js/auth-callback.js`, `frontend/js/api.js`, `frontend/js/state.js`, or `frontend/js/i18n.js`.
3. Keep all XSS protections: never use `innerHTML` for server text; keep using `richText()` from `frontend/js/ui.js` for Mentor replies and Scheme/Legal explanations so `**bold**` renders cleanly without raw `**`.
4. Keep `demographicTags` string-safe parsing in `frontend/js/views/schemes.js` (backend returns `"ALL"`, `"WOMEN"`, `"SENIOR"` as strings).
5. Redesign `frontend/css/app.css`, `frontend/index.html` (keeping the shell IDs `#site-header`, `#site-nav`, `#main`, `#toasts`, `#offline`), and the visual markup/classes in `frontend/js/views/*` while keeping all form `name` attributes, `api.*` calls, `richText()`, loading/saving/saved/error states, 13-language support, Urdu RTL (`[dir="rtl"]`), 360px mobile responsiveness, and print styles working.
6. Keep `frontend/tests/static.mjs` working on port 5173 (`http://localhost:5173/`) and test with zero console errors.
```
