# Secure Exam & Proctoring Platform

A web-based secure examination and remote proctoring platform that integrates
with **Canvas LMS** via **LTI 1.3** and uses **Safe Exam Browser (SEB)** as the
lockdown engine.

> **Authoritative specification:** [`PROJECT_SPEC_SECURE_EXAM_PROCTORING.md`](./PROJECT_SPEC_SECURE_EXAM_PROCTORING.md).
> Development proceeds one phase at a time. **Current phase: Phase 4 —
> Canvas LMS Integration (complete).**

## Status

| Phase | Title | Status |
|-------|-------|--------|
| 0 | Foundation, Validation, and Architecture | ✅ Implemented |
| 1 | Identity, Application Shell, and Core Administration | ✅ Implemented |
| 2 | Courses, Exams, and Lockdown Policy Configuration | ✅ Implemented |
| 3 | Secure Desktop Client Prototype (Safe Exam Browser) | ✅ Implemented |
| 4 | Canvas LMS Integration | ✅ Implemented |
| 5 | Monitoring and Proctor Console | ✅ Implemented (webcam deferred) |
| 6 | Incident Review, Reports, and Audit | ✅ Implemented (export deferred) |
| 7 | Hardening, Testing, and Controlled Pilot | ⏳ Not started |
| 8 | Production Deployment and Operations | ⏳ Not started |

## Architecture

```
Canvas LMS ──LTI 1.3──▶ Secure Exam & Proctoring Platform
                            │
        ┌───────────┬───────┴─────────┬──────────────┐
        ▼           ▼                 ▼              ▼
     web (Next)  api (Nest)      worker (BullMQ)   nginx (optional)
        │           │                 │
        └───────────┴─────────────────┘
                    │
        ┌───────────┼───────────┐
        ▼           ▼           ▼
     MariaDB      Redis       MinIO/S3
```

See [`ARCHITECTURE.md`](./ARCHITECTURE.md) for details.

## Repository structure

```
├── apps/
│   ├── web/      # Next.js + React + TypeScript + Tailwind frontend
│   ├── api/      # NestJS + TypeScript backend (Prisma ORM)
│   └── worker/   # BullMQ background worker
├── packages/
│   ├── shared/   # shared constants (@sep/shared)
│   ├── types/    # shared types (@sep/types)
│   └── config/   # environment config loader (@sep/config)
├── infrastructure/
│   ├── nginx/    # reverse proxy config (optional)
│   └── scripts/  # helper scripts
├── docs/         # phase-specific docs
├── docker-compose.yml
├── .env.example
└── README.md
```

## Prerequisites

- Docker Engine 24+ with Docker Compose v2
- Node.js 20+ and npm 10+ (only needed for local, non-Docker development)

## Services and ports

| Service  | Image                 | Host port | Container port | Purpose                    |
|----------|-----------------------|-----------|----------------|----------------------------|
| `web`    | (built, Next.js)      | **3002**  | 3000           | Frontend UI                |
| `api`    | (built, NestJS)       | 4000      | 4000           | Backend REST API           |
| `worker` | (built, BullMQ)       | —         | —              | Background job processing  |
| `mariadb`| `mariadb:11.4`        | 3306      | 3306           | Relational database        |
| `redis`  | `redis:7.4-alpine`    | 6379      | 6379           | Cache / queue (BullMQ)     |
| `minio`  | `minio/minio:latest`  | 9000/9001 | 9000/9001     | Object storage + console   |
| `nginx`  | `nginx:1.27-alpine`   | 8080      | 80             | Reverse proxy *(optional)* |

> The frontend uses host port **3002** because ports 3000/3001 are commonly
> occupied by other local projects. Adjust `WEB_PORT` in `.env` if needed.

## Quick start (Docker Compose)

```bash
# 1. Create your local environment file (git-ignored)
cp .env.example .env

# 2. (Optional) edit .env to set stronger local passwords

# 3. Build and start everything
docker compose up --build

# 4. (Optional) start the reverse proxy on http://localhost:8080
docker compose --profile proxy up -d
```

## Phase 1 — Authentication and administration

Phase 1 adds an HAU-inspired application shell, sign-in, role-based access
control, user administration, a settings shell, and an audit log.

- **Roles:** `ADMIN`, `FACULTY`, `PROCTOR`, `STUDENT` (server-enforced).
- **Authentication:** local email + password (scrypt-hashed), opaque
  database-backed sessions, httpOnly `sid` cookie, double-submit CSRF token.
- **Admin bootstrap:** on first start, if no `ADMIN` exists, the API creates one
  from `ADMIN_EMAIL` / `ADMIN_FULL_NAME` / `ADMIN_PASSWORD` (see `.env.example`).
- **Web portal:** sign in at <http://localhost:3002/login>; administrators can
  manage users, settings, and the audit log from the dashboard.

Key API routes: `POST /api/auth/login`, `POST /api/auth/logout`,
`GET /api/auth/session`, `GET /api/auth/csrf`, `GET|POST /api/users`,
`GET|PATCH /api/settings`, `GET /api/audit-logs`, `GET /api/dashboard`.

## Phase 2 — Courses, exams, and lockdown policies

