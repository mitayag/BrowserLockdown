import { SetMetadata } from '@nestjs/common';

export const IS_SKIP_CSRF_KEY = 'skipCsrf';

/**
 * Marks a route as exempt from the double-submit CSRF check. Use only for
 * endpoints authenticated by a bearer secret that a cross-site attacker does
 * not possess (e.g. the one-time exam launch token sent by Safe Exam Browser).
 */
export const SkipCsrf = (): MethodDecorator & ClassDecorator =>
  SetMetadata(IS_SKIP_CSRF_KEY, true);
