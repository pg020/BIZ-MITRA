# BIZ MITRA — Backend

Spring Boot 3 / Java 21 REST API for the BIZ MITRA founder assistant: Supabase auth, business projects,
AI mentor with an always-available local fallback, editable business plan, tasks, supplier/godown prices,
bank & government scheme directory, and a legal licence checklist.

The frontend is built separately by another agent. The API contract for that frontend lives in
[`../docs/API_CONTRACT.md`](../docs/API_CONTRACT.md). Interactive docs: `/swagger-ui.html`.

## Stack

- Java 21, Spring Boot 3.3, Maven
- Spring Security + `oauth2-resource-server` (Supabase JWT via JWKS or legacy HS256 secret)
- Spring Data JPA + Flyway + PostgreSQL (Supabase)
- Gemini free tier, server-side only, with a deterministic local fallback on quota/transport errors

## Prerequisites

- JDK 21
- Maven 3.9+ **or** just use the included wrapper (`./mvnw`, `.\mvnw.cmd` on Windows)
- A Supabase project (PostgreSQL + Auth)

## Local setup

```powershell
cd backend
Copy-Item .env.example .env
# fill SUPABASE_DB_URL / USER / PASSWORD, SUPABASE_URL, SUPABASE_ANON_KEY,
# SUPABASE_JWT_SECRET (legacy only), GEMINI_API_KEY
.\mvnw.cmd spring-boot:run
```

Open `http://localhost:8080/actuator/health` to confirm the API is up. The frontend runs separately and
talks to this service over HTTP.

The app reads `backend/.env` automatically (`spring.config.import`), and real environment variables
override it. Default port: `8080` (`PORT` overrides).

Useful URLs:

- Health: `http://localhost:8080/actuator/health`
- Swagger UI: `http://localhost:8080/swagger-ui.html`
- OpenAPI JSON: `http://localhost:8080/v3/api-docs`

### Database

Flyway creates the schema and seeds the tool directories:

| Migration | Contents |
|---|---|
| `V1__init_mvp.sql` | founder_profiles, business_projects, mentor_messages, business_plans, project_tasks |
| `V2__tools.sql` | suppliers, supplier_prices, loan_products, legal_requirements |
| `V3__seed_loan_products.sql` | MUDRA / PMEGP / Stand-Up India / CGTMSE + public/private bank products |
| `V4__seed_legal_requirements.sql` | central licence checklist rules |
| `V5__seed_suppliers.sql` | synthetic supplier demo rows with clearly labelled prices |

Schemas are validated on boot (`ddl-auto=validate`), so a migration/entity mismatch fails fast.

> **Data honesty:** seed supplier rows are synthetic demo data and say so in every price note.
> Scheme/legal rows carry a source and `lastVerifiedDate` (currently `2026-12-10`, compiled from
> official portals). Rates are written as "as per lender" wherever they vary. Re-verify before relying
> on any figure and keep the dates current.

## Supabase Auth setup

1. Create a Supabase project.
2. Authentication → Providers: enable **Email** and **Google**.
   - Google: create a Google Cloud OAuth Web client, add `https://<ref>.supabase.co/auth/v1/callback`
     as the redirect URI, paste the client ID/secret into Supabase.
3. Authentication → Emails → SMTP: use Resend (`smtp.resend.com`, port 465, user `resend`,
   password = Resend API key, sender `codes@<verified-domain>`).
4. Customize the email template to show the 6-digit `{{ .Token }}`.
5. Authentication → URL Configuration: set Site URL and redirect URLs to the frontend domain.
6. Copy the project URL, public anon key, DB credentials and JWT settings into `.env`. Modern Supabase
   projects use JWKS (ES256); legacy projects use `SUPABASE_JWT_SECRET` (HS256). Both are supported.
7. Set the frontend origin as the Supabase Site URL and redirect URL. If the frontend uses Google
   sign-in, point it at the frontend's own callback route.

Protected endpoints validate the Supabase token and require `POST /api/auth/session` once per user.
This is the only login path: there is no demo login and the backend never issues its own tokens.

## Environment variables

See [`.env.example`](.env.example). Never commit `.env`.

