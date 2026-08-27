# BrowserLockdown — Project Requirements and Development Guide

**Project:** BrowserLockdown  
**Institutional Theme:** Holy Angel University (HAU) inspired  
**Primary Integration Target:** Canvas LMS  
**Document Role:** Source of truth for DeepSeek-assisted development  
**Status:** Phases 0–6 complete: Identity/Application Shell (Phase 1), Courses/Exams/Lockdown Policy (Phase 2), Secure Desktop Client Prototype (Phase 3), Canvas LMS Integration — LTI 1.3 (Phase 4), Monitoring and Proctor Console (Phase 5; webcam deferred), and Incident Review and Reports (Phase 6; export deferred).

---

## 1. Project Purpose

BrowserLockdown is a secure examination platform intended to combine the core ideas of a lockdown browser and remote proctoring/monitoring in one system. It should support secure assessment delivery, integration with Canvas LMS, instructor administration, student examination sessions, monitoring, incident logging, and reporting.

The system must be designed as an institutional platform suitable for Holy Angel University and should use a modern interface inspired by the visual identity and design language of **hau.edu.ph**.

This document is the primary development specification. DeepSeek should follow this file before making architectural, functional, or UI decisions.

---

## 2. Core Product Goals

1. Prevent students from easily leaving or bypassing the secured examination environment during a protected assessment.
2. Provide faculty with tools to configure, launch, and manage secured examinations.
3. Provide optional proctoring/monitoring capabilities such as webcam monitoring, session events, suspicious-behavior flags, and reviewable incident logs.
4. Integrate with Canvas LMS so instructors can associate BrowserLockdown protection with Canvas assessments.
5. Provide clear administrative controls, auditability, reporting, and security controls.
6. Provide a professional HAU-branded experience without distracting students during examinations.
7. Keep the architecture modular so lockdown controls, Canvas integration, monitoring, reporting, and administration can evolve independently.

---

## 3. Major Functional Areas

### 3.1 System Administration
- Manage system-wide configuration.
- Manage users, roles, permissions, integrations, and security policies.
- View system health and audit activity.
- Configure Canvas LMS integration.
- Configure organization branding and supported examination policies.

### 3.2 Faculty / Instructor Portal
- View dashboard and assigned courses.
- Connect or synchronize supported Canvas courses and assessments.
- Create or configure protected exam profiles.
- Select lockdown restrictions.
- Configure monitoring/proctoring requirements.
- View active examination sessions.
- Review incidents and examination reports.

### 3.3 Student Secure Examination Client
- Authenticate or securely launch from the supported LMS flow.
- Validate device/session readiness before starting.
- Apply required lockdown controls.
- Present a minimal, distraction-free examination experience.
- Maintain secure session communication with the server.
- Record allowed monitoring events when enabled.
- Submit and exit safely when the exam is completed.

### 3.4 Proctor / Monitoring Console
- View active students and session states.
- Show webcam tiles when monitoring is enabled and permitted.
- Display connectivity, recording, environment, and policy status.
- Show suspicious-event or violation indicators.
- Provide an incident timeline for each session.
- Allow authorized staff to review incidents after the examination.

### 3.5 Reports and Audit
- Examination session report.
- Student session status.
- Incident and violation timeline.
- Technical errors and connectivity events.
- Administrative audit log.
- Export capability in later phases.

---

## 4. Roles

At minimum, design for the following roles:

- **System Administrator** — full platform administration and integration management.
- **Faculty / Instructor** — manages protected examinations and reviews results/incidents for assigned courses.
- **Proctor** — monitors authorized active examination sessions and reviews incidents as permitted.
- **Student** — launches and completes protected examinations.

Use role-based access control. Do not rely only on hiding UI components; enforce authorization on the server side.

---

## 5. Canvas LMS Integration

The platform should be designed to integrate with Canvas LMS using supported Canvas/LTI/API mechanisms as appropriate.

Expected integration goals include:

- Associate BrowserLockdown with Canvas courses and assessments.
- Allow instructors to enable BrowserLockdown for selected exams/quizzes.
- Provide a secure student launch flow from Canvas where technically appropriate.
- Map Canvas course, assessment, instructor, and student identifiers to local records.
- Avoid storing unnecessary Canvas data.
- Use secure tokens/secrets and proper authorization scopes.
- Design the integration layer separately from the lockdown client so Canvas changes do not require redesigning the entire client.

Final API/LTI choices should be recorded as a Phase 0 architectural decision before production implementation.

---

## 6. Lockdown Capability Requirements

The exact controls depend on the supported operating systems and the native client architecture, but the design should support policy-driven restrictions such as:

- Preventing normal navigation away from the protected exam environment where supported.
- Restricting opening unauthorized applications/windows where supported.
- Restricting common copy/paste and printing actions when enabled.
- Restricting screen capture or screen-sharing behavior where the operating system permits enforcement.
- Restricting unauthorized external navigation.
- Detecting attempts to exit or terminate the protected session.
- Recording relevant policy events for later review.
- Providing a controlled and recoverable exit after successful submission or authorized termination.

