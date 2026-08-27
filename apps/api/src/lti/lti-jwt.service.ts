import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHash, createPublicKey, verify as verifySignature } from 'node:crypto';
import type { KeyObject } from 'node:crypto';

/**
 * Minimal LTI 1.3 JWT/JWKS helpers implemented on Node's built-in crypto —
 * no third-party JWT dependency. Canvas signs its id tokens with RS256 and
 * publishes the corresponding public keys at a JWKS endpoint.
 */

export interface Jwk {
  kty?: string;
  kid?: string;
  alg?: string;
  use?: string;
  n?: string;
  e?: string;
}

export interface JwkSet {
  keys: Jwk[];
}

export interface LtiClaims {
  iss: string;
  aud: string | string[];
  sub: string;
  exp: number;
  iat: number;
  nonce: string;
  deploymentId: string;
  email?: string;
  name?: string;
  givenName?: string;
  familyName?: string;
  roles?: string[];
  context?: { id?: string; label?: string; title?: string };
  resourceLink?: { id?: string; title?: string };
  custom?: Record<string, string>;
  [key: string]: unknown;
}

export interface VerifyIdTokenOptions {
  issuer: string;
  clientId: string;
  deploymentId: string;
  nonce: string;
  jwks: JwkSet;
  nowMs?: number;
  maxSkewMs?: number;
}

interface DecodedJwt {
  header: { alg?: string; kid?: string; typ?: string };
  payload: Record<string, unknown>;
  signingInput: string;
  signature: Buffer;
}

/** LTI 1.3 claim names (the full IMS/Canvas URIs are normalized to short keys). */
const LTI_CLAIM = {
  deploymentId: 'https://purl.imsglobal.org/spec/lti/claim/deployment_id',
  roles: 'https://purl.imsglobal.org/spec/lti/claim/roles',
  context: 'https://purl.imsglobal.org/spec/lti/claim/context',
  resourceLink: 'https://purl.imsglobal.org/spec/lti/claim/resource_link',
  custom: 'https://purl.imsglobal.org/spec/lti/claim/custom',
} as const;

function normalizeClaims(payload: Record<string, unknown>): LtiClaims {
  return {
    iss: payload.iss as string,
    aud: payload.aud as string | string[],
    sub: payload.sub as string,
    exp: payload.exp as number,
    iat: payload.iat as number,
    nonce: payload.nonce as string,
    deploymentId: payload[LTI_CLAIM.deploymentId] as string,
    email: payload.email as string | undefined,
    name: payload.name as string | undefined,
    givenName: payload.given_name as string | undefined,
    familyName: payload.family_name as string | undefined,
    roles: payload[LTI_CLAIM.roles] as string[] | undefined,
    context: payload[LTI_CLAIM.context] as
      | { id?: string; label?: string; title?: string }
      | undefined,
    resourceLink: payload[LTI_CLAIM.resourceLink] as
      | { id?: string; title?: string }
      | undefined,
    custom: payload[LTI_CLAIM.custom] as Record<string, string> | undefined,
  };
}

function base64urlDecode(input: string): Buffer {
  return Buffer.from(input.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
}

function decodeJwt(token: string): DecodedJwt {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new UnauthorizedException('Malformed LTI token');
  }
  try {
    const header = JSON.parse(base64urlDecode(parts[0]).toString('utf8'));
    const payload = JSON.parse(base64urlDecode(parts[1]).toString('utf8'));
    return {
      header,
      payload,
      signingInput: `${parts[0]}.${parts[1]}`,
      signature: base64urlDecode(parts[2]),
    };
  } catch {
    throw new UnauthorizedException('Malformed LTI token');
  }
}

function jwkToKeyObject(jwk: Jwk): KeyObject {
  if (jwk.kty !== 'RSA' || !jwk.n || !jwk.e) {
    throw new UnauthorizedException('Unsupported Canvas signing key');
  }
  return createPublicKey({
    key: { kty: 'RSA', n: jwk.n, e: jwk.e },
    format: 'jwk',
  });
}

