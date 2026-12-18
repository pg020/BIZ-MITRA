# BIZ MITRA — Complete Architecture, Wiring & Developer Handoff Guide

This document describes **everything** in `E:\BIZ MITRA` as currently implemented and deployed — frontend, backend, database schema, authentication, AI integrations, voice control, Google Maps, 13-language support, deployment on Vercel + GitHub, and known gaps/to-dos so any developer or agentic AI can continue building safely without breaking existing wiring.

---

## 1. High-Level Stack & Deployment Topology

| Layer | Technology | Location | Notes |
|---|---|---|---|
| **Frontend** | Vanilla HTML5 / CSS3 / ES Modules (no bundler) | `frontend/` | Hash router (`#/…`), 46 JS modules, zero `innerHTML` for server data |
| **Backend** | Java 21, Spring Boot 3.3.4, Maven | `backend/` | Stateless REST API, Spring Security OAuth2 Resource Server |
| **Database** | Supabase PostgreSQL 17 (Session Pooler) + Flyway (`V1`–`V5`) | `backend/src/main/resources/db/migration/` | Managed schema, JPA `open-in-view: false` |
| **Auth** | Supabase Auth (Google OAuth PKCE + 6-digit Email OTP via Resend SMTP) | `frontend/js/auth.js` + `SupabaseJwtDecoder.java` | Backend verifies Supabase JWTs (JWKS / legacy HS256); never issues tokens |
| **AI** | Google Gemini API (`gemini-3.5-flash-lite` default) | `backend/src/main/java/com/bizmitra/service/GeminiClient.java` | Server-side only with automatic `LOCAL_FALLBACK` |
| **Maps** | Embedded interactive Google Maps `<iframe>` + OpenStreetMap Overpass competition supplement | `frontend/js/map.js`, `frontend/js/views/suppliers.js` | No Google Maps API key required for `output=embed` |
| **Hosting** | Vercel Services (Beta) via GitHub auto-deploy (`pg020/BIZ-MITRA` → `main`) | `vercel.json`, `backend/Dockerfile.vercel` | Live at `https://biz-mitra.vercel.app/` (`sin1` Singapore region) |

---

## 2. How Requests Flow End-to-End

```
Browser (https://biz-mitra.vercel.app or http://localhost:5173)
  │
  ├── Static UI files (/index.html, /auth-callback.html, /css/*, /js/*, /assets/*, /vendor/*)
  │     └── Served by Vercel `frontend` service (or `node tests/static.mjs` locally)
  │
  ├── REST API calls (/api/*, /actuator/*)
  │     └── `config.js` resolves `API_BASE`:
  │           • Local static server (localhost:5173) → `http://localhost:8081`
  │           • Vercel / deployed origin             → `location.origin` (same-origin `/api/*`)
  │     └── `vercel.json` rewrites `/api/(.*)` & `/actuator/(.*)` → Docker `backend` service
  │
  ├── Authentication flow
  │     1. `GET /api/meta` (public) returns `supabaseUrl`, `supabaseAnonKey`, `authConfigured`, enums
  │     2. User signs in via Google (`auth-callback.html` PKCE) or 6-digit Email OTP
  │     3. Frontend holds Supabase access JWT and sends `Authorization: Bearer <jwt>` in `api.js`
  │     4. Frontend calls `POST /api/auth/session` (idempotent) → creates/loads `founder_profiles`
  │     5. New accounts are sent to `#/onboarding`; returning users go to `#/dashboard`
  │
  └── External APIs called from Backend (never exposed to browser)
        ├── Supabase PostgreSQL (Session Pooler JDBC over TLS)
        └── Google Gemini (`generativelanguage.googleapis.com/v1beta/models/{model}:generateContent`)
