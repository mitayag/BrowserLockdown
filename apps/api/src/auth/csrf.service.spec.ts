import type { Request } from 'express';
import { CsrfService } from './csrf.service';

describe('CsrfService', () => {
  const service = new CsrfService({ config: { cookieSecure: false } } as never);

  function reqWith(header?: string, cookie?: string): Request {
    const headers: Record<string, string> = {};
    if (header !== undefined) {
      headers['x-csrf-token'] = header;
    }
    const cookies: Record<string, string> = {};
    if (cookie !== undefined) {
      cookies['xsrf-token'] = cookie;
    }
    return { headers, cookies } as unknown as Request;
  }

  it('accepts a matching header and cookie', () => {
    expect(service.verify(reqWith('token-1', 'token-1'))).toBe(true);
  });

  it('rejects a mismatched header and cookie', () => {
    expect(service.verify(reqWith('token-a', 'token-b'))).toBe(false);
  });

  it('rejects a missing header', () => {
    expect(service.verify(reqWith(undefined, 'token-b'))).toBe(false);
  });

  it('rejects a missing cookie', () => {
    expect(service.verify(reqWith('token-a', undefined))).toBe(false);
  });

  it('generates unpredictable tokens', () => {
    const a = service.generate();
    const b = service.generate();
    expect(a).not.toBe(b);
    expect(a.length).toBeGreaterThanOrEqual(32);
  });
});
