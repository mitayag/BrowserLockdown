# Changelog

All notable changes to this project are documented here.

## [0.12.0] — Phase 6 (Incident Review and Reports)

### Added

- `GET /api/monitoring/sessions` gains `search` (student/email/exam title) and
  `severity` (open-incident severity) filters.
- `MonitoringSessionSummary.maxIncidentSeverity` — highest severity among open
  incidents, for review/filtering.
- `/reports` page (ADMIN/FACULTY/PROCTOR): incident-review table with search +
  severity/status filters, severity badges, and "View report" links to the
  session timeline.
- Reports nav item; 91 tests total.

### Deferred

- CSV/PDF export is deferred until an export format is approved.

## [0.11.0] — Web "Check device" button + readiness token

### Added

- `POST /api/exams/:id/readiness-link` (STUDENT) issues a one-time readiness
  token + a `browserlockdown://check` URL for the native agent.
- `POST /api/session/readiness` (token-authenticated, public) records a device
  report without a session/password.
- `readiness_tokens` table (migration `20250821180000_readiness_tokens`).
- The native agent accepts the `browserlockdown://` URL (or `--token`) so the
  web app can launch it without the student's password.
- Student "Available Exams" page shows a **Check device** button (and a
  "Device check required" badge) for `deviceCheckRequired` exams.
- 88 tests total.

### Notes

- The button triggers the OS `browserlockdown://` protocol; registration is
  documented in `desktop/README.md` (macOS/Windows/Linux recipes). Production
  should use a signed GUI.

## [0.10.0] — Native readiness agent (scaffold)

### Added

- `desktop/readiness-agent.mjs` — a dependency-free Node CLI that detects the
  monitor count and removable-storage devices (macOS `system_profiler` +
  `diskutil`, Windows PowerShell `Screen::AllScreens` + `Win32_LogicalDisk`,
  Linux `xrandr` + `lsblk`), signs in with the student's credentials, and
  reports to `POST /api/exams/:id/readiness`.
- Refuses to report when a device property can't be reliably detected (exit 2)
  rather than fabricating a compliant result.
- `desktop/README.md` with usage and the roadmap (GUI, webcam, one-time token).

### Notes

- This is the **client half** of the multi-monitor / USB checks; the server
  half (policy + gate) already exists. Verified end-to-end against a published
  `deviceCheckRequired` exam (verdict: compliant).

## [0.9.0] — Phase 5 (Monitoring and Proctor Console, first slice)

### Added

- Monitoring API (`/api/monitoring/sessions`, `/api/monitoring/sessions/:id`,
  `/api/monitoring/sessions/:id/incidents`, `/api/monitoring/incidents/:id`)
  for ADMIN/FACULTY/PROCTOR with faculty course-scoping.
- Live session status with connectivity detection (connected / stale /
  ended / no-monitoring for Canvas-launched SEB sessions).
- Categorized session-event timeline (POLICY vs TECHNICAL vs SYSTEM).
- Manual incident markers (`session_incidents`) with severity (INFO/WARNING/
  CRITICAL), status (OPEN/REVIEWED/RESOLVED), category, note, and an audit
  event; a resolve/review workflow.
- Proctor/faculty Monitoring dashboard (`/monitoring`) and session detail page
  (`/monitoring/[id]`) with a timeline and incident controls.
- Prisma migration `20250821170000_phase5_monitoring`; 85 tests total.

### Deferred

- Webcam capture is **not** implemented — it requires a client that can stream
  the camera (native agent / SEB Server). The server treats webcam as a
  readiness/policy concern only.

## [0.8.0] — Safe Exam Browser opens the Canvas quiz

### Added

- `CANVAS_DOMAIN` environment config and an `Exam.canvasUrl` field.
- During an LTI launch (1.3 and 1.1), the Canvas assignment/quiz URL is built
  from the domain + course id + assignment id and stored on the exam.
- `SessionsService.launch` now points Safe Exam Browser's start URL at
  `canvasUrl` when set (opening the real Canvas quiz in the locked browser) and
  starts the session immediately; otherwise it keeps the tokenized `/exam`
  fallback page.