```

---

## 3. Backend (`backend/`) Architecture & Contracts

### 3.1 Configuration & Environment Variables
- Config file: `backend/src/main/resources/application.yml`
  - Imports optional local secrets via `spring.config.import: optional:file:.env[.properties]`.
  - Real environment variables override `.env` (used in Vercel Production/Preview).
  - Never commit `backend/.env` (excluded in `.gitignore` and `.vercelignore`); use `backend/.env.example` as the blank variable reference.
- Required environment variables:
  - `PORT` (`8080` default; `80` in `Dockerfile.vercel`; `8081` locally in `backend/.env` if `8080` is busy)
  - `SUPABASE_DB_URL`, `SUPABASE_DB_USER`, `SUPABASE_DB_PASSWORD`, `DB_SCHEMA` (`public`), `DB_POOL_SIZE`
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET` (optional legacy HS256), `SUPABASE_JWT_ISSUER`, `SUPABASE_JWT_AUDIENCE` (`authenticated`)
  - `GEMINI_API_KEY`, `GEMINI_MODEL` (`gemini-3.5-flash-lite`), `GEMINI_TIMEOUT_SECONDS` (`20`)
  - `APP_CORS_ORIGINS` (comma-separated allowed origins)
  - Serverless cold-start flags set in `backend/Dockerfile.vercel`: `HIBERNATE_DDL_AUTO=none`, `HIBERNATE_JDBC_METADATA=false`, `FLYWAY_ENABLED=false`, `SPRINGDOC_API_DOCS_ENABLED=false`, `SPRINGDOC_SWAGGER_UI_ENABLED=false` (local runs/tests default `HIBERNATE_DDL_AUTO=validate` and `FLYWAY_ENABLED=true`).

### 3.2 Security Rules (`SecurityConfig.java`)
- Stateless session (`SessionCreationPolicy.STATELESS`), CSRF disabled.
- **Public (`permitAll`):** `OPTIONS /**`, `GET /api/meta`, `POST /api/voice/interpret`, `/actuator/health/**`, `/actuator/info`, `/v3/api-docs/**`, `/swagger-ui/**`.
- **Authenticated (valid Supabase Bearer JWT required):** All other `/api/**` endpoints.
- `CurrentUserService` looks up `founder_profiles` by JWT `sub`; throws `401 PROFILE_NOT_READY` if `POST /api/auth/session` has not been called yet (which `frontend/js/api.js` handles automatically once via `ensureProfile()` and retries).

### 3.3 REST API Endpoints (All 11 Controllers)

| Controller | Route Prefix | Endpoints & Purpose |
|---|---|---|
| `MetaController` | `/api/meta` | `GET /api/meta` — languages, enums (`projectStages`, `taskStatuses`, `assistanceModes`, `businessStructures`, `businessCategories`, `supplierTypes`, `priceSourceTypes`, `genders`), Supabase config flags, `geminiConfigured` |
| `AuthController` | `/api/auth` | `POST /api/auth/session`, `POST /api/auth/callback` — idempotent profile creation/load |
| `ProfileController` | `/api/profile` | `GET /api/profile`, `PUT /api/profile` — read & partial update of founder profile (`fullName`, `preferredLanguage`, `autoDetectLanguage`, `age`, `gender`, `assistanceMode`) |
| `ProjectController` | `/api/projects` | `GET /api/projects?archived=`, `POST /api/projects`, `GET /api/projects/{id}`, `PUT /api/projects/{id}`, `POST /api/projects/{id}/archive`, `POST /api/projects/{id}/reopen`, `DELETE /api/projects/{id}` |
| `MentorController` | `/api/projects/{projectId}/mentor` | `GET /api/projects/{id}/mentor/chat`, `POST /api/projects/{id}/mentor/chat` — persistent multi-turn AI chat (also used by Growth Studio `[GROWTH_ANALYSIS]`) |
| `PlanController` | `/api/projects/{projectId}/plan` | `GET /api/projects/{id}/plan`, `POST /api/projects/{id}/plan/generate`, `PUT /api/projects/{id}/plan` |
| `TaskController` | `/api/projects/{projectId}/tasks` | `GET /api/projects/{id}/tasks`, `POST /api/projects/{id}/tasks`, `PATCH /api/projects/{id}/tasks/{taskId}`, `DELETE /api/projects/{id}/tasks/{taskId}` |
| `SupplierController` | `/api/suppliers` | `GET /api/suppliers`, `GET /api/suppliers/{id}`, `POST /api/suppliers/{id}/prices`, `POST /api/suppliers/ai-lookup` (Gemini real-time Indian mandi/wholesale guide with `mapsQuery`, `mapsUrl`, `tradersUrl`, sanitized `phone`/`callUrl`) |
| `SchemeController` | `/api/schemes` | `GET /api/schemes`, `GET /api/schemes/{id}`, `POST /api/schemes/{id}/explain`, `POST /api/schemes/ai-advisor` (Gemini recommendations using `loan_products` catalog + founder profile) |
| `LegalController` | `/api/legal` | `GET /api/legal/checklist`, `POST /api/legal/explain/{requirementId}` |
| `VoiceController` | `/api/voice` | `POST /api/voice/interpret` — accepts text `transcript` OR base64 `audioBase64` + `audioMimeType` + active screen `visibleFields`, returns structured `{ transcript, action, target, languageCode, themeMode, fields, submit, mentorMessage, reply, source }` |

