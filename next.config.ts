import type { NextConfig } from "next";

import { postRedirects, postRewrites } from "./src/lib/routing/rewrites";

const isProduction = process.env.NODE_ENV === "production";

/**
 * Baseline CSP (ADR-0009). `'unsafe-inline'` for scripts is required by Next's inline
 * bootstrap without nonces; nonces would force dynamic rendering of every page.
 * Applied in production only — `next dev` needs `'unsafe-eval'` for React refresh.
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
  ...(isProduction ? [{ key: "Content-Security-Policy", value: contentSecurityPolicy }] : []),
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  reactStrictMode: true,

  async redirects() {
    return postRedirects;
  },

  async rewrites() {
    // `beforeFiles`: resolve public URLs before the filesystem/dynamic routes are checked.
    return { beforeFiles: postRewrites, afterFiles: [], fallback: [] };
  },

  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
