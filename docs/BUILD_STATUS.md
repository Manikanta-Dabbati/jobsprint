# JobSprint Build & Verification Status (`docs/BUILD_STATUS.md`)

**Last updated:** 2026-12-25  
**Repository location:** `S:\Projects\Ongoing\jobsprint`

---

## 1. Completed Modules

| Module | Status | Implementation Highlights |
| --- | --- | --- |
| Monorepo & Infrastructure | Completed | `backend/`, `frontend/`, `docs/`, `.github/workflows/ci.yml`, `compose.yml` (pinned tags: `mysql:8.0.40`, `axllent/mailpit:v1.21.8`, `eclipse-temurin:21.0.6_7-jre-alpine`, `node:22.14.0-alpine`, `nginx:1.27.4-alpine`), `frontend/nginx.conf` (`client_max_body_size 6m`), `.env.example`, `LICENSE`, `README.md` with live captured screenshots |
| Database Schema & Flyway | Completed | `V1__init_schema.sql` with all 17 tables, FKs, cascade rules, indexes, `DECIMAL(12,2)` salary columns, `@Version` optimistic locking, `ddl-auto: validate`, opt-in dev seeder (`DevDataSeeder`) |
| Authentication & Security | Completed | Register, login (with timing-equalized BCrypt check), logout, session restore (`/auth/me`), single-use expiring email verification & password reset tokens, password change, HttpOnly JWT + rotating refresh cookies with reuse family revocation, double-submit CSRF (`XSRF-TOKEN` / `X-XSRF-TOKEN`), bounded LRU Bucket4j auth rate limiting keyed by trusted `remoteAddr`, security filters properly scoped inside Spring Security chain after `CorsFilter`, production fail-fast `JWT_SECRET` check & `/v3/api-docs` disabled in `prod`, `management.health.mail.enabled=false` by default, `X-Request-Id` correlation, CORS allowlist |
| Dashboard | Completed | Live DB-backed summary metrics + documented definitions, date-range selector, Recharts activity & status distribution charts, recent applications, upcoming interviews, follow-ups due soon, quick-add dialog, loading/empty/error/retry states |
| Application Tracker & Notes | Completed | Full CRUD across 10 statuses, server-side JPA Specification search using correlated `EXISTS` subquery (company, role, location, skill) + multi-filters + sorting + pagination, in-place skill collection diffing (safe against unique constraint conflicts), synchronized Table & Drag-and-Drop Kanban views (with keyboard-accessible move controls), Application Details page, atomic `status_history` timeline, Notes CRUD with inline editing, duplicate warning, delete confirmation, formula-safe CSV export |
| Interviews & Calendar | Completed | Multi-round interviews per application, UTC storage + preserved IANA time zone with accurate bidirectional timezone conversion (`zonedDateTimeInputToUtcIso` / `formatDateTimeInputInZone`), prep checklists, reschedule/cancel/outcome recording (without silently changing application status), Monthly & Weekly Calendar view |
| Follow-ups & Notifications | Completed | Follow-ups CRUD + Upcoming/Due Today/Overdue/Completed views + `completedAt` recording, In-App Notification Center with unread counts & delivery audit history, idempotent `ReminderScheduler` with DB unique `dedupe_key` |
| Analytics | Completed | Monthly/weekly activity, status distribution, sources, work modes, hiring funnel, interview conversion / offer / rejection rates, avg days to first interview & offer (UTC-aligned date defaults), date-range & source filters, documented denominators, zero-data handling |
| Profile & Settings | Completed | Profile editing with in-place collection diffing & optimistic locking (`version`), validated avatar upload (PNG/JPEG/WebP + magic-byte check + external `UPLOAD_DIR` + cache-busted `avatarUrl`), Light/Dark/System theme switching persisted to server preferences, notification preferences, change password, account deletion with password + `"DELETE"` confirmation |
| Public Landing Page | Completed | Hero, product overview, features, clearly labeled sample data dashboard preview, security overview, responsive nav & footer, zero fabricated testimonials/claims |
| Optional AI Extension | Implemented (Feature-Flagged) | `AiController` + `AiService` behind `JOBSPRINT_AI_ENABLED=false`, explicit `consentGranted` validation, clear AI disclaimer, returns HTTP 503 when disabled/unconfigured (never fabricates output) |

