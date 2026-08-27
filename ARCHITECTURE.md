# Architecture

High-level architecture for the Secure Exam & Proctoring Platform. This
document is updated as phases are implemented.

## Principles

1. **Canvas remains the academic source of truth** — the platform stores only
   the identifiers/metadata needed for integration and reporting.
2. **Safe Exam Browser is the lockdown component** — the platform generates and
   manages SEB configurations; it does not reimplement OS lockdown.
3. **Proctoring flags are not proof of cheating** — automated detection only
   produces events for human review.
4. **Privacy by design** — minimal collection, access controls, audit logs,
   configurable retention, and deletion.

## Components (Phase 1)

| Component | Technology | Responsibility |
|-----------|-----------|----------------|
| `apps/web` | Next.js, React, TypeScript, Tailwind | Instructor/admin/student UI (HAU-inspired shell) |
| `apps/api` | NestJS, TypeScript, Prisma | REST API, authentication/RBAC, business logic |
| `apps/worker` | BullMQ, ioredis | Background jobs (later: recording assembly, analysis) |
| `mariadb` | MariaDB 11 | Relational store (users, sessions, audit, settings, metadata) |
| `redis` | Redis 7 | Cache + BullMQ queue |
| `minio` | MinIO | S3-compatible object storage for recordings |
| `nginx` | Nginx | Reverse proxy (optional local integration) |

### Identity and security (Phase 1)

- **Password hashing** — Node built-in scrypt (no native deps), self-describing
  `scrypt$N$r$p$salt$hash` format, timing-safe comparison.
- **Sessions** — opaque 256-bit tokens; only their SHA-256 hash is stored in
  MariaDB, delivered as an httpOnly `sid` cookie with configurable TTL.
- **CSRF** — double-submit cookie (`xsrf-token`) echoed in the `x-csrf-token`
  header; enforced by the global `AuthGuard` on all state-changing requests.
- **RBAC** — `AuthGuard` (authentication) then `RolesGuard` (`@Roles()` metadata),
  both registered globally. Roles: `ADMIN`, `FACULTY`, `PROCTOR`, `STUDENT`.
- **Audit** — `AuditLog` records auth, user, settings, and system events;
  failures never break the triggering operation.
- **Web ↔ API** — the Next.js server proxies `/api/*` to the NestJS API
  (`API_URL`), so the browser uses a single origin for clean cookie handling.

### Courses, exams, and lockdown policies (Phase 2)

- **Courses** (`courses`, `course_instructors`) are admin-managed; faculty are
  assigned as instructors and scoped to their courses via `CourseAccessService`.
- **Exams** (`exams`) have a lifecycle (`DRAFT/PUBLISHED/ARCHIVED`) and reference
  one `ExamPolicy`.
- **Policies** (`exam_policies`) hold lockdown/monitoring fields; presets
  (`isPreset = true`) are templates **copied** into an exam's own policy on
  selection — presets are never referenced by exams, so edits to a preset never
  affect published exams.
- **Publish validation** runs server-side in `ExamsService.publish`: policy
  required, course active, monitoring ⇒ webcam, and at least one
  lockdown/monitoring control enabled.

### Secure desktop client (Phase 3)

- **Safe Exam Browser is the lockdown engine** — the API generates a `.seb`
  plist (via `SebService`) from the exam's `ExamPolicy`; the platform does not
  reimplement OS lockdown.
- **Exam sessions** (`exam_sessions`) track `PENDING/STARTED/SUBMITTED/ABORTED`
  with a hashed one-time launch token and a hashed Browser Exam Key.
- **Session events** (`session_events`) record heartbeat-adjacent policy events
  (focus loss, exit attempts, errors, submission).
- **Launch flow** — a student launches a published exam (`POST /exams/:id/launch`),
  downloads the `.seb` config, and Safe Exam Browser opens the tokenized
  `/exam?token=…` screen; the screen reports heartbeats and events and submits/
  aborts via `/api/session/*`.
- **SEB header verification** — `X-SafeExamBrowser-ConfigKeyHash` is checked
  against the issued key hash (enforced in production; bypassed in development).

### Canvas LMS integration (Phase 4)

- **LTI 1.3** — the platform acts as an LTI tool. Canvas sends users through an
  OIDC third-party login (`GET /api/lti/login`) and then posts the launch
  (`POST /api/lti/launch`). Id tokens are RS256-verified against the Canvas
  JWKS using Node's built-in crypto; nonce/state are single-use and stored in
  `lti_login_states`/`lti_nonces`.
