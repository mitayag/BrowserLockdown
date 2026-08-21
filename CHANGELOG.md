# Changelog

All notable changes to this project are documented here.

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
