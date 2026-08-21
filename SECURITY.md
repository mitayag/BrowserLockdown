# Security

This is a security-sensitive application. Security is the top priority
(see the project specification, §18 and §34).

## Current posture (Phase 0)

- **No secrets in source control.** All credentials come from environment
  variables; `.env` is git-ignored and `.env.example` contains placeholders only.
- **Containers run as non-root** (`USER node`) in the `api`, `web`, and `worker`
  runtime images.
- **Health endpoints leak no secrets**: error messages are sanitized to the
  message only, and dependency hostnames/credentials are never echoed.
- **No public object-storage URLs**: MinIO is not exposed publicly; Phase 0 only
  verifies connectivity and bootstraps a private bucket.
- **Structured logging**: the API logs connection state without sensitive data.

## Planned (later phases)

- LTI 1.3 JWT/nonce/state validation (Phase 2)
- Role-based access control and admin bootstrap (Phase 1)
- Secure cookies, CSRF protection, rate limiting, schema validation (Phase 1+)
- Signed playback URLs and private buckets (Phase 6)
- Threat modeling, dependency scanning, and authorization/upload/replay tests
  (Phase 11)

## Reporting a vulnerability

Do **not** open a public issue for security problems. Report vulnerabilities
privately to the institution's security contact. Include steps to reproduce and
the affected version.