Do not claim that browser-only JavaScript can provide operating-system-level lockdown. Strong lockdown controls should be implemented using a supported native desktop client or equivalent privileged mechanism.

---

## 7. Monitoring / Proctoring Requirements

Monitoring features must be configurable and must not be assumed to be enabled for every examination.

Potential capabilities:

- Webcam availability/readiness check.
- Camera feed during an authorized monitored examination.
- Microphone readiness/monitoring only when institutionally approved and explicitly enabled.
- Face-presence or multiple-person indicators only if implemented with an approved model and documented limitations.
- Focus/window/lockdown-policy events.
- Connectivity events.
- Session interruption events.
- Incident timestamps and severity/category.
- Manual proctor notes.
- Post-exam review.

Monitoring events should be treated as indicators for review, not automatic proof of academic misconduct.

---

## 8. UI/UX Design Standard — HAU-Inspired Modern Theme

### 8.1 Design Direction

BrowserLockdown shall use a **modern institutional interface inspired by the visual identity and design language of Holy Angel University (hau.edu.ph)**.

The product must not simply copy the public website. Instead, translate the HAU identity into a clean application-oriented design appropriate for secure examination, administration, and monitoring workflows.

### 8.2 Visual Principles

- Clean, modern, professional, academic appearance.
- Light interface as the primary theme unless a later institutional requirement changes it.
- Strong but restrained use of HAU branding.
- Clear visual hierarchy.
- Generous spacing and readable typography.
- Modern cards, panels, and tables.
- Subtle shadows and borders.
- Consistent border radius and component sizing.
- Consistent status badges and system feedback.
- Avoid visual clutter and excessive animation.

### 8.3 Branding

- Use approved HAU logo assets supplied by the institution.
- Use official/approved HAU brand colors once confirmed.
- Do not guess exact brand color values if an official reference is available.
- Use neutral background and surface colors to maintain readability.
- HAU branding should remain visible but should never reduce exam usability.

### 8.4 Application Layout

For faculty, proctor, and administrative screens, prefer:

- Left sidebar navigation on desktop.
- Top application header.
- Page title and breadcrumb/context area where helpful.
- Dashboard cards for important metrics.
- Clear primary and secondary actions.
- Responsive tables and filtering controls.
- Consistent forms, confirmation dialogs, toasts, and alerts.

Suggested primary navigation:

- Dashboard
- Courses
- Exams
- Students
- Monitoring
- Reports
- Canvas Integration
- Settings

Navigation must remain role-aware.

### 8.5 Student Exam Interface

The student interface must be deliberately minimal.

Show only what is necessary, such as:

- HAU / BrowserLockdown identity.
- Course and exam title.
- Exam timer when applicable.
- Connection and monitoring status.
- Exam content or embedded supported assessment experience.
- Allowed question navigation controls.
- Clear submission control.
- Important technical or policy notices.

Do not expose unnecessary dashboards, menus, administrative navigation, or unrelated links during an active examination.

### 8.6 Monitoring Interface

The proctor monitoring screen should support:

- Student/session cards or camera tiles.
- Student name or authorized identifier.
- Online/offline/connection status.
- Monitoring/recording state.
- Warning or violation indicators.
- Incident count.
- Quick access to a student session timeline.
- Filters by course, assessment, status, and incident severity.

The UI must distinguish between normal status, warning, technical issue, and review-required event without relying on color alone.

### 8.7 Accessibility

- Maintain readable contrast.
- Provide visible keyboard focus where keyboard interaction is permitted.
- Use labels and text in addition to icons for important actions/status.
- Do not use color as the only indicator of severity or state.
- Keep typography readable at common desktop sizes.
- Support screen-reader-friendly semantic markup in the web portal where feasible.

### 8.8 Responsive Behavior

- Faculty/admin/proctor web interfaces should be responsive.
- The secure exam client may use a more controlled layout depending on lockdown requirements.
- Do not compromise security controls to achieve generic mobile responsiveness.
- Initial production support may target institution-approved desktop operating systems first.

### 8.9 Design Consistency Rule

Every new screen, component, and later phase must follow this design system. DeepSeek must not introduce unrelated visual styles on a page-by-page basis.

---

## 9. Architecture Principles

Use a modular architecture with clearly separated concerns:

1. **Web/Application Portal** — administration, faculty, proctor, reporting, Canvas integration.
2. **Backend/API** — authentication, authorization, business logic, sessions, policies, incidents, integrations.
3. **Database** — persistent application state, users, courses, exams, session metadata, incidents, integration records, audit logs.
4. **Secure Desktop Client** — native lockdown enforcement and secure exam session handling.
5. **Monitoring Services** — optional capture/event-processing components, separated from core exam delivery.
6. **Canvas Integration Layer** — Canvas-specific APIs/LTI logic.

Do not tightly couple Canvas-specific implementation into the secure client.

---

## 10. Deployment Model

BrowserLockdown is intended to have server-hosted components for institutional deployment.

