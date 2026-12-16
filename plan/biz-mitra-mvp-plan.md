# BIZ MITRA — Build & Deploy Plan (v3 — expanded scope)

**Source docs:** `D:\College Work\hack with aditya\prompt\final_master_prompt_v3_1_java_edition.txt` (Master v3.1) and `D:\College Work\hack with aditya\mvp\.txt file MVP_Bizz_Mitra.txt` / `BIZ_MITRA_Hackathon_MVP_Java_V2.docx` (MVP spec).
**Codebase location:** `D:\College Work\hack with aditya\mvp\biz-mitra-mvp`
**Goal:** A strong, reliable, permanently-free website relatives can use anytime, anywhere as a personal business assistant.

## Decisions (confirmed with user)
- **Client:** Responsive web app — vanilla HTML5/CSS3/JS in a separate `frontend/` folder, no build tools; calls the backend API over HTTP.
- **Deploy:** **Vercel Container Runtime** (Beta, all plans incl. free Hobby) runs the Spring Boot API from a single `Dockerfile`; the static frontend is deployed separately (same repo, static host). (Verified: Vercel docs confirm Spring Boot/Java support.)
- **Database:** **Supabase free tier (PostgreSQL) ONLY** — no H2, no SQLite. Same cloud DB for local dev and production → zero SQL/migration drift. Local dev uses a separate `biz_mitra_dev` schema (or second free Supabase project) so dev never touches live relative data.
- **Auth (v3 change):** **Supabase Auth** — "Sign in with Google" (free Google OAuth client ID configured in Supabase) + **email one-time 6-digit code** (Supabase sends the verification email; no passwords, no SMS cost). Supabase issues a JWT that Spring Security validates on every request; backend links it to `founder_profile` on first sign-in. This is the **only** login path — no demo login, no backend-issued tokens. Custom OTP/password code is deleted.
- **Email delivery (v3.1 change):** **Resend as Supabase Custom SMTP** — user already owns a Resend account with a verified domain and API key. SMTP: `smtp.resend.com`, port 465/587, username `resend`, password = Resend API key, from `codes@<verified-domain>`. Configured in Supabase → Authentication → Emails → Custom SMTP (included on Free plan; lifts built-in limit from 2 emails/hour to ~30 new users/hour). Email template customized to show the 6-digit `{{ .Token }}` code (template customization on free tier requires custom SMTP — which we have). If Resend ever fails, Supabase's built-in email remains the documented fallback.
- **AI:** Gemini API **free tier** (no billing → key never expires; ≈10 RPM / ~1,500 RPD on Flash). Key only in server env vars.
- **AI fallback (user choice): Built-in local mentor** — on 429/quota errors a rule-based mentor continues in all 13 languages (labeled simplified mode) + friendly "AI resting, retry soon" state. App never breaks.
- **New tools (v3 addition):** Godown/supplier price comparison, Bank & Government schemes, Legal help — **directory + user-submitted prices** for godown (every row source-labeled), **DB seed + code** for bank/legal data (no admin dashboard now).
- **Build order (user choice):** Core MVP first (always something demoable), then the three tools, then frontend polish, tests, deploy.
- **Timeline:** Milestone gates, not days.

---

## 1. Scope (the vertical slice, v3)

1. Welcome: Login / Register / **"Talk to AI – Hands-Free Start"** + 13-language picker (Hindi, Bengali, Telugu, Tamil, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Odia, Assamese, Urdu, English), auto language detection.
2. **Real auth:** Google sign-in + email 6-digit code via Supabase Auth → JWT; profile fields (age, gender, language, assistance mode) collected on first sign-in.
3. Dashboard with **Manual ↔ Automatic (Simple Slides)** toggle.
4. Business Projects CRUD — strict user isolation, archive/reopen.
5. **AI Founder Mentor**: Gemini backend-only, founder's language, simple words, clarifying questions, project-only context; local fallback when quota exhausted.
6. **Editable Business Plan**: Executive Summary, Target Customers, Revenue Model, 3-Tier Capital Sensitivity (Recommended / Over-Investment / Under-Investment), Risks vs Non-Risks — labeled Founder-Provided / AI-Suggestion / Assumption; persist.
7. **Task tracker**: create → TODO/IN_PROGRESS/DONE → reopen persists.
8. **Godown/Supplier Price Comparison (new):** searchable directory of suppliers/godowns/warehouses — material, unit price, distance, contact; **user-submitted price updates**; every row labeled **Verified Quote / Community Submitted / AI Estimate** with date; one-tap `tel:` call + Google Maps directions link (no paid Maps API — plain links). Guardrail: never present estimates as live shop prices.
9. **Bank & Government Schemes (new):** seeded tables for MUDRA (Shishu/Kishore/Tarun), PMEGP, Stand-Up India, CGTMSE + public/private bank loan products (SBI, BoB, PNB, Canara, Union, Indian, HDFC, ICICI, Axis, Kotak, Federal…): amount range, interest range + type, tenure, fees, collateral, eligibility, documents, **official apply links**, source + last-verified date. Auto-surfaces **Women** and **Senior Citizen (60+)** schemes from profile. Rule-based loan matcher + Gemini explains in simple language. Never invent rates/eligibility; never promise approval.
10. **Legal Help (new):** business structure selector (Sole Prop / Partnership / LLP / Pvt Ltd) + business type + state → applicable license checklist (Udyam/MSME, GST, FSSAI, Shops & Establishments, Trade Licence, land-use, tax reg., fire/pollution NOC where applicable) with official links, renewal deadlines, local authorities, downloadable checklist; simple regional-language explanations; professional-review disclaimer.
11. **"Coming in Future Phases"** cards: 10-min video engine, live crowdsourced godown feeds, live bank rate feeds, 3D design studio, founder memory — never faked.