@Injectable()
export class LtiJwtService {
  /** Fetch a JWKS document over HTTPS (Canvas public keys). */
  async fetchJwks(url: string): Promise<JwkSet> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    try {
      const response = await fetch(url, { signal: controller.signal });
      if (!response.ok) {
        throw new UnauthorizedException(
          `Canvas JWKS request failed (${response.status})`,
        );
      }
      const data = (await response.json()) as JwkSet;
      if (!data || !Array.isArray(data.keys)) {
        throw new UnauthorizedException('Canvas JWKS response is malformed');
      }
      return data;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Verify an LTI id token (signature + required claims). Returns the decoded
   * claims on success; throws UnauthorizedException on any failure.
   */
  verifyIdToken(token: string, options: VerifyIdTokenOptions): LtiClaims {
    const now = options.nowMs ?? Date.now();
    const skew = options.maxSkewMs ?? 30_000;
    const decoded = decodeJwt(token);

    if (decoded.header.alg !== 'RS256') {
      throw new UnauthorizedException('Unsupported LTI token algorithm');
    }

    const key = this.pickKey(options.jwks, decoded.header.kid);
    const keyObject = jwkToKeyObject(key);
    const valid = verifySignature(
      'RSA-SHA256',
      Buffer.from(decoded.signingInput),
      keyObject,
      decoded.signature,
    );
    if (!valid) {
      throw new UnauthorizedException('LTI token signature is invalid');
    }

    const claims = normalizeClaims(decoded.payload);

    if (claims.iss !== options.issuer) {
      throw new UnauthorizedException('LTI token issuer is invalid');
    }
    const audiences = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (!audiences.includes(options.clientId)) {
      throw new UnauthorizedException('LTI token audience is invalid');
    }
    if (typeof claims.exp !== 'number' || claims.exp * 1000 <= now - skew) {
      throw new UnauthorizedException('LTI token is expired');
    }
    if (typeof claims.iat !== 'number' || claims.iat * 1000 > now + skew) {
      throw new UnauthorizedException('LTI token issued in the future');
    }
    if (typeof claims.nonce !== 'string' || claims.nonce !== options.nonce) {
      throw new UnauthorizedException('LTI nonce is invalid');
    }
    if (claims.deploymentId !== options.deploymentId) {
      throw new UnauthorizedException('LTI deployment id is invalid');
    }
    if (typeof claims.sub !== 'string' || claims.sub.length === 0) {
      throw new UnauthorizedException('LTI token is missing the subject');
    }

    return claims;
  }

  /**
   * Export the tool's public key as a JWK (for the Canvas developer-key
   * configuration). Returns null when the PEM value is missing or invalid.
   */
  exportPublicJwk(
    pem: string,
    extra: { alg?: string; use?: string } = {},
  ): { kty: string; n: string; e: string; kid: string; alg: string; use: string } | null {
    try {
      const keyObject = createPublicKey(pem);
      const jwk = keyObject.export({ format: 'jwk' }) as {
        kty?: string;
        n?: string;
        e?: string;
      };
      if (jwk.kty !== 'RSA' || !jwk.n || !jwk.e) {
        return null;
      }
      const kid = createHash('sha256')
        .update(JSON.stringify({ e: jwk.e, kty: 'RSA', n: jwk.n }))
        .digest('base64url');
      return {
        kty: 'RSA',
        n: jwk.n,
        e: jwk.e,
        kid,
        alg: extra.alg ?? 'RS256',
        use: extra.use ?? 'sig',
      };
    } catch {
      return null;
    }
  }

  private pickKey(jwks: JwkSet, kid: string | undefined): Jwk {
    const candidates = jwks.keys.filter((key) => key.kty === 'RSA' && key.n && key.e);
    if (candidates.length === 0) {
      throw new UnauthorizedException('Canvas JWKS has no usable keys');
    }
    if (kid) {
      const match = candidates.find((key) => key.kid === kid);
      if (match) {
        return match;
      }
    }
    // Fall back to a single signing key (common for Canvas test instances).
    if (candidates.length === 1) {
      return candidates[0];
    }
    throw new UnauthorizedException('Canvas signing key was not found');
  }
}
