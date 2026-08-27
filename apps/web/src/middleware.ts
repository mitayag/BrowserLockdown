import { NextResponse, type NextRequest } from 'next/server';
import { AUTH_COOKIE_NAME } from '@/lib/constants';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/admin',
  '/profile',
  '/courses',
  '/exams',
  '/policies',
  '/student',
  '/canvas',
  '/monitoring',
  '/reports',
];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Lightweight, UX-focused route gating. It only checks for the presence of the
 * session cookie; authoritative authorization is enforced by the API guards.
 */
export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const hasSession = Boolean(request.cookies.get(AUTH_COOKIE_NAME)?.value);

  if (isProtected(pathname) && !hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = '/login';
    url.search = '';
    return NextResponse.redirect(url);
  }

  if (pathname === '/login' && hasSession) {
    const url = request.nextUrl.clone();
    url.pathname = '/dashboard';
    url.search = '';
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/admin/:path*',
    '/profile/:path*',
    '/courses/:path*',
    '/exams/:path*',
    '/policies/:path*',
    '/student/:path*',
    '/canvas/:path*',
    '/monitoring/:path*',
    '/reports/:path*',
    '/login',
  ],
};