- **Canvas→local mapping** — launches map Canvas identifiers onto local records:
  `User.ltiSubject`, `Course.canvasCourseId`, and `Exam.ltiResourceLinkId` /
  `Exam.canvasAssignmentId`. Missing users/courses/exams are auto-provisioned.
- **Instructor workflow** — an instructor launch signs the user in, assigns them
  to the mapped course (`course_instructors`), and lands them on the exam page
  to configure/publish the policy.
- **Student workflow & enrollment** — a student launch records
  `course_enrollments` and lands on `/canvas` to download the SEB config.
  Enrollment scopes `GET /exams/available` and `POST /exams/:id/launch`
  (students with no enrollments keep the Phase 3 fallback).
- **SEB opens the Canvas quiz** — when an exam has a `canvasUrl` (built from
  `CANVAS_DOMAIN` + course id + assignment id at launch), the generated SEB
  config starts at that URL and the session starts immediately; otherwise the
  tokenized `/exam` page is used as the fallback.
- **Isolation** — all Canvas/LTI logic lives in `apps/api/src/lti/`; the core
  lockdown client and SEB flow are unchanged. Configuration is env-only; the
  database stores identifiers/nonces, never secrets.
- **LTI 1.1 (legacy)** — a parallel path (`apps/api/src/lti11/`) verifies the
  OAuth 1.0a HMAC-SHA1 launch signature and then reuses the same
  provisioning/session flow (`LtiService.completeLaunch` + public mapping
  methods). Kept for institutions that have not enabled LTI 1.3.

### Device readiness (pre-exam check)

- **Policy** — `exam_policies` gains `maxMonitors` (default 1),
  `blockExternalStorage` (default false), and `deviceCheckRequired` (default
  false, the opt-in gate).
- **Protocol** — `POST /exams/:id/readiness` stores a device report
  (`monitorCount`, `removableStorageDetected`) in `device_readiness` and returns
  the server verdict.
- **Launch gate** — when `deviceCheckRequired` is set, `POST /exams/:id/launch`
  requires a recent compliant report (5-minute TTL) before issuing the SEB
  config; violations return 400/403 and are audited (`session.readiness`).
- **Detection is native** — the report is produced by a follow-up native agent
  (Windows/macOS); the server never fabricates device state.

### Monitoring and proctor console (Phase 5)

- **Live status** — the monitoring API derives connectivity from session state
  and heartbeat recency (connected / stale / ended / no-monitoring for
  Canvas-launched SEB sessions that don't heartbeat).
- **Timeline** — `session_events` are surfaced with a category (POLICY /
  TECHNICAL / SYSTEM) so reviewers can tell technical issues from policy
  signals.
- **Incidents** — `session_incidents` are proctor/faculty-authored markers
  (severity + status + category + note) with an OPEN → REVIEWED → RESOLVED
  workflow; indicators for human review, never automatic proof of misconduct.
- **RBAC** — ADMIN/PROCTOR see all sessions; FACULTY are scoped to their
  assigned courses.
- **Webcam capture is deferred** — it needs a client that can stream the camera
  (native agent / SEB Server); the server treats webcam as a policy/readiness
  signal only.
- **Native readiness agent** — a dependency-free CLI (`desktop/readiness-agent.mjs`)
  detects monitor count + removable storage on the student's machine and reports
  to the readiness endpoint; it refuses to report when detection is unreliable.

## Shared packages

- `@sep/types` — shared TypeScript types
- `@sep/config` — environment configuration loader
- `@sep/shared` — shared constants

## Data flow (Phase 0)

```
browser ──▶ web ──▶ api ──▶ MariaDB (connectivity check)
                 │     ├──▶ Redis (connectivity check)
                 │     └──▶ MinIO (connectivity check)
                 └─▶ worker ──▶ Redis/BullMQ (self-check job)
```

## Configuration and secrets

Environment variables are read once at startup via `@sep/config` with safe
local-development defaults. In Docker Compose, internal hostnames (`mariadb`,
`redis`, `minio`) override the localhost defaults.

## Future phases

Phase numbering follows the project specification:

- **Phase 2** — Courses, Exams, and Lockdown Policy Configuration
- **Phase 3** — Secure Desktop Client Prototype (Safe Exam Browser configuration)
- **Phase 4** — Canvas LMS Integration (LTI 1.3) ✅
- **Phase 5** — Monitoring and Proctor Console
- **Phase 6** — Incident Review, Reports, and Audit
- **Phase 7** — Hardening, Testing, and Controlled Pilot
- **Phase 8** — Production Deployment and Operations

The AI/computer-vision service (if approved) runs as a separate worker/service
and is not part of the current phases.
