# Security

This is a security-sensitive application. Security is the top priority
(see the project specification, §18 and §34).

## Current posture (Phase 1)

- **No secrets in source control.** All credentials come from environment
  variables; `.env` is git-ignored and `.env.example` contains placeholders only.
- **Password hashing** — Node built-in scrypt with per-user random salt and
  timing-safe comparison; no native password-hashing dependencies.
- **Sessions** — opaque 256-bit tokens, SHA-256-hashed in the database,
  httpOnly + SameSite cookies with configurable TTL; `Secure` flag in production.
- **CSRF protection** — double-submit token (`xsrf-token` cookie + header)
  enforced on every state-changing request by the global `AuthGuard`.
- **Server-side RBAC** — `AuthGuard` + `RolesGuard` enforce authentication and
  role checks on the API, independent of the frontend navigation.
- **Input validation** — global `ValidationPipe` with whitelist + reject-unknown
  (e.g. an injected `isAdmin` field is rejected with 400).
- **Rate limiting** — `@nestjs/throttler` on the login endpoint (10/min/IP).
- **Security headers** — `helmet` enabled on the API.
- **Audit log** — auth, user, settings, and system events are recorded;
  audit-write failures never break the triggering operation.
- **Course-level authorization** (Phase 2) — `CourseAccessService` scopes
  faculty to their assigned courses; exam/policy access is enforced server-side
  regardless of the frontend navigation.
- **Exam publish validation** (Phase 2) — a server-side gate rejects publishing
  without a policy, on an inactive course, with monitoring enabled but no
  required webcam, or with no lockdown/monitoring controls.
- **Exam session security** (Phase 3) — one-time launch tokens (SHA-256 stored),
  a per-session Browser Exam Key whose `X-SafeExamBrowser-ConfigKeyHash` header
  is verified on session endpoints, and a strict session state machine
  (`PENDING → STARTED → SUBMITTED/ABORTED`). SEB header enforcement is on in
  production and bypassed only in development.
- **LTI 1.3 launch validation** (Phase 4) — Canvas id tokens are RS256-verified
  against the Canvas JWKS with issuer, audience, deployment-id, expiry, and
  nonce checks; nonces and OIDC login states are single-use and stored in the
  database. Launch/login endpoints return 503 (not configured) or 4xx (invalid)
  and never log or store LTI secrets. LTI-issued sessions use the same
  httpOnly/CSRF cookie model as password sign-in.
- **LTI 1.1 launch validation** (legacy path) — the OAuth 1.0a HMAC-SHA1
  signature is verified against the configured shared secret, with a timestamp
  skew window and single-use nonce replay protection. The shared secret is
  env-only and never logged or stored; a wrong/expired/replayed signature
  returns 4xx.
- **Device-readiness gate** — when an exam policy opts in
  (`deviceCheckRequired`), the launch endpoint requires a recent compliant
  device report (`monitorCount ≤ maxMonitors`, no removable storage when
  `blockExternalStorage`), enforced server-side. Reports are audited and never
  used as automatic proof of misconduct; actual device detection is a native
  agent, so the server never fabricates client state.
- **Monitoring access control** (Phase 5) — monitoring endpoints are restricted
  to ADMIN/FACULTY/PROCTOR and faculty are scoped to their assigned courses;
  incident actions are audited. Monitoring events/incidents are indicators for
  human review, never automatic proof of misconduct.
- **Bootstrap administrator** — created only when no admin exists, from
  environment variables; production requires explicit credentials.
- **Containers run as non-root** (`USER node`) in the `api`, `web`, and `worker`
  runtime images.
- **Health endpoints leak no secrets**: error messages are sanitized to the
  message only, and dependency hostnames/credentials are never echoed.
- **No public object-storage URLs**: MinIO is not exposed publicly; Phase 0 only
  verifies connectivity and bootstraps a private bucket.
- **Structured logging** — the API logs connection state and server errors
  without passwords, tokens, or unnecessary private data.

## Planned (later phases)

- LTI Advantage (Names & Roles, Line Items/AGS) client-assertion signing
  (deferred from Phase 4)
- Signed playback URLs and private buckets (Phase 5/6)
- Threat modeling, dependency scanning, and authorization/upload/replay tests
  (Phase 7)

## Reporting a vulnerability

Do **not** open a public issue for security problems. Report vulnerabilities
privately to the institution's security contact. Include steps to reproduce and
the affected version.