### 3.4 Strict Validation Constraints to Respect (`ProjectDtos.java`)
- `stage`: MUST match regex `^(IDEA|PLANNING|LAUNCHED|RUNNING|PAUSED)$`. Frontend can display friendly descriptive labels, **but `<option value>` MUST stay one of those 5 enum values**.
- `projectLanguage`: MUST match `^(hi|bn|te|ta|mr|gu|kn|ml|pa|or|as|ur|en)$`. When omitted in UI, frontend silently sends `p.projectLanguage || state.profile?.preferredLanguage || getLang()`.
- `category`: `@Size(max = 80) String category` — accepts any string up to 80 chars (allowing custom Indian business types like `TEA_CHAI_STALL`, `KIRANA_GROCERY`, etc.).

### 3.5 Database Tables & Seed Data (`db/migration/`)
- **`V1__init_mvp.sql`:** `founder_profiles`, `business_projects`, `mentor_messages`, `business_plans`, `project_tasks`.
- **`V2__tools.sql`:** `suppliers`, `supplier_prices`, `loan_products`, `legal_requirements`.
- **`V3__seed_loan_products.sql`:** 20 Indian MSME / bank loan schemes (MUDRA, PMEGP, Stand-Up India, CGTMSE, public/private banks).
- **`V4__seed_legal_requirements.sql`:** Central registration/licence rules (Udyam, GST, FSSAI, Shops & Establishment, etc.).
- **`V5__seed_suppliers.sql`:** 8 synthetic `(Demo)` suppliers (`DatabaseBootIT` asserts these rows exist in DB; `frontend/js/views/suppliers.js` filters out `(Demo)` / `Synthetic demo` entries in the UI).

### 3.6 `GeminiClient.java` Behaviour
- Methods: `generate(...)`, `generateJson(...)` (`responseMimeType: application/json`), `generateFromAudioJson(...)` (strips `;codecs=...` from `audio/webm;codecs=opus` before sending `inlineData`).
- Retries up to **4 attempts** with linear backoff (`500ms * attempt`) on HTTP `429` or `5xx` (handles Gemini `503` overload spikes).
- If `GEMINI_API_KEY` is missing or all retries fail, returns `Optional.empty()` so callers switch cleanly to `LOCAL_FALLBACK` without crashing.

---

## 4. Frontend (`frontend/`) Architecture & Modules

No bundler, no React/Vite, no npm runtime dependencies. `index.html` loads `css/app.css` + Indic Google Fonts (`Sora` + `Noto Sans` scripts + `Noto Naskh Arabic`) and boots `js/app.js` as an ES module.

### 4.1 Core Plumbing (DO NOT BREAK)
- `js/config.js`: Resolves `API_BASE` (`http://localhost:8081` on local port `5173`, `location.origin` on deployed origins).
- `js/api.js`: `fetch()` wrapper with `70000ms` timeout, bearer token injection, `new URL(path, base)` resolution, structured `ApiError`, and automatic `PROFILE_NOT_READY` retry.
- `js/auth.js` & `auth-callback.js`: Loads pinned Supabase JS client (`@supabase/supabase-js` ESM CDN), PKCE OAuth (`auth-callback.html`), 6-digit OTP email sign-in, session refresh listener.
- `js/state.js`: App state (`meta`, `session`, `profile`, `cache`, `dirtyGuards`, `hooks`) + `navigate()` / `replaceHash()`.
- `js/ui.js`: DOM builder `h()` (never assigns server strings to `innerHTML`), `safeUrl()` (`http(s):` / `tel:` allowlist), `richText()` safe markdown renderer, modals, toasts, INR/date formatters, Web Speech & TTS helpers.

