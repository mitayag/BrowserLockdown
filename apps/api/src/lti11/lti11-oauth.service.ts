import { Injectable, UnauthorizedException } from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * LTI 1.1 (OAuth 1.0a) launch signature verification, implemented on Node's
 * built-in crypto with no third-party dependency. LTI 1.1 signs the launch as
 * a form POST with `HMAC-SHA1` using the tool's shared secret.
 */

const TIMESTAMP_SKEW_MS = 5 * 60 * 1000;

export interface VerifyLti11Options {
  consumerKey: string;
  sharedSecret: string;
  /** The exact launch URL Canvas signs against (scheme + host + path). */
  baseUrl: string;
  nowMs?: number;
  maxSkewMs?: number;
}

/** RFC 3986 percent-encoding (unreserved characters are left untouched). */
function percentEncode(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

@Injectable()
export class Lti11OauthService {
  /** Throws UnauthorizedException when the OAuth 1.0a signature is invalid. */
  verify(params: Record<string, string>, options: VerifyLti11Options): void {
    const method = params.oauth_signature_method;
    const signature = params.oauth_signature;
    const timestamp = params.oauth_timestamp;
    const nonce = params.oauth_nonce;
    const version = params.oauth_version;
    const consumerKey = params.oauth_consumer_key;

    if (!consumerKey || consumerKey !== options.consumerKey) {
      throw new UnauthorizedException('LTI 1.1 consumer key is invalid');
    }
    if (method !== 'HMAC-SHA1') {
      throw new UnauthorizedException('Unsupported LTI 1.1 signature method');
    }
    if (version !== undefined && version !== '1.0') {
      throw new UnauthorizedException('Unsupported LTI 1.1 OAuth version');
    }
    if (!signature || !nonce || !timestamp) {
      throw new UnauthorizedException('Incomplete LTI 1.1 signature');
    }

    const now = options.nowMs ?? Date.now();
    const skew = options.maxSkewMs ?? TIMESTAMP_SKEW_MS;
    const parsedTimestamp = Number.parseInt(timestamp, 10);
    if (Number.isNaN(parsedTimestamp)) {
      throw new UnauthorizedException('LTI 1.1 timestamp is invalid');
    }
    const timestampMs = parsedTimestamp * 1000;
    if (Math.abs(now - timestampMs) > skew) {
      throw new UnauthorizedException('LTI 1.1 launch has expired');
    }

    const expected = this.computeSignature(params, options.sharedSecret, options.baseUrl);
    if (!safeEqual(expected, signature)) {
      throw new UnauthorizedException('LTI 1.1 signature is invalid');
    }
  }

  private computeSignature(
    params: Record<string, string>,
    sharedSecret: string,
    baseUrl: string,
  ): string {
    // All parameters except oauth_signature, sorted and encoded.
    const encoded = Object.keys(params)
      .filter((key) => key !== 'oauth_signature')
      .sort()
      .map((key) => `${percentEncode(key)}=${percentEncode(params[key])}`)
      .join('&');

    const baseString = [
      'POST',
      percentEncode(baseUrl),
      percentEncode(encoded),
    ].join('&');

    const key = `${percentEncode(sharedSecret)}&`;
    return createHmac('sha1', key).update(baseString).digest('base64');
  }
}
