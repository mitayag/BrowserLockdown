import { UnauthorizedException } from '@nestjs/common';
import {
  createSign,
  generateKeyPairSync,
  type KeyObject,
} from 'node:crypto';
import { LtiJwtService, type JwkSet } from './lti-jwt.service';

const DEPLOYMENT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/deployment_id';
const ROLES_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/roles';
const CONTEXT_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/context';
const RESOURCE_LINK_CLAIM = 'https://purl.imsglobal.org/spec/lti/claim/resource_link';

function b64url(buffer: Buffer): string {
  return buffer.toString('base64url');
}

function makeKeypair(): { privateKey: KeyObject; publicKey: KeyObject } {
  return generateKeyPairSync('rsa', { modulusLength: 2048 });
}

function jwksFor(publicKey: KeyObject, kid: string): JwkSet {
  const jwk = publicKey.export({ format: 'jwk' }) as {
    kty?: string;
    n?: string;
    e?: string;
  };
  return {
    keys: [{ ...jwk, kid, alg: 'RS256', use: 'sig' }],
  };
}

function signToken(
  header: Record<string, unknown>,
  payload: Record<string, unknown>,
  privateKey: KeyObject,
): string {
  const h = b64url(Buffer.from(JSON.stringify(header)));
  const p = b64url(Buffer.from(JSON.stringify(payload)));
  const input = `${h}.${p}`;
  const signature = createSign('RSA-SHA256').update(input).end().sign(privateKey);
  return `${h}.${p}.${b64url(signature)}`;
}

function makeToken(
  privateKey: KeyObject,
  kid: string,
  overrides: Record<string, unknown> = {},
): string {
  const now = Math.floor(Date.now() / 1000);
  return signToken(
    { alg: 'RS256', kid, typ: 'JWT' },
    {
      iss: 'https://canvas.instructure.com',
      aud: 'client-123',
      sub: 'user-sub-1',
      exp: now + 3600,
      iat: now,
      nonce: 'nonce-1',
      [DEPLOYMENT_CLAIM]: 'deployment-1',
      email: 'student@hau.edu',
      name: 'Student One',
      [ROLES_CLAIM]: [
        'http://purl.imsglobal.org/vocab/lis/v2/membership#Learner',
      ],
      [CONTEXT_CLAIM]: { id: 'course-9', label: 'CS101', title: 'Intro to CS' },
      [RESOURCE_LINK_CLAIM]: { id: 'resource-link-1', title: 'Midterm' },
      ...overrides,
    },
    privateKey,
  );
}

const baseOptions = {
  issuer: 'https://canvas.instructure.com',
  clientId: 'client-123',
  deploymentId: 'deployment-1',
  nonce: 'nonce-1',
};

describe('LtiJwtService', () => {
  let service: LtiJwtService;

  beforeEach(() => {
    service = new LtiJwtService();
  });

  it('verifies a valid RS256 id token and normalizes LTI claims', () => {
    const { privateKey, publicKey } = makeKeypair();
    const token = makeToken(privateKey, 'k1');

    const claims = service.verifyIdToken(token, {
      ...baseOptions,
      jwks: jwksFor(publicKey, 'k1'),
    });

    expect(claims.sub).toBe('user-sub-1');
    expect(claims.email).toBe('student@hau.edu');
    expect(claims.roles).toContain(
      'http://purl.imsglobal.org/vocab/lis/v2/membership#Learner',
    );
    expect(claims.context?.id).toBe('course-9');
    expect(claims.resourceLink?.id).toBe('resource-link-1');
  });

  it('rejects a token signed with a different key', () => {
    const { privateKey } = makeKeypair();
    const { publicKey: otherKey } = makeKeypair();
    const token = makeToken(privateKey, 'k1');

    expect(() =>
      service.verifyIdToken(token, {
        ...baseOptions,
        jwks: jwksFor(otherKey, 'k1'),
      }),
    ).toThrow(UnauthorizedException);
  });

  it('rejects a token with the wrong issuer', () => {
    const { privateKey, publicKey } = makeKeypair();
    const token = makeToken(privateKey, 'k1', { iss: 'https://evil.example' });

    expect(() =>
      service.verifyIdToken(token, {
        ...baseOptions,
        jwks: jwksFor(publicKey, 'k1'),
      }),
    ).toThrow(UnauthorizedException);
  });

  it('rejects a token with the wrong audience', () => {
    const { privateKey, publicKey } = makeKeypair();
    const token = makeToken(privateKey, 'k1', { aud: 'other-client' });

    expect(() =>
      service.verifyIdToken(token, {
        ...baseOptions,
        jwks: jwksFor(publicKey, 'k1'),
      }),
    ).toThrow(UnauthorizedException);
  });

  it('rejects an expired token', () => {
    const { privateKey, publicKey } = makeKeypair();
    const token = makeToken(privateKey, 'k1', {
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    expect(() =>
      service.verifyIdToken(token, {
        ...baseOptions,
        jwks: jwksFor(publicKey, 'k1'),
      }),
    ).toThrow(UnauthorizedException);
  });

  it('rejects a nonce mismatch', () => {
    const { privateKey, publicKey } = makeKeypair();
    const token = makeToken(privateKey, 'k1');

    expect(() =>
      service.verifyIdToken(token, {
        ...baseOptions,
        nonce: 'different-nonce',
        jwks: jwksFor(publicKey, 'k1'),
      }),
    ).toThrow(UnauthorizedException);
  });

  it('rejects an unsupported algorithm', () => {
    const { privateKey, publicKey } = makeKeypair();
    const now = Math.floor(Date.now() / 1000);
    const token = signToken(
      { alg: 'HS256', typ: 'JWT' },
      { iss: 'x', sub: 'y', exp: now + 60, nonce: 'n' },
      privateKey,
    );

    expect(() =>
      service.verifyIdToken(token, {
        ...baseOptions,
        jwks: jwksFor(publicKey, 'k1'),
      }),
    ).toThrow(UnauthorizedException);
  });

  it('exports the public key as a JWK thumbprint', () => {
    const { publicKey } = makeKeypair();
    const pem = publicKey.export({ format: 'pem', type: 'spki' }).toString();
    const jwk = service.exportPublicJwk(pem);

    expect(jwk?.kty).toBe('RSA');
    expect(jwk?.alg).toBe('RS256');
    expect(jwk?.kid).toBeTruthy();
    expect(jwk?.n).toBeTruthy();
    expect(jwk?.e).toBeTruthy();
  });

  it('returns null for an invalid public key PEM', () => {
    expect(service.exportPublicJwk('not-a-key')).toBeNull();
  });
});
