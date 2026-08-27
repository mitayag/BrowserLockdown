# LTI 1.3 integration

BrowserLockdown acts as an **LTI 1.3 tool** (Canvas is the platform). This
document covers the Phase 4 implementation.

## Flows

1. **OIDC third-party login** — Canvas redirects the user to
   `GET /api/lti/login`. The API validates `iss`/`client_id`/`deployment_id`,
   stores a single-use `state → (nonce, target_link_uri)` mapping in
   `lti_login_states`, and redirects back to Canvas with a `nonce` and `state`.

2. **Launch** — Canvas posts the `id_token` + `state` to `POST /api/lti/launch`.
   The API verifies the state, verifies the id token (RS256 signature against
   the Canvas JWKS, issuer, audience, deployment id, expiry, nonce), rejects
   replayed nonces (`lti_nonces`), then maps Canvas identifiers to local
   records and signs the user in before redirecting to `/canvas`.

3. **Instructor** — mapped course + assessment, instructor assignment, then the
   exam page for policy configuration/publish.

4. **Student** — enrollment record + Safe Exam Browser config hand-off.

## Identifier mapping

| Canvas claim | Local field |
|--------------|-------------|
| `sub` | `User.ltiSubject` |
| `context.id` | `Course.canvasCourseId` |
| `resource_link.id` | `Exam.ltiResourceLinkId` |
| custom `canvas_assignment_id` | `Exam.canvasAssignmentId` (best-effort) |

## Configuration

All platform configuration comes from environment variables (never the
database or source control):

- `LTI_ISSUER`, `LTI_CLIENT_ID`, `LTI_DEPLOYMENT_ID`
- `LTI_AUTH_LOGIN_URL`, `LTI_AUTH_TOKEN_URL`, `LTI_JWKS_URL`
- `APP_PRIVATE_KEY`, `APP_PUBLIC_KEY` (PEM; only needed for LTI Advantage)

The admin page `/admin/canvas` reports non-secret status and the tool's
`loginUrl`/`launchUrl`/public JWK for Canvas registration.

## Not implemented (deferred)

- Names & Roles Provisioning Service (roster sync) — enrollment is recorded
  from student launches only.
- Line Items / Assignment & Grade Services.
- Tool client-assertion signing (the keypair is wired but unused until LTI
  Advantage is implemented).