**Guardrails:** truthful Loading/Saving/Saved/Error/Retry (200/201 only after commit) · zero fabricated stats · secrets only in env vars · Gemini only via backend · source + verification dates on all bank/scheme/legal/price data · feature-status register in README.

---

## 2. Architecture

```
Browser (any device) ──► Static frontend app (separate `frontend/`, vanilla HTML/CSS/JS)
   └── HTTPS + Bearer JWT ──► Spring Boot 3 (Java 21) on Vercel Container Runtime
                                ├── /api/** REST (JWT validated vs Supabase Auth)
                                ├── Supabase Auth: Google OAuth + email 6-digit code
                                ├── Gemini client (env GEMINI_API_KEY) ──► free tier
                                │        └── on 429/5xx ──► LocalMentor fallback (13 languages)
                                └── JPA + Flyway ──► Supabase PostgreSQL (dev + prod, single engine)
```

- **Port:** `server.port=${PORT:8080}` (Vercel sets `$PORT`).
- **Image:** multi-stage Docker (Maven build → Eclipse Temurin JRE slim), within Vercel Container Registry limits.
- **Secrets:** `GEMINI_API_KEY`, Supabase DB URL/user/password, Supabase URL/anon-key, Supabase JWT secret (or JWKS) — Vercel env vars only; `.env.example` placeholders locally; never in Git.

### Project structure
```
biz-mitra-mvp/
├── backend/                 # Spring Boot API (pom.xml, Dockerfile, .env.example)
│   └── src/main/
│       ├── java/com/bizmitra/
│       │   ├── BizMitraApplication.java
│       │   ├── config/        # SecurityConfig, GeminiClientConfig, SupabaseConfig, CorsConfig
│       │   ├── security/      # SupabaseJwtService (validates Supabase JWT), AuthenticatedUser helper
│       │   ├── controller/    # Auth, Profile, Project, Mentor, Plan, Task,
│       │   │                  # SupplierPrice, Scheme, Legal controllers
│       │   ├── service/       # ProjectService, AiMentorService, LocalMentorService,
│       │   │                  # BusinessPlanService, TaskService, SupplierPriceService,
│       │   │                  # SchemeService, LegalService, ProfileService
│       │   ├── repository/    # one per entity
│       │   ├── entity/        # see §3
│       │   ├── dto/           # validated request/response DTOs
│       │   └── exception/     # GlobalExceptionHandler → structured JSON errors
│       └── resources/
│           ├── application.yml        # env-only secrets; Supabase datasource (same config dev & prod)
│           └── db/migration/          # V1__init_mvp.sql, V2__tools.sql (Flyway, ordered)
└── frontend/                # separate static app (vanilla HTML/CSS/JS, no build tools)
    ├── index.html
    ├── auth-callback.html
    ├── css/app.css
    └── js/                  # config, i18n, ui, api, app, views/
```

### Database schema

**Core (V1 — MVP spec §03):**
- `founder_profiles`: UUID, **supabase_user_id (unique)**, full_name, preferred_language, auto_detect_language, age, gender, assistance_mode, created_at *(phone/email owned by Supabase Auth — we no longer store passwords or OTPs)*
- `business_projects`: UUID, user_id FK, name, category, description, location, estimated_budget DECIMAL, project_language, stage, archived, updated_at
- `mentor_messages`: UUID, project_id FK, sender, content, detected_language, input_mode, **source (GEMINI/LOCAL_FALLBACK)**, created_at
- `business_plans`: UUID, project_id FK, 7 text sections + confirmed_facts_json, version_number, updated_at
- `project_tasks`: UUID, project_id FK, title, description, status, due_date, updated_at

