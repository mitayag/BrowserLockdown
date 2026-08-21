# Changelog

All notable changes to this project are documented here.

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