- **Courses** are admin-managed with instructor assignment; faculty see only
  their assigned courses.
- **Exams** have a lifecycle (`DRAFT → PUBLISHED → ARCHIVED`) with server-side
  publish validation (policy required, course active, monitoring ⇒ webcam, at
  least one lockdown/monitoring control).
- **Policy presets** are reusable templates; selecting one **copies** its fields
  into the exam's own policy so per-exam edits never mutate the shared preset.

Key API routes: `GET|POST /api/courses`, `PUT /api/courses/:id/instructors`,
`GET|POST /api/exams`, `POST /api/exams/:id/publish|archive`,
`GET|POST /api/policies`.

## Phase 3 — Secure desktop client (Safe Exam Browser)

- **SEB config generation** — the API generates a `.seb` plist from each exam's
  policy (Windows + macOS), embedding a one-time launch token and a Browser
  Exam Key.
- **Exam sessions** — launching a published exam creates an `ExamSession`
  (`PENDING → STARTED → SUBMITTED/ABORTED`) with a hashed launch token.
- **Secure exam screen** — a minimal, distraction-free page at `/exam?token=…`
  with a timer, connection status, heartbeat, and submit/exit.
- **Events** — focus-loss/exit-attempt/error events are recorded per session.
- **SEB verification** — the Browser Exam Key hash is checked on session
  endpoints (enforced in production; bypassed in development).

Key API routes: `POST /api/exams/:id/launch`, `GET /api/session/current`,
`POST /api/session/heartbeat|event|submit|abort`, `GET /api/exams/available`.

## Phase 4 — Canvas LMS integration (LTI 1.3)

- **LTI 1.3 tool** — OIDC login (`GET /api/lti/login`) + resource-link launch
  (`POST /api/lti/launch`) with RS256 id-token verification and single-use
  nonce/state replay protection.
- **Identifier mapping** — Canvas `sub`/course/assignment ids map to local
  `User.ltiSubject`, `Course.canvasCourseId`, and `Exam.ltiResourceLinkId` with
  auto-provisioning on launch.
- **Instructor workflow** — launching from Canvas signs the instructor in,
  assigns them to the mapped course, and lands on the exam page to configure
  and publish the policy.
- **Student workflow** — launching from Canvas records enrollment and hands off
  a Safe Exam Browser config on the `/canvas` page; enrollment scopes the
  available exams and launch endpoints.
- **Admin page** — `/admin/canvas` shows non-secret config status and the
  Canvas registration URLs/JWK.

Key API routes: `GET /api/lti/login`, `POST /api/lti/launch`,
`GET /api/lti/config`, `GET /api/lti/exams/:id`.

## Health endpoints

| Endpoint | Service | Description |
|----------|---------|-------------|
| `GET /api/health` | API | Full status: `database`, `redis`, `minio` checks. 200 when all up, 503 when degraded. |
| `GET /api/health/live` | API | Liveness: always 200 while the process runs. |
| `GET /api/health` | Web | Frontend status (200). |

Example full health response:

```json
{
  "status": "ok",
  "service": "secure-exam-platform",
  "version": "0.1.0",
  "timestamp": "2025-01-01T00:00:00.000Z",
  "uptimeSeconds": 42,
  "checks": {
    "database": { "status": "up", "latencyMs": 2 },
    "redis": { "status": "up", "latencyMs": 1 },
    "minio": { "status": "up", "latencyMs": 6 }
  }
}
```

## Verification checklist (Phase 0 acceptance)

1. `docker compose up --build` starts all services.
2. Frontend opens at <http://localhost:3002>.
3. Backend health endpoint works: `curl http://localhost:4000/api/health`.
4. Backend connects to MariaDB (see `checks.database` → `up`).
5. Redis connectivity works (`checks.redis` → `up`).
6. MinIO connectivity works (`checks.minio` → `up`; console at
   <http://localhost:9001>).

Run the bundled smoke script:

```bash
./infrastructure/scripts/check-services.sh
```

## Local development (without Docker)

```bash
npm install                 # install all workspaces
npm run build:packages      # build shared packages
npm run prisma:generate -w @sep/api   # generate the Prisma client
npm run build -w @sep/api   # build the API

# In separate terminals:
npm run start:dev -w @sep/api    # API on :4000 (needs MariaDB/Redis/MinIO running)
npm run dev -w @sep/web          # Next.js dev server on :3000
npm run dev -w @sep/worker       # worker (needs Redis)
```

> For local development the `.env` values point at `localhost`; start the
> infrastructure services with `docker compose up -d mariadb redis minio`.

## Tests

```bash
npm test          # builds shared packages + runs the API unit tests
```

## Environment variables

All configuration is documented in [`.env.example`](./.env.example). Secrets are
never committed; provide them via environment variables or a secret manager.

## Governance documents

- [`SECURITY.md`](./SECURITY.md) — security posture and reporting
- [`ARCHITECTURE.md`](./ARCHITECTURE.md) — high-level architecture
- [`PRIVACY.md`](./PRIVACY.md) — privacy principles
- [`CONTRIBUTING.md`](./CONTRIBUTING.md) — development workflow
- [`CHANGELOG.md`](./CHANGELOG.md) — change history
