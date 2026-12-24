# JobSprint

**Your job search, organized.**

JobSprint is a full-stack job search management platform built with **React, TypeScript, Tailwind CSS, Java 21, Spring Boot 3, Flyway, and MySQL 8**. It brings job applications, status timelines, notes, multi-round interviews, calendars, follow-up reminders, hiring analytics, and profile settings into a single SaaS workspace.

---

## Problem Statement

Job seekers often juggle dozens of active roles across spreadsheets, calendar apps, sticky notes, and email threads—making it easy to miss recruiter follow-ups, lose track of interview rounds across time zones, or guess which application sources actually convert. JobSprint replaces fragmented tracking with a structured, secure, database-backed workspace with transparent hiring funnel analytics.

---

## Core Features

- **Authentication & Account Security**
  - Registration, login, logout, and automatic session restoration
  - Expiring single-use email verification and password reset tokens
  - Password change and permanent self-service account deletion with cascade cleanup
  - Short-lived JWT access tokens + rotating refresh tokens in `HttpOnly` cookies (never stored in `localStorage`)
  - Refresh token reuse detection (family revocation), double-submit CSRF protection, BCrypt password hashing, and per-endpoint authentication rate limiting
  - Generic authentication error messages to prevent email enumeration
- **Live Personalized Dashboard**
  - Database-backed metrics (Total, Submitted, Under Review, Upcoming Interviews, Offers, Rejected, Pending & Overdue Follow-ups) with documented definitions
  - Date-range filtering (`All time`, `30 days`, `90 days`, `YTD`), activity chart, status distribution chart, recent applications, upcoming interviews, and follow-ups due soon
- **Application Tracker**
  - Full CRUD across 10 statuses (`Saved` → `Accepted` / `Rejected` / `Withdrawn`), compensation ranges (`DECIMAL`), skills, work mode, employment type, source, and posting URL
  - Server-side search (company, role, location, skill), multi-faceted filtering, sorting, and pagination
  - Synchronized **Table** and **Drag-and-Drop Kanban** views (with keyboard-accessible status move controls)
  - Atomic status history timeline, multiple notes per application, duplicate application warnings, confirmation before deletion, and formula-safe CSV export
- **Interviews & Calendar**
  - Multi-round interview scheduling per application with preparation checklists, outcomes, reschedule/cancel actions, UTC storage, and preserved IANA time-zone display
  - Unified Monthly and Weekly calendar displaying both interviews and follow-ups
- **Follow-ups & Notifications**
  - Upcoming, Due Today, Overdue, and Completed follow-up views with completion timestamps
  - In-app notification center with unread badges, delivery history audit log, and idempotent reminder scheduling with database-enforced deduplication
- **Hiring Analytics**
  - Monthly/weekly activity trends, status distribution, application sources, work modes, hiring funnel, interview conversion rate, offer rate, rejection rate, and average days to first interview / offer
  - Explicit denominator documentation and zero-data safe rendering
- **Profile, Settings & Optional AI Extension**
  - Validated profile picture upload (PNG/JPEG/WebP, magic-byte check, external storage directory), career preferences, Light / Dark / System theme switching, and notification settings
  - Feature-flagged optional AI assistant (`JOBSPRINT_AI_ENABLED=false` by default) requiring explicit user consent and server-side API credentials

---

## Screenshots (Captured from Running Application)

| Public Landing Page (Light) | Live Dashboard (Light) |
| --- | --- |
| ![JobSprint Landing Page](docs/screenshots/landing-light.png) | ![JobSprint Dashboard](docs/screenshots/dashboard-light.png) |

| Application Tracker — Kanban View | Hiring Analytics (Dark Theme) |
| --- | --- |
| ![JobSprint Kanban](docs/screenshots/applications-kanban-light.png) | ![JobSprint Analytics Dark](docs/screenshots/analytics-dark.png) |

| Mobile Dashboard (390px Dark Theme) |
| --- |
| ![JobSprint Mobile Dashboard](docs/screenshots/mobile-dashboard-dark.png) |

---

## Architecture

