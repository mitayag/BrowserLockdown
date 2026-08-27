#!/usr/bin/env node
/**
 * Local Canvas LTI 1.3 simulator — lets you exercise the full OIDC login +
 * resource-link launch flow against a running BrowserLockdown API without a
 * real Canvas instance.
 *
 * It plays the "Canvas platform" role:
 *   - GET  /jwks       → the public key(s) the API uses to verify id tokens
 *   - GET  /authorize  → Canvas's OIDC authorize endpoint (returns an
 *                        auto-submitting form that POSTs id_token + state back)
 *   - GET  /token      → stub for LTI Advantage token exchange (not implemented)
 *
 * Usage:
 *   1. Set the env vars shown at startup in `.env`, then restart the API
 *      (`docker compose up -d api`).
 *   2. `node infrastructure/scripts/lti-simulator.mjs`
 *   3. Open one of the printed "Instructor launch" / "Student launch" URLs in
 *      your browser.
 *
 * Config (override via env, matching your `.env`):
 *   SIM_PORT, SIM_ISSUER, SIM_CLIENT_ID, SIM_DEPLOYMENT_ID,
 *   SIM_COURSE_ID, SIM_RESOURCE_LINK_ID, API_ORIGIN (the browser-reachable
 *   web origin, i.e. WEB_URL).
 */
import { createServer } from 'node:http';
import { generateKeyPairSync, createSign, createHash } from 'node:crypto';

const PORT = Number(process.env.SIM_PORT ?? 4010);
const ISSUER = process.env.SIM_ISSUER ?? 'https://canvas.test';
const CLIENT_ID = process.env.SIM_CLIENT_ID ?? 'client-123';
const DEPLOYMENT_ID = process.env.SIM_DEPLOYMENT_ID ?? 'deployment-1';
const COURSE_ID = process.env.SIM_COURSE_ID ?? '99100000000000001';
const RESOURCE_LINK_ID =
  process.env.SIM_RESOURCE_LINK_ID ?? '99100000000000099';
// Browser-reachable web origin (must equal WEB_URL on the API).
const API_ORIGIN = (process.env.API_ORIGIN ?? 'http://localhost:3002').replace(
  /\/+$/,
  '',
);

const { privateKey, publicKey } = generateKeyPairSync('rsa', {
  modulusLength: 2048,
});
const publicJwk = publicKey.export({ format: 'jwk' });
const KID = 'lti-simulator-key';
const jwks = { keys: [{ ...publicJwk, kid: KID, alg: 'RS256', use: 'sig' }] };

const b64url = (input) => Buffer.from(input).toString('base64url');

