---
name: docker-delivery
description: Conventions for the Dockerfile, container runtime and CI pipeline of this Next.js app. Use when changing the Dockerfile, .dockerignore, next.config output settings, health checks or the CI workflow.
---

# Container & delivery

## Dockerfile rules

- Multi-stage: `deps` (npm ci) → `builder` (next build) → `runner` (standalone output only).
- Base image: `node:24-alpine` (LTS, matches the dev toolchain), pinned by major version; `libc6-compat` installed for SWC.
- `output: "standalone"` in `next.config.ts`; runner copies `.next/standalone`, `.next/static`, `public`.
- Run as non-root user `nextjs` (uid 1001). `NODE_ENV=production`, `NEXT_TELEMETRY_DISABLED=1`.
- `HEALTHCHECK` hits `GET /api/health` using Node's built-in `fetch` (no curl/wget in the image).
- Use BuildKit cache mounts for the npm cache and `.next/cache`.
- Build-time args: `JSONPLACEHOLDER_API_URL`, `SITE_URL`. The build **needs network access** to the
  upstream API because the post and comments pages for ids 1–12 are prerendered (the home page is dynamic).
- Behind a reverse proxy that changes the `Host`, Server Actions need `experimental.serverActions.allowedOrigins`.
- `.dockerignore` must exclude `node_modules`, `.next`, tests output, `.git`, `.claude`, docs.

## Commands

```bash
docker build -t cyberyozh-posts .
docker run --rm -p 3000:3000 cyberyozh-posts
docker compose up --build
```

## CI (`.github/workflows/ci.yml`)

Jobs: `verify` (typecheck, lint, format check, unit tests + coverage) → `e2e` (Playwright) → `docker` (build image).
Never skip a failing job; fix the root cause.
