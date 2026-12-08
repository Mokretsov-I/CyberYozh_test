# ADR-0009: Containerization with standalone output

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The task requires a Dockerfile to build and run the project. Production images should be small,
reproducible and run without root.

## Decision

- `next.config.ts`: `output: "standalone"` — Next traces only the files needed at runtime.
- Multi-stage `Dockerfile`:
  1. `deps` — `npm ci` with a BuildKit cache mount;
  2. `builder` — `next build` (cache mount for `.next/cache`), build args `JSONPLACEHOLDER_API_URL`, `SITE_URL`;
  3. `runner` — `node:24-alpine`, copies `.next/standalone`, `.next/static`, `public`; runs as non-root `nextjs`;
     `NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`, `HOSTNAME=0.0.0.0`, `PORT=3000`.
- `HEALTHCHECK` calls `GET /api/health` with Node's built-in `fetch` (no extra binaries).
- `.dockerignore` keeps the context minimal; `docker-compose.yml` for one-command local start.
- Security headers (`X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`)
  and `poweredByHeader: false` are configured in `next.config.ts`.
- A baseline **Content-Security-Policy** is sent in production: `default-src 'self'`, `object-src 'none'`,
  `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'`, `img-src 'self' data:`,
  `script-src 'self' 'unsafe-inline'`, `style-src 'self' 'unsafe-inline'`. `'unsafe-inline'` for scripts is
  needed for Next's inline bootstrap without nonces; a nonce-based CSP would force every page to render
  dynamically (no ISR), which is a worse trade-off here. The policy still blocks third-party scripts,
  plugins, framing and form exfiltration.

## Alternatives considered

| Option                                      | Pros                   | Cons                                            | Why not chosen                |
| ------------------------------------------- | ---------------------- | ----------------------------------------------- | ----------------------------- |
| Single-stage image with full `node_modules` | Simple                 | ~1 GB, includes dev deps and sources            | Not production-grade          |
| Distroless Node image                       | Smaller attack surface | No shell for debugging; healthcheck harder      | Alpine is a pragmatic balance |
| Static export (`output: "export"`)          | Serve from CDN         | No Server Actions, no ISR, rewrites unsupported | Breaks required features      |

## Consequences

- The image contains only runtime artefacts: an application layer of about 40 MB on top of the `node:24-alpine` base.
- `docker build` needs network access to the upstream API (prerendering).
- Verification: the container reaches the `healthy` state and runs as uid 1001. The full Playwright suite
  passes against the running container (`E2E_BASE_URL`). The CI `docker` job builds the image and smoke-tests the key routes.