function signToken(payload) {
  const header = { alg: 'RS256', kid: KID, typ: 'JWT' };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const input = `${h}.${p}`;
  const sig = createSign('RSA-SHA256').update(input).end().sign(privateKey);
  return `${h}.${p}.${b64url(sig)}`;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const LTI = {
  deploymentId: 'https://purl.imsglobal.org/spec/lti/claim/deployment_id',
  roles: 'https://purl.imsglobal.org/spec/lti/claim/roles',
  context: 'https://purl.imsglobal.org/spec/lti/claim/context',
  resourceLink: 'https://purl.imsglobal.org/spec/lti/claim/resource_link',
  targetLinkUri: 'https://purl.imsglobal.org/spec/lti/claim/target_link_uri',
  version: 'https://purl.imsglobal.org/spec/lti/claim/version',
};

/** Derive the simulated Canvas user from the login_hint. */
function resolveUser(loginHint = '') {
  const hint = loginHint.trim();
  const isInstructor = /instructor|faculty|teacher|prof/i.test(hint);
  const email =
    /@/.test(hint) && hint.length > 3
      ? hint
      : isInstructor
        ? 'instructor@hau.edu.ph'
        : 'student@hau.edu.ph';
  const role = isInstructor
    ? 'http://purl.imsglobal.org/vocab/lis/v2/membership#Instructor'
    : 'http://purl.imsglobal.org/vocab/lis/v2/membership#Learner';
  const name = isInstructor ? 'Canvas Instructor' : 'Canvas Student';
  const sub = isInstructor ? 'inst-0001' : 'stud-0001';
  return { email, name, role, sub };
}

function buildIdToken(params) {
  const user = resolveUser(params.login_hint);
  const now = Math.floor(Date.now() / 1000);
  return signToken({
    iss: ISSUER,
    aud: CLIENT_ID,
    sub: user.sub,
    exp: now + 600,
    iat: now,
    nonce: params.nonce,
    [LTI.deploymentId]: DEPLOYMENT_ID,
    email: user.email,
    name: user.name,
    given_name: user.name.split(' ')[0],
    family_name: user.name.split(' ').slice(1).join(' ') || 'User',
    [LTI.roles]: [user.role],
    [LTI.context]: { id: COURSE_ID, label: 'CS101', title: 'Intro to CS' },
    [LTI.resourceLink]: {
      id: RESOURCE_LINK_ID,
      title: 'Canvas Midterm',
    },
    [LTI.targetLinkUri]: params.redirect_uri,
    [LTI.version]: '1.3.0',
  });
}

function autoSubmitForm(action, fields) {
  const inputs = Object.entries(fields)
    .map(
      ([name, value]) =>
        `<input type="hidden" name="${escapeHtml(name)}" value="${escapeHtml(value)}" />`,
    )
    .join('\n    ');
  return `<!doctype html>
<html>
<body onload="document.forms[0].submit()">
  <form method="post" action="${escapeHtml(action)}">
    ${inputs}
    <noscript><button type="submit">Continue</button></noscript>
  </form>
</body>
</html>`;
}

function loginUrl(loginHint) {
  const params = new URLSearchParams({
    iss: ISSUER,
    login_hint: loginHint,
    target_link_uri: `${API_ORIGIN}/api/lti/launch`,
    client_id: CLIENT_ID,
    lti_deployment_id: DEPLOYMENT_ID,
  });
  return `${API_ORIGIN}/api/lti/login?${params.toString()}`;
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', `http://${req.headers.host ?? 'localhost'}`);

  if (url.pathname === '/jwks') {
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(jwks));
    return;
  }

  if (url.pathname === '/authorize') {
    const params = Object.fromEntries(url.searchParams.entries());
    const idToken = buildIdToken(params);
    const html = autoSubmitForm(params.redirect_uri, {
      id_token: idToken,
      state: params.state,
    });
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }

  if (url.pathname === '/token') {
    res.writeHead(501, { 'content-type': 'application/json' });
    res.end(
      JSON.stringify({
        error: 'not_implemented',
        message: 'LTI Advantage token exchange is deferred (Phase 5+).',
      }),
    );
    return;
  }

  res.writeHead(404, { 'content-type': 'text/plain' });
  res.end('not found');
});

server.listen(PORT, () => {
  // A public-key thumbprint so you can eyeball that JWKS matches what the API
  // verifies.
  const thumbprint = createHash('sha256')
    .update(JSON.stringify({ e: publicJwk.e, kty: 'RSA', n: publicJwk.n }))
    .digest('base64url');

  console.log(`
======================================================================
  Canvas LTI 1.3 simulator  (listening on :${PORT})
======================================================================

1) Add these values to your .env, then restart the API:
     WEB_URL=${API_ORIGIN}
     LTI_ISSUER=${ISSUER}
     LTI_CLIENT_ID=${CLIENT_ID}
     LTI_DEPLOYMENT_ID=${DEPLOYMENT_ID}
     LTI_AUTH_LOGIN_URL=http://localhost:${PORT}/authorize
     LTI_AUTH_TOKEN_URL=http://localhost:${PORT}/token
     LTI_JWKS_URL=http://host.docker.internal:${PORT}/jwks
       (use localhost instead of host.docker.internal if the API runs
        directly on the host, not in Docker)

   Then:  docker compose up -d api

2) Open these URLs in your browser (one at a time):

   Instructor launch:
     ${loginUrl('instructor@hau.edu.ph')}

   Student launch:
     ${loginUrl('student@hau.edu.ph')}

   The flow ends on /canvas. Instructor → configure/publish the exam;
   student → download the SEB config.

Endpoints served here:
   JWKS:    http://localhost:${PORT}/jwks   (kid: ${KID}, thumbprint: ${thumbprint})
   Authorize: http://localhost:${PORT}/authorize
======================================================================
`);
});