| Variable | Purpose |
|---|---|
| `PORT` | HTTP port (Vercel sets it) |
| `APP_CORS_ORIGINS` | Comma-separated frontend origins |
| `SUPABASE_DB_URL` / `_USER` / `_PASSWORD` | PostgreSQL connection |
| `DB_SCHEMA` | Schema for Flyway/JPA (default `public`) |
| `SUPABASE_URL` | Project URL (used for JWKS + issuer); required |
| `SUPABASE_ANON_KEY` | Public anon key exposed to the browser via `/api/meta`; required for login |
| `SUPABASE_JWT_SECRET` | Legacy HS256 secret (only for older projects) |
| `SUPABASE_JWT_ISSUER` / `_AUDIENCE` | Optional overrides (audience default `authenticated`) |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | Gemini free-tier access, server-side only |

## Tests

```powershell
.\mvnw.cmd test                          # fast unit suite (no database needed)
.\mvnw.cmd test -Dtest=DatabaseBootIT    # full end-to-end test on a throwaway embedded PostgreSQL
```

`mvn test` covers language detection, all 13 local-mentor languages, mentor fallback + persistence,
plan 3-tier capital fallback + founder-edit labelling, project ownership isolation, task status rules,
scheme filters, supplier price labelling, legal checklist normalisation/explain fallback, and the
Supabase token rules (HS256/JWKS routing, audience/issuer/expiry/signature rejection, fail-fast when
auth is unconfigured).

`DatabaseBootIT` (opt-in, named `*IT` so it is not part of the default run) boots the whole app against
a temporary PostgreSQL 14 server: Flyway applies all 5 migrations, Hibernate `ddl-auto=validate` must
accept the schema, then it signs a Supabase-format token, calls `POST /api/auth/session`, and exercises
profile, project CRUD, Hindi mentor fallback, plan generation, task PATCH, supplier search, scheme
filters/explain and the legal checklist over real HTTP. It also checks the public `/api/meta` auth flags.
No Docker or live Supabase account is required — the embedded server is stopped automatically.

Last verified locally: `2026-12-11`, 38 unit tests + 4 DatabaseBootIT tests, all green.

## Feature status

| Feature | Status | Acceptance evidence |
|---|---|---|
| M0 Skeleton (pom, config, Flyway, security) | Verified with real Postgres | `DatabaseBootIT`: Flyway v1–v5 applied, Hibernate schema validation passed |
| M1 Supabase Google/email login + session + profile | Verified live (Google OAuth + Resend 6-digit OTP + JWKS) | Both Google Sign-In and Resend SMTP 6-digit OTP → Supabase JWT → `/api/auth/session` → `/api/profile` verified in live browser + `DatabaseBootIT` |
| M2 Projects CRUD + archive | Verified | create/list/get/delete + ownership tests |
| M3 Mentor + Gemini + local fallback | Verified live (`gemini-3.5-flash-lite` + fallback) | Live Gemini AI mentor reply (`AI mentor` badge) + Hindi `LOCAL_FALLBACK` both verified in browser; history persisted |
| M4 Plan + tasks | Verified | 8-section 3-tier capital plan + `FOUNDER_PROVIDED` edit; task TODO→DONE→TODO over PATCH |
| M5 Suppliers/schemes/legal tools | Verified (seed data) | filters, source labels, 8 suppliers, 20 schemes, scheme `explain`, legal checklist |
| M6 Frontend | Implemented & verified live | Full browser flow against live API (`http://localhost:5173` → `http://localhost:8081`), `0` console/HTTP errors |
| M7 Tests | Unit + embedded-DB e2e green | 38 unit tests + `DatabaseBootIT` (4 tests) |
| M8 Deploy (Dockerfile/Vercel/Supabase prod) | Dockerfile ready; deploy pending | – |

## Deploy notes (M8)

- `Dockerfile` is multi-stage (Maven build → Temurin 21 JRE alpine). Vercel Container Runtime can run it
  as-is; set the env vars in Vercel and keep `SPRING_PROFILES_ACTIVE=prod`.
- The frontend is a separate app. Set `APP_CORS_ORIGINS` to its origin, and use the API base URL in the
  frontend. The backend sends only the public Supabase anon key from `/api/meta`.
- Make sure `SUPABASE_DB_URL` uses the pooler connection string suitable for containers.
- Run Flyway migrations against the production Supabase project before sharing the URL.
- Test quota fallback once with an invalid `GEMINI_API_KEY` (the app must stay usable).
- Spring Boot is pinned to 3.3.4; review upgrading to a currently supported line before a long-lived
  public deployment.