**New tools (V2):**
- `suppliers`: UUID, name, type (SHOP/WHOLESALER/GODOWN/WAREHOUSE/MANUFACTURER), materials TEXT[], location, lat/lng (nullable), phone, created_by (nullable for seed rows), created_at
- `supplier_prices`: UUID, supplier_id FK, material, unit, price DECIMAL, **source_type (VERIFIED_QUOTE / COMMUNITY_SUBMITTED / AI_ESTIMATE)**, note, submitted_by, last_verified_at
- `loan_products`: UUID, provider, provider_type (PUBLIC_BANK/PRIVATE_BANK/GOVT_SCHEME), name, scheme_tier (e.g. MUDRA Shishu/Kishore/Tarun), amount_min/max, interest_rate_range, rate_type, tenure, fees, collateral, eligibility, documents, apply_url, source, last_verified_date, demographic_tags (WOMEN/SENIOR/ALL)
- `legal_requirements`: UUID, business_structure, business_category (nullable=all), state (nullable=all), license_name, authority, applicability_rule, renewal_period, official_url, notes

### Auth flows (v3.1 detail)

**A. Email 6-digit code:**
1. Frontend `supabase.auth.signInWithOtp({ email })` → Supabase generates code → sends via **Resend SMTP** → inbox.
2. User enters code → frontend `verifyOtp({ email, token, type:'email' })` → Supabase returns session JWT.
3. (Supabase handles resend/rate-limit UX; UI hints to check Spam/Promotions.)

**B. Google sign-in:**
1. One-time: Google Cloud OAuth Client ID (Web) with redirect URI `https://<ref>.supabase.co/auth/v1/callback` pasted into Supabase → Providers → Google (Client ID + Secret).
2. Frontend `signInWithOAuth({ provider:'google', redirectTo:'/auth/callback' })` → Google consent → Supabase callback → `/auth/callback` page exchanges code → same session JWT.

**Shared backend validation (one path for both):**
- Frontend attaches `Authorization: Bearer <supabase JWT>` to every `/api` call.
- Spring Security `oauth2-resource-server` validates signature/expiry against Supabase JWKS (`https://<ref>.supabase.co/auth/v1/.well-known/jwks.json`); legacy projects: HS256 with the project JWT secret instead (config-only difference).
- `sub` claim = Supabase user id → `POST /api/auth/session` first-call: find-or-create `founder_profiles` row (collect age/gender/language/profile in a quick step).
- **No demo login:** the backend never issues tokens. Only Supabase-issued access tokens (Google or email code) are accepted.
- Never store Google passwords or OTP codes; codes never reach our logs or the AI.

### REST API
Existing (MVP §04): `POST /api/auth/session` (alias `POST /api/auth/callback`; validates the Supabase JWT from Google/email login, creates/loads profile) · `GET|PUT /api/profile` · `GET|POST /api/projects` · `GET|PUT|DELETE /api/projects/{id}` · `GET|POST /api/projects/{id}/mentor/chat` · `POST /api/projects/{id}/plan/generate` · `GET|PUT /api/projects/{id}/plan` · `GET|POST /api/projects/{id}/tasks` · `PATCH|DELETE /api/projects/{id}/tasks/{taskId}`

New (v3):
- `GET /api/suppliers?material=&location=` — directory search with prices + source labels
- `POST /api/suppliers/{id}/prices` — authenticated user submits/updates a price (source=COMMUNITY_SUBMITTED, timestamped)
- `GET /api/schemes?category=BANK|GOVT&demographic=WOMEN|SENIOR&amount=` — filterable scheme/loan list
- `GET /api/schemes/{id}` — full detail + official link + verification date
- `GET /api/legal/checklist?structure=&category=&state=` — applicable license checklist
- `POST /api/legal/explain/{requirementId}` — optional Gemini simple-language explanation (same fallback rules)

All non-auth routes: JWT (Supabase-issued, validated server-side) + ownership check on every query/mutation.

### AI resilience design
1. One Gemini call per user message; compact context (project facts + last N messages).
2. Exponential backoff on transient errors; **429 = expected, not exceptional**.
3. **LocalMentorService fallback**: language detection + warm simple reply + one clarifying question from topic templates (idea, capital, customers, location, next step); persisted with `source=LOCAL_FALLBACK`.
4. UI: "AI is resting (free quota) — simplified answers meanwhile / Retry in a minute". Never a stack trace.
5. Scheme/legal explanations use the same Gemini-or-fallback path; base checklist/scheme data is static DB content and always works without AI.

---

## 3. Milestone gates (build order — core first, then tools)

