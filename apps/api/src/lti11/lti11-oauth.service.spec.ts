import { UnauthorizedException } from '@nestjs/common';
import { createHmac } from 'node:crypto';
import { Lti11OauthService } from './lti11-oauth.service';

const BASE_URL = 'http://localhost:3002/api/lti11/launch';
const CONSUMER_KEY = 'tool-key';
const SHARED_SECRET = 'tool-secret';

function pctEncode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function sign(params: Record<string, string>, secret: string): string {
  const encoded = Object.keys(params)
    .filter((key) => key !== 'oauth_signature')
    .sort()
    .map((key) => `${pctEncode(key)}=${pctEncode(params[key])}`)
    .join('&');
  const baseString = ['POST', pctEncode(BASE_URL), pctEncode(encoded)].join('&');
  return createHmac('sha1', `${pctEncode(secret)}&`)
    .update(baseString)
    .digest('base64');
}

function buildParams(overrides: Record<string, string> = {}): Record<string, string> {
  const params: Record<string, string> = {
    oauth_consumer_key: CONSUMER_KEY,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(Math.floor(Date.now() / 1000)),
    oauth_nonce: 'nonce-123',
    oauth_version: '1.0',
    user_id: '1234',
    roles: 'Learner',
    context_id: 'course-1',
    resource_link_id: 'rl-1',
    ...overrides,
  };
  params.oauth_signature = sign(params, SHARED_SECRET);
  return params;
}

const options = {
  consumerKey: CONSUMER_KEY,
  sharedSecret: SHARED_SECRET,
  baseUrl: BASE_URL,
};

describe('Lti11OauthService', () => {
  let service: Lti11OauthService;

  beforeEach(() => {
    service = new Lti11OauthService();
  });

  it('accepts a valid HMAC-SHA1 signature', () => {
    expect(() => service.verify(buildParams(), options)).not.toThrow();
  });

  it('rejects a signature produced with the wrong shared secret', () => {
    const params = buildParams();
    params.oauth_signature = sign(params, 'wrong-secret');

    expect(() => service.verify(params, options)).toThrow(UnauthorizedException);
  });

  it('rejects a mismatched consumer key', () => {
    const params = buildParams({ oauth_consumer_key: 'other-key' });
    params.oauth_signature = sign(params, SHARED_SECRET);

    expect(() => service.verify(params, options)).toThrow(UnauthorizedException);
  });

  it('rejects an expired timestamp', () => {
    const params = buildParams({
      oauth_timestamp: String(Math.floor(Date.now() / 1000) - 3600),
    });
    params.oauth_signature = sign(params, SHARED_SECRET);

    expect(() => service.verify(params, options)).toThrow(UnauthorizedException);
  });

  it('rejects an unsupported signature method', () => {
    const params = buildParams({ oauth_signature_method: 'PLAINTEXT' });
    params.oauth_signature = sign(params, SHARED_SECRET);

    expect(() => service.verify(params, options)).toThrow(UnauthorizedException);
  });

  it('rejects a signature that does not cover the current parameters', () => {
    const params = buildParams();
    params.context_id = 'tampered-course';

    expect(() => service.verify(params, options)).toThrow(UnauthorizedException);
  });
});
