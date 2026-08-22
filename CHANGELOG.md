# Changelog

All notable changes to this project are documented here.

## [0.4.0] — Phase 3 (Secure Desktop Client Prototype — Safe Exam Browser)

### Added

- SEB config generation (`SebService`) — `.seb` plist from exam policies
  (Windows + macOS) with one-time launch token and Browser Exam Key.
- Exam sessions (`exam_sessions`) with `PENDING/STARTED/SUBMITTED/ABORTED`
  lifecycle and session events (`session_events`).
- Launch flow (`POST /exams/:id/launch`), token-authenticated session endpoints
  (`/session/current|heartbeat|event|submit|abort`), and `GET /exams/available`.
- Minimal distraction-free student exam screen (`/exam`) and done page.
- Student "Available Exams" page with `.seb` download.
- SEB Browser Exam Key header verification (production-enforced).
- Prisma migration `20250821130000_phase3_exam_sessions`.
- API unit tests for the SEB service and sessions service (41 tests total).

## [0.3.0] — Phase 2 (Courses, Exams, and Lockdown Policy Configuration)

### Added

- Courses (`courses`, `course_instructors`) with admin management and faculty
  instructor assignment; server-side course scoping via `CourseAccessService`.
- Exams (`exams`) with lifecycle `DRAFT/PUBLISHED/ARCHIVED`, publish/archive
  actions, and server-side publish validation.
- Lockdown/monitoring policies (`exam_policies`) with reusable presets copied
  into per-exam policies.
- Prisma migration `20250821120000_phase2_courses_exams`.
- API: courses, exams (incl. publish/archive), and policy-preset endpoints with
  role-scoped authorization and audit events.
- Web: Courses/Exams/Policies pages, exam form + policy form components, exam
  status badges, and extended sidebar navigation.
- API unit tests for courses, policies, and exams (32 tests total).

## [0.2.0] — Phase 1 (Identity, Application Shell, and Core Administration)

### Added

- Authentication: local email/password sign-in (scrypt hashing), opaque
  database-backed sessions, httpOnly `sid` cookie, double-submit CSRF protection,
  and rate-limited login.
- Server-side RBAC with `ADMIN`, `FACULTY`, `PROCTOR`, `STUDENT` roles
  (`AuthGuard` + `RolesGuard`, `@Public`, `@Roles`, `@CurrentUser` decorators).
- Admin bootstrap from `ADMIN_EMAIL` / `ADMIN_FULL_NAME` / `ADMIN_PASSWORD`.
- User administration API (`GET/POST /users`, `GET/PATCH/DELETE /users/:id`,
  `GET /users/me`, `POST /users/me/password`) with self-demotion and
  last-admin protections.
- Settings shell (`GET/PATCH /settings`), audit log (`GET /audit-logs`), and
  role-aware dashboard (`GET /dashboard`).
- Prisma schema + migration for `User`, `Session`, `AuditLog`, `AppSetting`.
- HAU-inspired web design system (Tailwind tokens), reusable UI components,
  login page, app shell (sidebar + header), dashboard, profile, and admin
  Users/Settings/Audit pages; loading/error/empty states.
- Next.js `/api/*` proxy to the API; cookie-aware route middleware.
- `helmet`, `cookie-parser`, `class-validator`/`class-transformer`, and
  `@nestjs/throttler`; global exception filter.
- API unit tests (password, CSRF, auth, users) — 20 tests total.

## [0.1.0] — Phase 0 (Repository and Development Environment)

### Added

- npm-workspace monorepo structure (`apps/`, `packages/`, `infrastructure/`, `docs/`).
- Docker Compose stack: MariaDB, Redis, MinIO, API, web, worker, optional nginx.
- NestJS backend skeleton with Prisma and health endpoints
  (`/api/health`, `/api/health/live`) checking database, Redis, and MinIO.
- Next.js + Tailwind frontend skeleton with a landing page and `/api/health`.
- BullMQ worker skeleton with a Redis self-check job.
- Shared packages: `@sep/config`, `@sep/types`, `@sep/shared`.
- `.env.example`, `README.md`, `SECURITY.md`, `ARCHITECTURE.md`, `PRIVACY.md`,
  `CONTRIBUTING.md`.
- API unit tests for the health service.