---

## 2. Verification Results

| Check | Command | Actual Result |
| --- | --- | --- |
| Backend Compile & Tests | `cd backend && .\mvnw.cmd -B test` | **PASS** — 13 tests run, **12 passed**, 0 failed, 0 errors, 1 skipped (`TestcontainersMySqlIT` skipped because Docker Desktop daemon is offline). Verified: auth lifecycle, email verification reuse rejection, refresh rotation & reuse family revocation, logout/reset/password-change revocation, CSRF enforcement, rate limiting (429) with `X-Forwarded-For` spoofing prevention and CORS headers on security errors, cross-user IDOR isolation, validation, overlapping skill & profile updates, optimistic locking 409, atomic status history, correlated `EXISTS` skill search & pagination, notes CRUD, CSV formula escaping, interviews timezone & non-mutation of app status, follow-up completion, reminder deduplication, analytics conversion & zero-data handling, avatar magic-byte validation, cascading account deletion, `/actuator/health` UP without SMTP, and AI consent/disabled 503. |
| Backend Production Build | `cd backend && .\mvnw.cmd -B package -DskipTests` | **PASS** — Executable JAR built at `backend/target/jobsprint-backend-1.0.0.jar`. |
| Frontend Typecheck | `cd frontend && npm run typecheck` | **PASS** — 0 TypeScript errors. |
| Frontend Lint | `cd frontend && npm run lint` | **PASS** — 0 errors, 0 warnings. |
| Frontend Unit & Component Tests | `cd frontend && npm run test` | **PASS** — 4 test files, **10/10** Vitest + React Testing Library tests passed (protected routes, form validation, dashboard error/retry/empty states, dark theme switching, mobile navigation drawer, application search/create/delete confirmation, follow-up completion, IANA timezone conversion across EST/EDT/IST, and inline note editing). |
| Frontend Production Build | `cd frontend && npm run build` | **PASS** — Vite production bundle built cleanly into `frontend/dist/`. |
| Playwright E2E (Live Full Stack) | `cd frontend && $env:E2E_BROWSER_CHANNEL="chrome"; npx playwright test` | **PASS** — 1/1 end-to-end journey passed in real headless Chrome against live Spring Boot (`test` profile H2 MySQL-mode) + Vite dev proxy: registration, dashboard load, application create + overlapping skill edit, inline note create + edit, interview scheduling, follow-up create + complete, repeated profile save with overlapping skills, analytics & calendar rendering, and session persistence across reload. |
| Desktop & Mobile Visual Inspection | Playwright Chromium at `1440x900` (Light & Dark) and `390x844` (Dark) | **PASS** — Captured real screenshots in `docs/screenshots/`, confirmed dark theme persists across reloads (`DARK_PERSISTED: true`), and verified zero mobile horizontal overflow (`scrollW: 390, innerW: 390, overflow: false`). |
| Docker Compose Config Validation | `docker compose -f compose.yml config -q` | **PASS** — Exit code 0. |

---

## 3. Genuine Blockers / Unverified in Current Environment

1. **Docker Desktop Daemon Offline (`npipe:////./pipe/dockerDesktopLinuxEngine` unavailable):**
   - `TestcontainersMySqlIT` (real `mysql:8.0.40` container) was skipped (`@Testcontainers(disabledWithoutDocker = true)`). Flyway `V1__init_schema.sql` and Hibernate `ddl-auto: validate` were verified against H2 in `MODE=MySQL`, not yet against a live MySQL 8.0.40 server.
   - `docker compose up --build` and `docker build` for `backend/Dockerfile` and `frontend/Dockerfile` (including `frontend/nginx.conf` runtime proxying) could not be executed while Docker Desktop is stopped.
2. **Local MySQL 8 Credentials Not Provided & Live SMTP / Mailpit:**
   - Local `MySQL80` service rejects passwordless/default credentials, so live local MySQL 8 startup and persistence across DB restarts could not be verified without Docker or DB credentials.
   - Live Mailpit/SMTP email capture requires Docker Compose or configured SMTP credentials.
3. **Optional AI Live Provider Verification:**
   - Blocked because no external AI API key (`JOBSPRINT_AI_API_KEY`) is configured. Consent validation and disabled HTTP 503 behavior are verified by `RateLimitAndAiIntegrationTest`.
