/**
 * BrowserLockdown web configuration.
 *
 * The Next.js server proxies `/api/*` to the NestJS API so the browser talks to
 * a single origin (clean auth cookies, no CORS). The existing local
 * `/api/health` route is a filesystem route and therefore still wins over this
 * afterFiles rewrite.
 */
const apiUrl = process.env.API_URL || 'http://localhost:4000';

/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: `${apiUrl}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