Expected deployment model:

- Web portal and backend hosted on a controlled web/application server or container platform.
- Database hosted in an institution-controlled environment.
- HTTPS required.
- Secure secrets management required.
- Reverse proxy/load balancer can be introduced as deployment matures.
- Desktop lockdown client installed on supported examination devices.
- Client communicates securely with BrowserLockdown server APIs.
- Canvas communicates only through supported secure integration methods.

Development may use Docker/containerized services where appropriate, but the secure desktop lockdown client should not be treated as a normal browser container.

---

## 11. Security Requirements

At minimum:

- HTTPS/TLS for network communication.
- Secure password/session handling.
- Server-side RBAC.
- CSRF protection where applicable.
- Input validation and output encoding.
- Rate limiting for sensitive endpoints.
- Secure API tokens and integration secrets.
- Secrets must not be committed to source control.
- Audit logs for sensitive administrative actions.
- Session identifiers must be unpredictable.
- Principle of least privilege.
- Secure update mechanism for the desktop client should be planned.
- Do not log passwords, access tokens, or unnecessary private data.
- Monitoring media and events require access control and retention policies.

---

## 12. Privacy and Data Governance

Because the system may handle webcam recordings, examination records, identifiers, and behavioral/session metadata:

- Collect only data required by the enabled exam policy.
- Clearly distinguish mandatory system events from optional proctoring data.
- Define retention periods before production rollout.
- Limit access to authorized personnel.
- Log access to sensitive monitoring records when appropriate.
- Support institutional privacy notices and consent/acknowledgement flows as required.
- Do not use AI-generated suspicion scores as the sole basis for academic sanctions.

---

# DEVELOPMENT PHASES

## Phase 0 — Foundation, Validation, and Architecture

### Goal

Establish a buildable, secure, and testable foundation before implementing full product features.

### Required Phase 0 Outcomes

1. Confirm product scope and supported roles.
2. Confirm system architecture.
3. Decide initial web technology stack.
4. Decide backend/API approach.
5. Decide database technology.
6. Decide desktop-client technology and initial supported operating system(s).
7. Confirm container/development environment where applicable.
8. Define configuration and environment-variable strategy.
9. Define authentication/RBAC foundation.
10. Define Canvas integration strategy at architecture level.
11. Define secure client/server communication model.
12. Establish repository/project structure.
13. Establish coding standards and basic automated checks.
14. Create a health/status endpoint or equivalent infrastructure verification.
15. Establish initial UI shell/design system direction.
16. Confirm that HAU-inspired UI/UX requirements in this document will govern Phase 1 onward.
17. Document all final Phase 0 decisions.

### Phase 0 Verification Checklist

Phase 0 is complete only when the team can answer **yes** to the following:

- [x] Repository/project structure is created and documented.
- [x] Required services can start successfully in the development environment.
- [x] Backend/API responds successfully to a health check.
- [x] Database connectivity is verified.
- [x] Database migration/schema process is established.
- [x] Authentication approach is documented or minimally scaffolded.
- [x] RBAC model is documented.
- [x] Secure desktop-client approach is selected and justified.
- [x] Initial supported OS target is recorded.
- [x] Canvas integration approach is selected at the architectural level.
- [x] Secret/environment configuration approach is established.
- [x] No production secrets are committed to the repository.
- [x] Basic logging/error-handling strategy is established.
- [x] Initial UI shell or component standard follows the HAU-inspired modern theme.
- [x] Phase 0 decisions and deviations are written into this file.
- [x] Phase 0 verification evidence has been reviewed before Phase 1 begins.

### Phase 0 Final Decisions

> Recorded after Phase 0 verification (see `README.md`, `ARCHITECTURE.md`,
> `SECURITY.md`, `CHANGELOG.md` for detail).