### 4.2 Routing & Chrome (`js/app.js`)
Hash routes resolved in `app.js`:
- `#/` → `views/landing.js` (when signed out) / `#/dashboard` (when signed in)
- `#/welcome` → `views/welcome.js` (Google OAuth + 6-digit Email OTP login)
- `#/onboarding` → `views/onboarding.js` (forced for brand-new accounts until profile saved)
- `#/dashboard` → `views/dashboard.js` (KPIs, Sales Planner Growth Studio, Suggestions, Market Map, Quick Tools)
- `#/projects` → `views/projects.js` (`+ New project`, category-illustrated cards; `?new=1` opens modal)
- `#/projects/:id?tab=mentor|plan|tasks|slides` → `views/project.js` + `views/project/{mentor,plan,tasks,slides}.js`
- `#/mentor` → `views/mentor.js` (standalone AI Mentor picker wrapper around `project/mentor.js`)
- `#/tools/suppliers` → `views/suppliers.js` (Gemini Wholesale & Mandi Lookup + `Call` / `Find shop phones` / inline & external Maps + Community quote submission)
- `#/tools/schemes` → `views/schemes.js` (Gemini AI Loan Advisor + verified directory + per-card `Explain simply`)
- `#/tools/legal` → `views/legal.js` (Central licence checklist + `Explain simply` + print/PDF & `.txt` export)
- `#/roadmap` → `views/roadmap.js` (Planned features placeholder cards)
- `#/profile?tab=details|data|security` → `views/profile.js` + `profileform.js` + `profile-data.js` + `profile-security.js`

### 4.3 Special UX Subsystems
1. **13-Language Engine (`js/i18n.js`, `js/i18n-langs.js`, `js/i18n-extra.js`, `js/langpicker.js`):**
   - Supports `hi, bn, te, ta, mr, gu, kn, ml, pa, or, as, ur, en` (with `<html dir="rtl">` for `ur`).
   - All `782` UI keys are translated across all 13 languages (`isUiFallback() === false`).
   - Clicking **Get started** on the Landing page opens `langpicker.js` first, applies `setLang()`, and navigates to `#/welcome`.
2. **Hands-Free Any-Language Voice Control (`js/voice.js`, `js/voice-gemini.js`, `js/voice-intents.js`, `js/voice-fill.js`):**
   - Floating bottom-right mic FAB on every page + inline `Speak to fill` bars (`fillBar()` / `speakToFill()`) on forms.
   - Collects active route, open modal, and visible `<input>/<select>/<textarea>` schemas (`collectScreenContext()`).
   - Captures audio via `MediaRecorder` with Web Audio RMS auto-silence detection (`rms > 0.015`, stops after `1.6s` pause or max `12s`) → sends base64 audio to `POST /api/voice/interpret` (with `SpeechRecognition` fallback).
   - Fills fields via exact `name`/`id`, `FIELD_ALIASES`, or label matching (`applyFields()`), prevents accidental self-redirect (`sameScreen`), supports cross-page `navigate` + pending `fields`, and supports up to 2 hands-free continuation turns when `submit === false`.
3. **Growth Studio Forecasting (`js/growth.js`, `js/charts.js`, `js/views/dashboard.js`):**
   - Sends a `[GROWTH_ANALYSIS]` structured JSON prompt through `api.chatSend(project.id, ...)` to reuse the existing Gemini Mentor endpoint without a separate endpoint.
   - Validates and clamps numbers (`improved` capped at `1.8 * baseline`), renders a large 6-month SVG comparison chart (`charts.js`), health gauge, area progress bars, top **Suggestions** inside `.res-side`, action cards, and risk list. Falls back cleanly to `localEstimate(...)` if Gemini returns non-JSON.
   - Persists analyses per project in `localStorage` (`bm.growth.<projectId>`).
4. **Google Maps Embed & Nearby Businesses (`js/map.js`, `js/mapcard.js`):**
   - Auto-detects business type from founder idea (`TYPES` keyword table + `[BUSINESS_TYPE]` AI helper).
   - Embeds `<iframe class="gmap-frame" src="https://maps.google.com/maps?q=...&output=embed">` directly on `#/` and `#/dashboard`, plus best-effort OpenStreetMap Nominatim/Overpass competitor count & list below it.
5. **Guided Spotlight Tour (`js/tour.js`) & Auth Overlays (`js/overlay.js`):**
   - `tour.js` highlights page elements on first visit per signed-in page (`localStorage` `bm.tour.<page>`) with `?` replay button in header/drawer.
   - `overlay.js` displays centered animated emerald spinner cards during Google/Email sign-in (`showAuthOverlay('in')`) and sign-out (`showAuthOverlay('out')`).