- Exam detail page shows the Canvas quiz URL SEB will open, and the exam form
  lets instructors set/clear the Canvas quiz URL manually (no LTI launch
  required) — the portal-first "Available Exams → Launch in Safe Exam Browser"
  path.
- Prisma migration `20250821160000_exam_canvas_url` and launch/create tests (79
  tests total).

### Notes

- The student signs into Canvas (username/password) inside SEB. The quiz content
  stays in Canvas; BrowserLockdown supplies the lockdown policy + SEB config.

## [0.7.0] — Canvas LTI 1.1 (legacy parallel path)

### Added

- LTI 1.1 launch support (`POST /api/lti11/launch`) with OAuth 1.0a HMAC-SHA1
  signature verification, timestamp-skew and nonce-replay checks (Node crypto,
  no third-party dependency).
- `LTI11_CONSUMER_KEY` / `LTI11_SHARED_SECRET` environment configuration and an
  admin `GET /api/lti11/config` status endpoint.
- Reuses the LTI 1.3 provisioning/session flow in `LtiService` (extracted
  shared `completeLaunch` + public mapping methods) so both protocols map
  Canvas users/courses/assessments identically.
- Admin `/admin/canvas` page now shows an LTI 1.1 section (consumer key,
  launch URL, and Canvas "Add App" instructions).
- API unit tests for the OAuth verifier and the LTI 1.1 launch flow (76 tests
  total).

### Notes

- LTI 1.1 is deprecated and retained as a documented **legacy** path for
  institutions that have not enabled LTI 1.3; it does not replace the LTI 1.3
  implementation.

## [0.6.0] — Device readiness (pre-exam checks, server-side)

### Added

- Exam-policy device-readiness fields: `maxMonitors` (default 1),
  `blockExternalStorage` (default false), and `deviceCheckRequired` (default
  false — the opt-in master switch for the pre-exam gate).
- Publish validation: `maxMonitors` must be ≥ 1, and `blockExternalStorage`
  requires `deviceCheckRequired`.
- Readiness protocol: `POST /exams/:id/readiness` records a device report
  (`monitorCount`, `removableStorageDetected`) and returns the server verdict;
  the launch endpoint enforces the gate when `deviceCheckRequired` is set
  (requires a recent compliant report, else 400/403).
- `device_readiness` table (Prisma migration `20250821150000_device_readiness`)
  and a `session.readiness` audit event.
- Policy form UI: maximum-monitors input plus "Require device check" and
  "Block external storage" toggles; presets list shows a "Device check" badge.
- API unit tests for publish validation and the readiness gate (67 tests total).

### Notes

- Actual monitor/USB **detection** is the follow-up native agent (Windows +
  macOS); this change delivers the server-side policy + protocol + gate so the
  agent has a real endpoint to report to. No detection is faked in the UI.

## [0.5.0] — Phase 4 (Canvas LMS Integration — LTI 1.3)

### Added

- LTI 1.3 OIDC third-party login (`GET /api/lti/login`) and resource-link
  launch (`POST /api/lti/launch`) with RS256 id-token verification against the
  Canvas JWKS (Node built-in crypto), issuer/audience/deployment/expiry/nonce
  validation, and single-use nonce/state replay protection.
- Canvas→local identifier mapping with auto-provisioning: `User.ltiSubject`,
  `Course.canvasCourseId`, and `Exam.ltiResourceLinkId`/`Exam.canvasAssignmentId`.
- Instructor enable workflow (Canvas launch → sign-in → course/assessment
  mapping → exam configuration/publish) and student launch flow (Canvas launch
  → enrollment → SEB config hand-off on the `/canvas` landing page).
- Student enrollment scoping (`course_enrollments`) for `GET /exams/available`
  and `POST /exams/:id/launch`, with a Phase 3 fallback for unenrolled students.
- Admin Canvas Integration page (`/admin/canvas`) with non-secret config status,
  missing-variable reporting, OIDC/launch URLs, and the tool public JWK.
- `INTEGRATION` audit category and `lti.launch` / `lti.provision.*` events.
- Prisma migration `20250821140000_phase4_canvas_lti`.
- API unit tests for LTI JWT verification and launch orchestration (60 tests
  total).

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