- **Final frontend stack:** Next.js 15 (App Router) + React 19 + TypeScript + Tailwind CSS (in `apps/web`).
- **Final backend/API stack:** NestJS 10 + TypeScript (in `apps/api`).
- **Final database:** MariaDB 11 via Prisma ORM (MySQL provider).
- **Final desktop client technology:** Safe Exam Browser (SEB) as the lockdown engine; the platform generates/manages SEB configurations rather than reimplementing OS lockdown.
- **Initial supported operating system(s):** SEB-supported desktop platforms (Windows and macOS; iOS available for SEB's mobile client). The institution should confirm the exact pilot OS before Phase 3.
- **Development/container approach:** npm-workspace monorepo + Docker Compose (MariaDB, Redis, MinIO, API, web, worker, optional nginx); runtime images run as non-root.
- **Authentication approach:** (decided in Phase 1) local email/password login with scrypt-hashed passwords, opaque database-backed sessions, httpOnly cookie, CSRF protection. Institutional SSO/LTI is deferred to Phase 4.
- **RBAC approach:** server-enforced roles `ADMIN`, `FACULTY`, `PROCTOR`, `STUDENT` via NestJS guards; the frontend only mirrors permissions for UX.
- **Canvas integration approach:** LTI 1.3 (architecture-level decision; implemented in Phase 4).
- **API/client security approach:** HTTPS in deployment, SameSite cookies, CSRF tokens, rate limiting on sensitive endpoints, input validation, secrets via environment variables.
- **Repository structure:** `apps/{web,api,worker}`, `packages/{config,types,shared}`, `infrastructure/`, `docs/`.
- **Logging approach:** NestJS structured Logger; no passwords/tokens/PII; server errors logged via a global exception filter.
- **Test strategy:** Jest unit tests for the API; `npm test`, `npm run typecheck`, `npm run build` as the CI gate.
- **Known limitations:** no automated e2e/browser tests yet; health checks exercise connectivity only; MinIO bucket is private and bootstrapped best-effort.
- **Decisions deferred to later phases:** Canvas LTI 1.3 implementation (Phase 4), SEB configuration details (Phase 3), monitoring/proctoring and media retention (Phase 5/6), official HAU brand color confirmation.

---

## Phase 1 — Identity, Application Shell, and Core Administration

### Goal

Build the usable HAU-themed application foundation on top of the verified Phase 0 architecture.

### Scope

- Login/authentication workflow.
- Role-aware navigation.
- Base dashboard.
- User/account administration appropriate to the selected auth model.
- Application settings shell.
- Reusable UI component system.
- HAU-inspired branding implementation.
- Responsive faculty/admin layout.
- Audit foundations for key administrative events.

### Acceptance Criteria

- [x] Authorized users can sign in through the selected authentication mechanism.
- [x] Unauthorized users cannot access protected server endpoints.
- [x] Role-based navigation and permissions work.
- [x] Main application shell follows the HAU-inspired UI standard.
- [x] No page introduces an unrelated design system.
- [x] Core error/loading/empty states are defined.

### Phase 1 Implementation Results

**Completed features**

- Email/password login and logout; bootstrap administrator auto-created from
  environment variables when no `ADMIN` exists.
- Server-side RBAC (`ADMIN`, `FACULTY`, `PROCTOR`, `STUDENT`) via global
  `AuthGuard` (authentication + CSRF) and `RolesGuard` (`@Roles()`).
- User administration (list/search/filter, create, edit, deactivate, self
  password change) with self-demotion and last-active-admin protections.
- Application settings shell (organization/branding/registration settings) and
  admin audit log (auth/user/settings/system events).
- Role-aware base dashboard (admin metrics + recent activity; minimal view for
  other roles).
- HAU-inspired design system (maroon/gold placeholder palette), reusable UI
  components, login page, app shell with role-aware sidebar navigation, and
  dashboard/profile/admin pages. Loading, error, and empty states are defined.

**Technical decisions**

- Passwords hashed with Node built-in scrypt (`scrypt$N$r$p$salt$hash`), no
  native dependencies.
- Sessions: 256-bit opaque token; SHA-256 hash stored in `sessions` table;
  httpOnly + SameSite=Lax cookie with configurable TTL.
- CSRF: double-submit token (`xsrf-token` cookie echoed in `x-csrf-token`
  header), enforced on all state-changing requests.
- `helmet`, global `ValidationPipe` (whitelist + reject-unknown), rate-limited
  login (10/min/IP), global exception filter with sanitized messages.
- Web ↔ API via Next.js `/api/*` proxy (single origin for cookie handling).

**Configuration changes**

- New environment variables (see `.env.example`): `ADMIN_EMAIL`,
  `ADMIN_FULL_NAME`, `ADMIN_PASSWORD`, `SESSION_TTL_HOURS`, `COOKIE_SECURE`
  (optional), and `API_URL` (web proxy target).
- New Prisma migration `20250821100000_phase1_identity` (tables `users`,
  `sessions`, `audit_logs`, `app_settings`).

**Discovered limitations / notes**

- No automated browser/e2e tests yet; verification is via API unit tests,
  type-check, build, and a manual smoke script.
- HAU brand colors are placeholders inspired by the institution's identity and
  must be reconciled with official values before production.
- Email is used as the unique login identifier; email changes are not yet
  supported (deferred).
- Password reset/forgot-password flow and institutional SSO are deferred to
  later phases.
- Hardening (Phase 1): Redis now connects eagerly at startup so the first
  readiness probe does not transiently report "down"; the global exception
  filter preserves structured payloads (e.g. health check details) instead of
  collapsing them to a generic message.

**Manual verification**

1. Start the stack (`docker compose up --build`) or run API + web locally.
2. Sign in at `/login` with `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
3. Confirm role-aware navigation and that admin-only pages reject non-admins.
4. Create a user, edit role/status, deactivate a user, view the audit log.
5. Verify `GET /api/dashboard` returns 401 without a session and 403 for a
   student calling an admin endpoint.

**Status:** COMPLETE (see the "PHASE 1 RESULTS FOR PROJECT SPECIFICATION" handoff
report for details).

---

## Phase 2 — Courses, Exams, and Lockdown Policy Configuration

### Goal

Allow faculty to manage course/exam records and define BrowserLockdown policies.

### Scope

- Course records.
- Exam records.
- Exam security profile/policy.
- Policy presets.
- Exam lifecycle/status.
- Validation before publishing/enabling a protected exam.

Example policy fields can include:

- Copy/paste restriction.
- Printing restriction.
- External navigation restriction.
- Application switching restriction where supported.
- Screen capture restriction where supported.
- Webcam required.
- Monitoring enabled.
- Authorized exit behavior.

### Phase 2 Implementation Results

**Completed features**

- Course records (code, title, description, term) with admin management and
  faculty instructor assignment; faculty are scoped to their assigned courses
  via `CourseAccessService` (server-enforced).
- Exam records with lifecycle `DRAFT → PUBLISHED → ARCHIVED`, publish/archive
  actions, and a per-exam security policy.
- Policy presets (`isPreset = true`) as reusable templates; selecting a preset
  **copies** its fields into the exam's own policy so edits never mutate the
  preset or other exams.
- Server-side publish validation: policy required, course active,
  `monitoringEnabled ⇒ webcamRequired`, and at least one lockdown/monitoring
  control enabled. Validation returns a structured issue list.
- HAU-themed Courses, Exams, and Policies pages (list/detail/create/edit) with
  a shared policy form and exam status badges.

**Technical decisions**

- Courses are **admin-managed**; faculty manage exams/policies only within their
  assigned courses (matches the spec's "assigned courses" model and prepares for
  Canvas/SIS sync in Phase 4).
- Presets are **copy-on-select** templates, never referenced by exams.
- Policy fields: `restrictCopyPaste`, `restrictPrinting`,
  `restrictExternalNavigation`, `restrictApplicationSwitching`,
  `restrictScreenCapture`, `webcamRequired`, `monitoringEnabled`,
  `authorizedExitBehavior` (`ALLOW | SUBMIT | BLOCK`).
- New audit categories `COURSE`, `EXAM`, `POLICY`; every create/update/archive/
  publish/instructor change is audited.

**Configuration changes**

- New Prisma migration `20250821120000_phase2_courses_exams` (tables `courses`,
  `course_instructors`, `exams`, `exam_policies`; enums `ExamStatus`,
  `ExitBehavior`; extended `AuditCategory`).
- No new environment variables.

**Discovered limitations / notes**

- OS-level lockdown enforcement is still the desktop client's responsibility
  (Phase 3); Phase 2 defines and validates the required policy only.
- No Canvas course sync yet (Phase 4); courses are locally managed.
- Policy fields are stored as booleans on a single `exam_policies` row; nested
  per-control detail (e.g. allowed domains) is deferred.

**Manual verification**

1. Admin: create a course, create a policy preset, assign a faculty instructor.
2. Faculty: sign in and confirm only assigned courses are visible; creating an
   exam in an unassigned course returns 403.
3. Faculty: create an exam using the preset; publish succeeds.
4. Faculty: create an exam with no controls and confirm publish is blocked with
   a structured issue list.

**Status:** COMPLETE.

---

## Phase 3 — Secure Desktop Client Prototype

### Goal

Implement the first controlled secure examination client using the architecture selected in Phase 0.

### Scope

- Device/client registration or secure session enrollment.
- Exam-session launch.
- Server policy retrieval.
- Initial supported lockdown controls.
- Controlled exam window.
- Heartbeat/session-state reporting.
- Secure exit/submission workflow.
- Local tamper/error event reporting where feasible.

Do not implement fake OS-level controls in browser JavaScript merely to satisfy a UI demo.

### Phase 3 Implementation Results

**Completed features**

- SEB config generation (`SebService`): a `.seb` plist generated from each
  exam's `ExamPolicy`, targeting Windows + macOS, with a one-time launch token
  and a Browser Exam Key.
- Exam sessions (`exam_sessions`) with a `PENDING → STARTED → SUBMITTED/ABORTED`
  state machine and hashed launch tokens.
- Session events (`session_events`) for focus loss, exit attempts, errors,
  policy fetches, and submission.
- Launch flow (`POST /exams/:id/launch`), token-authenticated session endpoints
  (`GET /session/current`, `POST /session/heartbeat|event|submit|abort`), and
  `GET /exams/available` for students.
- Minimal distraction-free student exam screen at `/exam?token=…` (timer,
  connection status, heartbeat, submit/exit) and a `/exam/done` page.
- Student "Available Exams" page that downloads the `.seb` config.

**Technical decisions**

- **Initial supported operating systems:** Windows and macOS (SEB-supported).
- **Lockdown engine:** Safe Exam Browser; the platform generates/manages SEB
  configs and does not reimplement OS lockdown.
- **Launch authentication:** one-time opaque token embedded in the SEB start
  URL (SHA-256 stored server-side); no separate in-SEB login.
- **SEB verification:** the `X-SafeExamBrowser-ConfigKeyHash` header is checked
  against the issued Browser Exam Key hash — enforced in production, bypassed
  in development (`SEB_ENFORCE_HEADERS`).
- **Policy → SEB mapping** (first-pass, validate against the installed SEB
  version): `restrictScreenCapture ⇒ enablePrintScreen=false`, `restrictCopyPaste
  ⇒ enableCtrlKey/enableAltKey=false`, exit behavior ⇒ `allowQuit`/`quitURL`;
  kiosk mode (`enableSebBrowser`) enforces external-navigation/app-switching
  restrictions. `webcamRequired`/`monitoringEnabled` are proctoring concepts
  enforced in Phase 5, not SEB keys.

**Configuration changes**

- New env vars (see `.env.example`): `WEB_URL`, `SEB_ALLOW_VM`,
  `SEB_ENFORCE_HEADERS`.
- New Prisma migration `20250821130000_phase3_exam_sessions` (tables
  `exam_sessions`, `session_events`; enums `ExamSessionStatus`,
  `SessionEventType`).

**Discovered limitations / notes**

- Enrollment/roster scoping for which exams a student can launch is deferred to
  Phase 4 (Canvas); Phase 3 lists all published exams of active courses.
- The full SEB `X-SafeExamBrowser-RequestHash` validation is deferred to
  Phase 7 hardening; Phase 3 verifies the ConfigKeyHash.
- The policy → SEB key mapping is best-effort and must be reconciled with the
  installed SEB version during manual testing.
- VM testing requires `WEB_URL` to be the host's reachable LAN IP.

**Manual verification**

1. Publish an exam (Phase 2).
2. Sign in as a student → "Available Exams" → Launch (downloads `.seb`).
3. Open the `.seb` file in Safe Exam Browser (VM for Windows, native for macOS).
4. Confirm the locked-down screen loads, the timer runs, and submit/exit work.
5. Confirm `POST /session/*` with an invalid token returns 401.

**Status:** COMPLETE.

---

## Phase 4 — Canvas LMS Integration

### Goal

Connect BrowserLockdown with Canvas using the strategy selected in Phase 0.

### Scope

- Institutional Canvas configuration.
- Secure credentials/keys.
- Course/assessment mapping or synchronization.
- Instructor workflow for enabling BrowserLockdown on eligible assessments.
- Student launch flow where supported.
- Error handling for missing/expired integration credentials.
- Integration audit events.

### Phase 4 Implementation Results

**Completed features**

- LTI 1.3 OIDC third-party login (`GET /api/lti/login`) and resource-link
  launch (`POST /api/lti/launch`) with nonce/state handling, RS256 id-token
  signature verification against the Canvas JWKS, issuer/audience/deployment/
  expiry validation, and single-use nonce replay protection.
- Canvas→local mapping on launch: users (`User.ltiSubject`), courses
  (`Course.canvasCourseId`), and assessments (`Exam.ltiResourceLinkId`,
  `Exam.canvasAssignmentId`) are auto-provisioned/idempotently linked from the
  LTI claims.
- Instructor enable workflow: an instructor launching from Canvas is signed in,
  assigned to the mapped course, and redirected to the exam page to configure a
  policy and publish; students launching from Canvas are enrolled and handed a
  Safe Exam Browser launch (the `/canvas` landing page).
- Student enrollment scoping: `course_enrollments` (populated from student LTI
  launches) now scopes `GET /exams/available` and `POST /exams/:id/launch`;
  students with no recorded enrollments keep the Phase 3 "all published"
  fallback.
- Admin Canvas Integration page (`/admin/canvas`) showing non-secret config
  status, missing environment variables, the OIDC/launch URLs, and the tool's
  public JWK for Canvas registration.
- Integration audit events (`INTEGRATION` category): `lti.launch` and
  `lti.provision.user|course|exam`.
- Error handling: login/launch endpoints return 503 with a clear message when
  Canvas is unconfigured; invalid state/nonce/signature return 4xx.

**Technical decisions**

- Canvas-specific logic is isolated in `apps/api/src/lti/` (JWT/JWKS helpers +
  launch orchestration); the core lockdown client and SEB flow are unchanged.
- JWT verification uses Node's built-in crypto (RS256 + JWKS) with no
  third-party JWT dependency.
- Canvas platform config (issuer, client id, deployment id, URLs, tool keypair)
  lives in environment variables; the database stores only identifiers, nonces,
  and login states — never secrets.
- LTI Advantage services (Names & Roles Provisioning, Line Items/AGS) are
  deferred; the tool keypair is reported but not yet used for client assertions.

**Configuration changes**

- New environment variables wired into `@sep/config` and `docker-compose.yml`:
  `LTI_ISSUER`, `LTI_CLIENT_ID`, `LTI_DEPLOYMENT_ID`, `LTI_AUTH_LOGIN_URL`,
  `LTI_AUTH_TOKEN_URL`, `LTI_JWKS_URL`, `APP_PRIVATE_KEY`, `APP_PUBLIC_KEY`,
  and `WEB_URL` (used for the LTI redirect URLs).
- New Prisma migration `20250821140000_phase4_canvas_lti` (columns
  `User.ltiSubject`, `Course.canvasCourseId`, `Exam.ltiResourceLinkId`,
  `Exam.canvasAssignmentId`; tables `course_enrollments`, `lti_login_states`,
  `lti_nonces`; `AuditCategory` extended with `INTEGRATION`).

**Discovered limitations / notes**

- Roster sync via Names & Roles Provisioning Service is deferred; enrollment is
  recorded from student launches only.
- The tool keypair (`APP_PRIVATE_KEY`/`APP_PUBLIC_KEY`) is not yet used (it is
  required for LTI Advantage client assertions); it is surfaced on the admin
  page for future wiring.
- Existing users are linked by `email` or `ltiSubject`; their role is never
  auto-promoted by an LTI launch (defensive against privilege changes).
- Canvas must be configured with the tool's `loginUrl`/`launchUrl` (shown on
  `/admin/canvas`) and a matching LTI 1.3 developer key/deployment.
- **LTI 1.1 parallel path (deviation):** the institution's Canvas is configured
  for LTI 1.1 only, so a legacy launch endpoint (`POST /api/lti11/launch`,
  OAuth 1.0a HMAC-SHA1) was added alongside 1.3. It reuses the same
  Canvas→local mapping/session flow. LTI 1.1 is deprecated and retained only
  for this environment; new deployments should prefer LTI 1.3.

**Manual verification**

1. Leave the LTI environment variables empty and confirm `GET /api/lti/login`
   and `POST /api/lti/launch` return 503 while `GET /api/lti/config` reports
   the missing variables.
2. Configure Canvas LTI 1.3 with the issuer, client id, deployment id, URLs,
   and a developer key; register the tool's launch URL and public JWK.
3. Launch the tool from Canvas as an instructor: confirm the instructor is
   signed in, the course/assessment are mapped, and the exam page opens for
   policy configuration and publish.
4. Launch from Canvas as a student: confirm enrollment is recorded and the
   Safe Exam Browser config download works for the mapped published exam.
5. Confirm a replayed launch (same nonce/state) is rejected and audit events
   appear under the `INTEGRATION` category.

**Status:** COMPLETE.

---

## Phase 5 — Monitoring and Proctor Console

### Goal

Add configurable monitored-session capabilities.

### Scope

- Pre-exam readiness checks.
- Authorized webcam monitoring.
- Live session status.
- Proctor dashboard.
- Incident markers.
- Session timeline.
- Technical-event differentiation.
- Review workflow.

### Phase 5 Implementation Results (first slice)

**Completed features**

- **Live session status** — `GET /api/monitoring/sessions` derives connectivity
  (`connected` / `stale` / `ended` / `no-monitoring`) from session state and
  heartbeat recency; Canvas-launched SEB sessions are correctly marked
  `no-monitoring` (they don't heartbeat).
- **Proctor dashboard** — `/monitoring` (list/filter) and `/monitoring/[id]`
  (timeline + incidents) for `ADMIN`/`FACULTY`/`PROCTOR`, with faculty scoped to
  their assigned courses.
- **Session timeline** — `session_events` surfaced with a category
  (`POLICY` vs `TECHNICAL` vs `SYSTEM`) so reviewers distinguish policy signals
  from technical errors.
- **Incident markers + review workflow** — `session_incidents` (severity
  `INFO`/`WARNING`/`CRITICAL`, status `OPEN`/`REVIEWED`/`RESOLVED`, category,
  note, author) with an audited create/resolve workflow.

**Device readiness (pre-exam, implemented earlier)**

- Policy fields `maxMonitors` (default 1), `blockExternalStorage` (default
  false), and `deviceCheckRequired` (default false, opt-in gate), plus publish
  validation (`maxMonitors ≥ 1`; `blockExternalStorage ⇒ deviceCheckRequired`).
- `POST /exams/:id/readiness` records a device report in `device_readiness` and
  returns the server verdict.
- `POST /exams/:id/launch` enforces the gate when `deviceCheckRequired` is set.

**Configuration changes**

- New Prisma migration `20250821170000_phase5_monitoring` (table
  `session_incidents`; enums `IncidentSeverity`, `IncidentStatus`).

**Discovered limitations / notes**

- **Webcam capture is deliberately deferred** — it requires a client that can
  stream the camera (native agent or SEB Server) plus a media retention/consent
  policy before any video is stored. Revisit later.
- **Native device-check agent** — a dependency-free CLI scaffold exists
  (`desktop/readiness-agent.mjs`); a signed GUI and webcam capture remain
  deferred.
- Monitoring events and incidents are indicators for human review, never
  automatic proof of misconduct.

**Status:** COMPLETE (Phase 5 core: live status, timeline, incidents, proctor
console, device readiness — **webcam monitoring deferred, revisit later**).

---

## Phase 6 — Incident Review, Reports, and Audit

### Goal

Provide useful evidence and operational reporting without automatically equating system flags with misconduct.

### Scope

- Student examination-session report.
- Incident timeline.
- Event severity/category.
- Proctor notes.
- Technical-error records.
- Search/filtering.
- Export options as approved.
- Administrative audit views.

### Phase 6 Implementation Results

**Completed features**

- **Search/filter** on the session list: `GET /api/monitoring/sessions` now
  accepts `search` (student name/email/exam title) and `severity` (open-incident
  severity).
- **Incident summary** — each session carries `maxIncidentSeverity` (highest
  severity among open incidents) for review/filtering.
- **Reports page** (`/reports`, ADMIN/FACULTY/PROCTOR) — an incident-review table
  with search + severity/status filters and "View report" links into the
  per-session timeline/incidents view (Phase 5).
- **Administrative audit views** already exist from Phase 1 (`/admin/audit`) and
  remain the source of truth for audit events.

**Discovered limitations / notes**

- CSV/PDF export is deferred until an export format is approved.
- The per-session "report" reuses the Phase 5 timeline + incidents view; there
  is no separate printed report document yet.

**Status:** COMPLETE (core slice; export deferred).

---

## Phase 7 — Hardening, Testing, and Controlled Pilot

### Goal

Validate reliability, security, usability, and operational readiness before broader deployment.

### Scope

- Unit/integration/end-to-end testing.
- Lockdown bypass testing within the authorized test environment.
- API/security testing.
- Canvas integration testing.
- Client crash/recovery testing.
- Network interruption testing.
- Monitoring failure-mode testing.
- Accessibility/usability review.
- Faculty/proctor workflow testing.
- Controlled student pilot.
- Privacy/data-retention validation.

---

## Phase 8 — Production Deployment and Operations

### Goal

Deploy the approved platform in the institution-controlled production environment.

### Scope

- Production server deployment.
- TLS certificates.
- Production database and backups.
- Monitoring/logging.
- Secure configuration/secrets.
- Desktop-client packaging and distribution.
- Update mechanism.
- Operational documentation.
- Admin/faculty/proctor training.
- Support/escalation procedure.
- Backup/restore testing.
- Post-deployment review.

---

# PHASE HANDOFF RULE

At the end of **every phase**, update this document before proceeding.

Required handoff steps:

1. Finish the phase implementation.
2. Run the phase verification/acceptance checks.
3. Record the actual technical decisions made.
4. Record any changes from the original plan.
5. Record known issues and deferred work.
6. Update the next phase if earlier decisions changed its assumptions.
7. Mark completed acceptance items.
8. Commit/save the updated specification with the source code.
9. Only then begin the next phase.

This prevents DeepSeek or another development assistant from continuing based on outdated assumptions.

---

# DEEPSEEK DEVELOPMENT INSTRUCTIONS

When using this file with DeepSeek, instruct it to follow these rules:

1. Read this entire file before implementing a phase.
2. Treat this document as the primary source of truth.
3. Work on **one phase at a time** unless specifically instructed otherwise.
4. Do not silently change the architecture.
5. If implementation requires a deviation, document the deviation in the phase notes.
6. Do not invent fake security controls solely to make the UI appear complete.
7. Enforce permissions on the server, not only in the frontend.
8. Do not hard-code secrets.
9. Maintain the HAU-inspired UI/UX design standard across all screens.
10. Keep the student examination UI minimal and distraction-free.
11. Keep Canvas-specific logic isolated from the core lockdown client.
12. Add tests appropriate to each phase.
13. Before declaring a phase complete, run its verification checks and provide evidence/results.
14. Update this file at the end of each completed phase.

---

# PROJECT CHANGE LOG

## 2026-08-21 — UI/UX and Phase Handoff Update

Added:

- HAU-inspired modern institutional UI/UX standard.
- Role-specific interface requirements.
- Student minimal exam-screen requirements.
- Faculty/admin application-shell guidance.
- Monitoring-console visual requirements.
- Accessibility and responsive-design requirements.
- Phase 0 verification checklist.
- Phase 0 final-decision recording section.
- Mandatory end-of-phase specification update process.
- DeepSeek rules to preserve design and architecture consistency.

---

# CURRENT NEXT ACTION

Phases 0, 1, 2, 3, 4, 5, and 6 are complete. **Do not begin Phase 7** until
explicitly instructed.

Deferred items (revisit later):

1. **Webcam capture** (Phase 5) — requires a native client / SEB Server plus a
   media retention/consent policy.
2. Signed GUI + webcam for the native device-check agent (CLI scaffold done:
   `desktop/readiness-agent.mjs`).
3. CSV/PDF export (Phase 6) — deferred until an export format is approved.
4. Auto-generated incident markers from policy events (optional).

When Phase 7 is requested:

1. Re-read this updated specification.
2. Add unit/integration/end-to-end tests, lockdown-bypass testing, API/security
   testing, Canvas integration testing, client crash/recovery + network
   interruption testing, and accessibility/usability review.
3. Run a controlled student pilot and validate privacy/data-retention.
4. Update this file (Phase 7 results) before proceeding further.