6. **Global Search (`js/search.js`) & Account Actions (`js/account.js`):**
   - `Ctrl + K` / header search opens a command palette across projects, saved growth reports, pages, and quick price/loan lookups.

---

## 5. Build, Test, Local Run & Deployment

### 5.1 Local Development (Windows PowerShell)
- **Run Backend Tests:**
  ```powershell
  cd "E:\BIZ MITRA\backend"
  .\mvnw.cmd -B test                 # 44 unit tests
  .\mvnw.cmd -B test -Dtest=DatabaseBootIT  # 4 EmbeddedPostgres Flyway + JPA tests
  ```
- **Start Local Backend (`http://localhost:8081`):**
  ```powershell
  cd "E:\BIZ MITRA\backend"
  .\mvnw.cmd -B spring-boot:run
  ```
- **Start Local Frontend (`http://localhost:5173`):**
  ```powershell
  cd "E:\BIZ MITRA\frontend"
  node tests/static.mjs
  ```

### 5.2 Vercel + GitHub Production Deployment
- **Repository:** `pg020/BIZ-MITRA` (`main` branch), connected to Vercel project `biz-mitra` (`prj_1oztmchoWg6Yx81f57wthlbum86J`).
- **Live URL:** `https://biz-mitra.vercel.app/`
- **`vercel.json`:** Runs Vercel Services (`frontend` static root + `backend` `runtime: "container"` using `backend/Dockerfile.vercel`).
- **Supabase URL Configuration:** Must keep `Site URL = https://biz-mitra.vercel.app` and `Redirect URLs` including `https://biz-mitra.vercel.app/**` and `https://biz-mitra.vercel.app/auth-callback.html`.
- **Note on Vercel Container Cold Starts:** Vercel container functions scale to zero after ~5 minutes idle; the first `/api/*` request after idle wakes the Spring Boot JVM container (~5–15s in `sin1`), then subsequent requests are immediate.

---

## 6. Known Gaps / Pending Work for Next Upgrades

1. **Account Deletion Endpoint (`DELETE /api/profile`):**
   - `frontend/js/account.js` (`deleteAccount()`) already calls `DELETE /api/profile` and handles `404`/`405`/`501` gracefully by offering `deleteAllProjects()` instead.
   - **To implement completely:** Add `@DeleteMapping` in `ProfileController` + cascade delete in `ProfileService` (and optionally delete the Supabase Auth user via Supabase Admin Service Role key on backend if desired).
2. **Server-Side Storage for Growth Forecasts (`bm.growth.<projectId>`):**
   - Currently Growth Studio results from `js/growth.js` live in `localStorage` per browser/device (the prompt/reply copy exists in `mentor_messages`). Adding a `growth_reports` Flyway migration + controller would sync forecasts across devices.
3. **Project Card Creation/Chat Side Effects of `[GROWTH_ANALYSIS]` & `[BUSINESS_TYPE]`:**
   - Because `growth.js` and `map.js` reuse `POST /api/projects/{id}/mentor/chat`, those structured JSON prompts appear inside `mentor_messages` (`Profile -> Your data -> Chats` count and Mentor chat history). Giving them a dedicated backend endpoint (e.g., `/api/projects/{id}/growth`) or filtering internal tag prefixes in `MentorService` would keep founder chat history cleaner.
4. **Live Community Supplier Quotes Filtering:**
   - `V5__seed_suppliers.sql` demo rows are hidden on the UI (`isDemoSupplier` filter in `suppliers.js`), while Gemini live wholesale guide cards are always returned via `POST /api/suppliers/ai-lookup`. Adding a dedicated `"Add Supplier / Market"` endpoint (`POST /api/suppliers`) would let founders register new local shops with real phone numbers beyond commenting prices on existing rows.
5. **Minor Translation Polish:**
   - `i18n-langs.js` + `i18n-extra.js` cover all `782` keys across all 13 languages natively; human native-speaker review of long technical sentences (especially Odia `or` / Assamese `as`) is recommended before wide public launch.
6. **End-to-End Mock Tests (`frontend/tests/e2e.mjs` & `mock-server.mjs`):**
   - `frontend/tests/mock-server.mjs` was part of the earlier frontend; verify or update mock routes if running `tests/e2e.mjs` against newer v5–v8 endpoints (`/api/voice/interpret`, `/api/suppliers/ai-lookup`, `/api/schemes/ai-advisor`).
