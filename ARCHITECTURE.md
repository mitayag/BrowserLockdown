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

## Components (Phase 0)

| Component | Technology | Responsibility |
|-----------|-----------|----------------|
| `apps/web` | Next.js, React, TypeScript, Tailwind | Instructor/admin/student UI |
| `apps/api` | NestJS, TypeScript, Prisma | REST API, LTI endpoints, business logic |
| `apps/worker` | BullMQ, ioredis | Background jobs (later: recording assembly, analysis) |
| `mariadb` | MariaDB 11 | Relational store (source of truth for platform metadata) |
| `redis` | Redis 7 | Cache + BullMQ queue |
| `minio` | MinIO | S3-compatible object storage for recordings |
| `nginx` | Nginx | Reverse proxy (optional local integration) |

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

Later phases add LTI 1.3 (Phase 2), course/exam management (Phase 3), SEB
configuration (Phase 4), pre-exam checks (Phase 5), recording (Phase 6),
events (Phase 7), review (Phase 8), detection (Phase 9), reporting/admin
(Phase 10), and hardening (Phase 11). The AI/computer-vision service runs as a
separate worker/service and is not part of Phase 0.
