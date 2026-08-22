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
- **Phase 4** — Canvas LMS Integration (LTI 1.3)
- **Phase 5** — Monitoring and Proctor Console
- **Phase 6** — Incident Review, Reports, and Audit
- **Phase 7** — Hardening, Testing, and Controlled Pilot
- **Phase 8** — Production Deployment and Operations

The AI/computer-vision service (if approved) runs as a separate worker/service
and is not part of the current phases.