```mermaid
flowchart LR
    Browser["React + Vite + TypeScript SPA<br/>(TanStack Query · Tailwind · Recharts)"]
    Nginx["Nginx / Vite Dev Proxy"]
    API["Spring Boot 3.4 API (Java 21)<br/>JWT + Refresh Cookies · CSRF · Rate Limiter"]
    Scheduler["Idempotent Reminder Scheduler"]
    DB[("MySQL 8<br/>Flyway Migrations")]
    Storage[("External Upload Storage<br/>UPLOAD_DIR")]
    Mail["SMTP / Mailpit (Local)"]

    Browser -->|"HTTPS + HttpOnly Cookies + X-XSRF-TOKEN"| Nginx
    Nginx -->|"/api/v1/*"| API
    API --> DB
    API --> Storage
    API --> Mail
    Scheduler --> DB
    Scheduler --> Mail
```

---

## Entity Relationship Diagram

```mermaid
erDiagram
    users ||--o{ refresh_sessions : has
    users ||--o{ email_verification_tokens : has
    users ||--o{ password_reset_tokens : has
    users ||--|| user_preferences : has
    users ||--o{ user_skills : has
    users ||--o{ user_target_roles : has
    users ||--o{ user_preferred_locations : has
    users ||--o{ job_applications : owns
    users ||--o{ notifications : receives
    users ||--o{ notification_deliveries : audits

    job_applications ||--o{ application_skills : tags
    job_applications ||--o{ application_notes : contains
    job_applications ||--o{ status_history : tracks
    job_applications ||--o{ interviews : schedules
    job_applications ||--o{ follow_ups : reminds

    interviews ||--o{ interview_checklist_items : includes
    notifications ||--o{ notification_deliveries : logs
```

---

## Technology Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, Vite 6, TypeScript 5.7, React Router 6, Tailwind CSS 3.4, TanStack Query 5, React Hook Form + Zod, Recharts, Lucide React, Vitest, React Testing Library, Playwright |
| **Backend** | Java 21 LTS, Spring Boot 3.4.3, Spring Web, Spring Security, Spring Data JPA, Jakarta Bean Validation, Bucket4j, JJWT 0.12.6, SpringDoc OpenAPI / Swagger UI, Maven Wrapper |
| **Database & Infra** | MySQL 8 (`mysql:8.0.40`), Flyway migrations, Mailpit (`axllent/mailpit:v1.21.8`), Docker & Docker Compose, GitHub Actions CI |

---

## Local Setup

### Prerequisites
- **Option A (Recommended — Full Stack via Docker):** Docker Desktop / Docker Engine with Docker Compose v2
- **Option B (Local Runtimes):** Java 21 LTS, Node.js 22+, MySQL 8.0+

### Option A: One-Command Docker Startup

```bash
cp .env.example .env
# Edit .env if you want to customize credentials or enable JOBSPRINT_SEED_ENABLED=true
docker compose up --build
```

Services started:
- **Frontend:** `http://localhost:5173`
- **Backend API:** `http://localhost:8080/api/v1`
- **Swagger UI (dev profile):** `http://localhost:8080/swagger-ui.html`
- **Mailpit Web Inbox (local email testing):** `http://localhost:8025`
- **MySQL 8:** `localhost:3306` (persisted in `mysql_data` volume)

### Option B: Run Backend and Frontend Locally (without Docker)

1. Create a MySQL 8 database named `jobsprint` and user credentials matching `.env`.
2. Start the backend:
   ```bash
   cd backend
   ./mvnw spring-boot:run   # On Windows PowerShell: .\mvnw.cmd spring-boot:run
   ```
   Flyway automatically applies `V1__init_schema.sql` on startup.
3. Start the frontend in a second terminal:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
4. Open `http://localhost:5173`.

---

## Environment Variables

Copy `.env.example` to `.env` and configure:

| Variable | Description | Default / Example |
| --- | --- | --- |
| `SPRING_PROFILES_ACTIVE` | Active profile (`dev` or `prod`) | `dev` |
| `DB_URL` | MySQL 8 JDBC URL (UTC timezone) | `jdbc:mysql://localhost:3306/jobsprint?...` |
| `MYSQL_USER` / `MYSQL_PASSWORD` | Application DB credentials | `jobsprint_app` / *required* |
| `JWT_SECRET` | HS256 signing key (min 32 bytes; use high-entropy secret in prod) | *required in prod* |
| `JWT_ACCESS_EXPIRATION_MINUTES` | Short-lived access token lifetime | `15` |
| `JWT_REFRESH_EXPIRATION_DAYS` | Rotating refresh token lifetime | `14` |
| `COOKIE_SECURE` | Set `true` behind HTTPS in production | `false` (dev) / `true` (prod) |
| `COOKIE_SAME_SITE` | Cookie `SameSite` attribute | `Lax` |
| `APP_BASE_URL` | Frontend origin used in verification/reset links | `http://localhost:5173` |
| `CORS_ALLOWED_ORIGINS` | Comma-separated allowed browser origins | `http://localhost:5173` |
| `MAIL_ENABLED` | Enable SMTP dispatch (`false` disables real emails) | `true` (Docker/Mailpit) |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_FROM` | SMTP server configuration | `localhost` / `1025` / `no-reply@jobsprint.local` |
| `UPLOAD_DIR` | External directory for profile avatar uploads | `./data/uploads` |
| `JOBSPRINT_SEED_ENABLED` | Opt-in dev demo data seed (never active in `prod`) | `false` |
| `JOBSPRINT_AI_ENABLED` | Feature flag for optional AI endpoints | `false` |
| `JOBSPRINT_AI_API_URL` / `JOBSPRINT_AI_API_KEY` / `JOBSPRINT_AI_MODEL` | Optional server-side OpenAI-compatible AI provider settings | unset |
| `VITE_API_BASE_URL` | Frontend API base path | `/api/v1` (proxy) or `http://localhost:8080/api/v1` |

---

## Opt-in Demo Data (Development Only)

JobSprint never seeds demo users into production. To populate fictional sample applications, notes, interviews, and follow-ups locally, start the backend with `SPRING_PROFILES_ACTIVE=dev` and `JOBSPRINT_SEED_ENABLED=true`.

- **Fictional Dev Account:** `alex.rivera@example.test` / `DemoPass123!`

---

## API Documentation

Base path: `/api/v1`. OpenAPI 3 specification is served at `/v3/api-docs` and interactive Swagger UI at `/swagger-ui.html` (disabled by default in `prod` profile).