| Milestone | Deliverable | Gate to pass |
|---|---|---|
| **M0 Skeleton** | Maven project, packages, env-only `application.yml`, `.env.example`, Flyway `V1__init_mvp.sql`, Supabase dev schema wired | app boots, schema created against Supabase |
| **M1 Supabase Auth** | Google + email-code login flow (frontend uses Supabase JS for the flow; **Resend custom SMTP delivers codes**), backend JWT validation + session bootstrap, profile endpoints, security config | real Google login works locally; **6-digit code arrives via Resend** and verifies; user B denied on user A's data; no OTP/password stored by us |
| **M2 Projects** | CRUD + Bean Validation + archive, user-scoped queries | create → refresh → persists |
| **M3 AI Mentor** | Gemini client + system prompt + language detection + **backoff + LocalMentor fallback** | Hindi in → Hindi out; **works with GEMINI_API_KEY disabled** |
| **M4 Plan & Tasks** | plan generate/save with labels + version bump; task CRUD/status | generate → edit → save → refresh persists; task TODO → DONE → persists |
| **M5 Three tools** | Suppliers/prices directory + submission + source labels + call/map links; seeded bank & govt schemes with filters (incl. Women/Senior); legal checklist generator + disclaimers | search a material → labeled prices appear; submit a price → persists with COMMUNITY_SUBMITTED label; filter schemes by amount/demographic; checklist correct for 3 sample business/state combos |
| **M6 Frontend** | Welcome + language picker + "Talk to AI"; Google/email auth screens; Manual/Automatic toggle; Simple Slides (one action/slide, big icons, TTS, voice commands); chat; plan editor; tasks; **godown / schemes / legal pages**; roadmap cards; honest states | full journey in browser, zero console errors |
| **M7 Tests** | JUnit/MockMvc: acceptance flow, cross-user isolation, DTO validation, duplicate submission, scheme filters, legal checklist rules, local-mentor tests | suite green |
| **M8 Deploy** | `Dockerfile`, Supabase prod run of migrations, Vercel env vars + container deploy, seed synthetic demo data (suppliers, schemes, legal rules), verify Google OAuth redirect on prod domain | live URL works from a phone; Google + email-code login work in production; fallback verified by breaking the key |

### Acceptance test (must pass before calling it done)
1. Welcome → switch language / "Talk to AI" · 2. **Google sign-in AND email-code sign-in both create a working session (no demo login)** · 3. Manual ↔ Automatic toggle clean · 4. create project → refresh → reloads · 5. incomplete idea in Hindi/Bengali/Telugu → same-language simple reply + clarifying question · 6. generate plan (3-tier capital sensitivity) → edit → save → refresh persists · 7. task create → done → refresh persists · 8. **search godown prices → rows show source labels; submit own price → persists** · 9. **schemes list filters by amount/women/senior; official links + verification dates visible** · 10. **legal checklist correct for chosen structure/category/state with official links** · 11. "Coming in Future Phases" cards labeled, not broken.

---

## 4. Deployment runbook (M8)
1. **Supabase:** create free project → enable **Google** + **Email** auth providers → configure **Custom SMTP = Resend** (`smtp.resend.com`, port 465, user `resend`, password = Resend API key, from `codes@<verified-domain>`) → customize email template with 6-digit `{{ .Token }}` → set production Site URL / redirect URLs to the Vercel domain → copy DB credentials + URL + anon key + JWKS/JWT settings → set Vercel env vars.
2. **Google Cloud:** create free OAuth client ID, add Supabase's redirect URI, paste client ID/secret into Supabase.
3. **Vercel:** import Git repo → framework Container → env vars (`GEMINI_API_KEY`, `SUPABASE_DB_*`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_JWT_SECRET`, `SPRING_PROFILES_ACTIVE=prod`) → `vercel deploy`.
4. Verify: health endpoint, Flyway ran, **Google + email-code login on prod domain**, Gemini call, **quota-fallback works** (test with invalid key once).
5. Seed synthetic demo data (suppliers/prices, schemes, legal rules — clearly synthetic).
6. Share URL; document free-tier caveats in README (Gemini limits, Resend 3,000/month + 100/day email limits, Supabase 500 MB, Vercel Hobby limits).

## 5. Ongoing reliability rules
- Never show "Saved" before HTTP 200/201 after DB commit.
- Structured errors only — no internals leaked.
- All counts from DB; honest empty states.
- Every bank/scheme/legal/price row shows source + last-verified date; AI estimates labeled as estimates.
- Feature-status register: Feature | Status (Not Started/In Progress/Implemented/Tested/Blocked/Deferred) | Acceptance criteria | Evidence.
- Consent + synthetic data for anything personal; export/delete hooks noted for later.

## 6. Deferred (label only in MVP)
Real SMS OTP / Android SMS Retriever · plan version history/diff · Financial Planner sensitivity tool · Risk Assessment module · live crowdsourced price feeds & admin approval flow · live bank rate feeds & admin dashboard · 10-min emotion video engine · 3D design studio · founder memory · full 22-language localization.
