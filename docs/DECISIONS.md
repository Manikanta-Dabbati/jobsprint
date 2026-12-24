# Architecture & Technical Decisions (`DECISIONS.md`)

## 1. Modular Monolith Architecture
- **Decision:** Spring Boot 3.4.3 modular monolith (Java 21 LTS) with strict package separation (`controller`, `service`, `repository`, `entity`, `dto`, `security`, `exception`, `scheduler`).
- **Rationale:** Keeps deployment simple and transaction boundaries atomic (e.g., updating application status and appending `status_history` inside the same database transaction) while preserving clear domain boundaries.

## 2. Authentication, Cookie Strategy, and CSRF
- **Decision:** Short-lived JWT access tokens (15 min default) + opaque rotating refresh tokens (14 days default, SHA-256 hashed in `refresh_sessions`) delivered exclusively in `HttpOnly`, `SameSite=Lax` (configurable `Secure`) cookies (`jobsprint_access`, `jobsprint_refresh`).
- **No `localStorage` tokens:** Auth tokens are never placed in `localStorage` or `sessionStorage`, mitigating XSS token exfiltration.
- **Reuse detection & revocation:**
  - Every `/auth/refresh` rotates the refresh token, marks the previous row revoked (`revoked_at`, `replaced_by_hash`), and retains the `family_id`.
  - Presenting a previously revoked refresh token triggers immediate family-wide revocation (`@Transactional(noRollbackFor = UnauthorizedException.class)` so the revocation commits even when HTTP 401 is returned).
  - `/auth/logout` revokes the active refresh session and clears cookies.
  - `PATCH /auth/password` and `POST /auth/reset-password` revoke **all** active refresh sessions for the user.
- **CSRF protection:** Double-submit cookie pattern (`XSRF-TOKEN` JS-readable cookie + `X-XSRF-TOKEN` request header validated in constant time by `DoubleSubmitCsrfFilter`) on all cookie-authenticated mutating endpoints (`POST`, `PUT`, `PATCH`, `DELETE`).
- **Generic errors:** Login failures for unknown emails vs. wrong passwords return identical HTTP 401 messages; forgot-password and resend-verification always return generic HTTP 200 messages.

## 3. Database Schema & Concurrency
- **Decision:** MySQL 8 with Flyway (`V1__init_schema.sql`), `spring.jpa.hibernate.ddl-auto=validate` across dev, test, and prod (never auto-creating or destructively mutating tables).
- **Monetary values:** `DECIMAL(12, 2)` for `salary_min`, `salary_max`, and `expected_salary`.
- **Optimistic locking:** `@Version` column (`version BIGINT`) on `users`, `job_applications`, `interviews`, and `follow_ups` to detect concurrent overwrites and return HTTP 409 `CONCURRENT_MODIFICATION`.
- **Time zones:** All timestamps are persisted in UTC (`TIMESTAMP(6)` / `Instant`). Interviews store the selected IANA time zone (`time_zone`) so dates render accurately in the interview's intended zone.

## 4. Business Rule Invariants
- **Status history atomicity:** Every application creation inserts an initial `status_history` row, and every status transition inserts a `status_history` row in the same `@Transactional` boundary.
- **No silent status mutation from interviews:** Creating, editing, rescheduling, or cancelling an interview never silently alters the parent `job_applications.status`.
- **Idempotent reminders:** `ReminderScheduler` uses deterministic `dedupe_key` values (`FOLLOW_UP:{id}:{dueAtEpochSeconds}`, `INTERVIEW:{id}:{scheduledAtEpochSeconds}`) backed by database `UNIQUE` constraints on `notifications.dedupe_key` and `notification_deliveries.dedupe_key`. Rescheduling changes the timestamp and cleanly allows a fresh reminder for the new slot without duplicating past slots.
- **CSV formula injection protection:** Any exported cell starting with `=`, `+`, `-`, `@`, `\t`, or `\r` is prefixed with a single quote (`'`) and RFC 4180 escaped.

## 5. Analytics Denominators & Edge Cases
- **Submitted denominator:** Applications that have moved past `SAVED` (or have a non-null `date_applied` / non-`SAVED` history entry).
- **Saved applications:** Counted in `totalTracked` and `savedExcludedCount`, excluded from interview/offer/rejection rate denominators so bookmarked drafts do not distort conversion metrics.
- **Withdrawn applications:** If submitted prior to withdrawal, they remain in the submitted denominator and are reported separately in `withdrawnCount`.
- **Historical stage reach:** Funnel & conversion metrics inspect both current status and `status_history` (plus scheduled interviews), ensuring applications that reached Interview before later being Rejected are still credited with reaching Interview.
- **Zero-data handling:** Division by zero returns `0.0` for rates and `null` for average-day velocity metrics.

## 6. Profile Picture Storage
- **Decision:** Uploads are validated for MIME type (`image/png`, `image/jpeg`, `image/webp`), file magic bytes, and size (<= 2 MB default), renamed to a random UUID, and stored outside the source tree in `UPLOAD_DIR` (`./data/uploads` locally or `/var/lib/jobsprint/uploads` volume in Docker).

## 7. Optional AI Extension
- **Decision:** Feature-flagged via `JOBSPRINT_AI_ENABLED=false` by default, behind a clean `AiService` provider abstraction using server-side credentials only (`JOBSPRINT_AI_API_KEY`). Every endpoint requires `@AssertTrue boolean consentGranted` and marks responses with `aiGenerated: true` + disclaimer. Without credentials, the app runs 100% normally and AI endpoints return HTTP 503 without fabricating results.