Key endpoint groups:
- **Auth:** `POST /auth/register`, `/login`, `/logout`, `/refresh`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password`, `PATCH /auth/password`, `GET /auth/me`
- **Applications:** `POST/GET /applications`, `GET/PUT/DELETE /applications/{id}`, `PATCH /applications/{id}/status`, `GET /applications/{id}/history`, `GET /applications/check-duplicate`, `GET /applications/export`
- **Notes:** `POST/GET /applications/{id}/notes`, `PUT/DELETE /notes/{id}`
- **Interviews:** `POST /applications/{id}/interviews`, `GET /interviews`, `GET/PUT/DELETE /interviews/{id}`
- **Follow-ups:** `POST /applications/{id}/follow-ups`, `GET /follow-ups`, `PATCH/DELETE /follow-ups/{id}`
- **Dashboard & Analytics:** `GET /dashboard/summary`, `/recent-applications`, `/upcoming-interviews`; `GET /analytics/activity`, `/status-distribution`, `/sources`, `/funnel`, `/conversion`
- **Notifications & Profile:** `GET /notifications`, `PATCH /notifications/{id}/read`, `POST /notifications/read-all`, `GET /notifications/deliveries`; `GET/PATCH/DELETE /users/me`, `POST/GET/DELETE /users/me/avatar`, `GET/PUT /users/me/preferences`
- **Optional AI:** `GET /ai/status`, `POST /ai/summarize-jd`, `/extract-skills`, `/match-resume`, `/interview-questions`, `/draft-follow-up`

---

## Running Tests

### Backend (JUnit 5, Spring MockMvc, Flyway, Testcontainers MySQL)
```bash
cd backend
./mvnw test        # Runs unit + MockMvc integration tests + Testcontainers MySQL (when Docker is running)
./mvnw package     # Builds executable production JAR
```

### Frontend (TypeScript, ESLint, Vitest, React Testing Library, Vite Build)
```bash
cd frontend
npm run typecheck
npm run lint
npm run test
npm run build
```

### End-to-End (Playwright)
Start the backend and frontend (or `docker compose up`), then run:
```bash
cd frontend
npx playwright install chromium
npm run test:e2e
```

---

## Security Design

- **Identity & Ownership:** User ID is always derived from the validated JWT session principal—never from request bodies or query parameters. All repositories scope queries by `userId` and return HTTP 404 on unauthorized IDs to avoid IDOR leaks.
- **Token Expiry & Revocation:** Access JWTs expire after 15 minutes; refresh sessions expire after 14 days, rotate on every use, and revoke entire token families on reuse detection as well as on logout, password reset, and password change.
- **CSRF & CORS:** Cookie-authenticated mutating calls require `X-XSRF-TOKEN` matching `XSRF-TOKEN`. CORS restricts origins explicitly via `CORS_ALLOWED_ORIGINS`.
- **Safe Uploads & Exports:** Avatar uploads validate MIME type, magic bytes, and size, and write UUID filenames to `UPLOAD_DIR`. CSV exports neutralize spreadsheet formulas (`=`, `+`, `-`, `@`).
- **Observability:** Structured logs include request correlation IDs (`X-Request-Id`), stack traces are suppressed from responses, and Actuator exposes only `/actuator/health` in `prod`.

---

## Production Deployment Guide

1. **Database:** Provision managed MySQL 8.0+ (UTF-8mb4, UTC timezone, TLS enabled). Flyway migrates schema automatically on backend startup; `ddl-auto` is locked to `validate`.
2. **Backend:** Build `backend/Dockerfile` and run with `SPRING_PROFILES_ACTIVE=prod`, `COOKIE_SECURE=true`, strong 256-bit `JWT_SECRET`, HTTPS reverse proxy (forwarding `X-Forwarded-Proto`), restricted `CORS_ALLOWED_ORIGINS`, and persistent volume/object storage mounted at `UPLOAD_DIR`.
3. **Frontend:** Build `frontend/Dockerfile` (or static deploy `frontend/dist` to CDN/Nginx) configured to proxy `/api/` to the backend origin on the same top-level site so `SameSite=Lax` cookies work cleanly.
4. **Email:** Configure transactional SMTP provider (`MAIL_ENABLED=true`, `MAIL_HOST`, `MAIL_PORT=587`, `MAIL_SMTP_AUTH=true`, `MAIL_SMTP_STARTTLS=true`, `MAIL_USERNAME`, `MAIL_PASSWORD`, verified `MAIL_FROM`).
5. **Backups & Restore:**
   ```bash
   # Backup MySQL database
   mysqldump --single-transaction --routines --triggers -h "$DB_HOST" -u "$MYSQL_USER" -p "$MYSQL_DATABASE" > jobsprint_$(date +%F).sql
   # Restore
   mysql -h "$DB_HOST" -u "$MYSQL_USER" -p "$MYSQL_DATABASE" < jobsprint_2026-12-24.sql
   ```
   Back up `UPLOAD_DIR` alongside database snapshots.
6. **Secret Rotation:** Rotate `JWT_SECRET` during planned maintenance (existing short-lived access tokens will re-mint via `/auth/refresh` or re-login). Rotate `MYSQL_PASSWORD` and SMTP credentials via your secret manager and restart containers cleanly.

---

## Known Limitations

- Rate limiting uses in-memory Bucket4j buckets per backend instance; multi-replica production deployments should move rate-limit state to Redis.
- Real email dispatch and optional AI endpoints require external SMTP / AI provider credentials configured via environment variables.
- See [`docs/BUILD_STATUS.md`](docs/BUILD_STATUS.md) for current verification details and environment-specific checks.
