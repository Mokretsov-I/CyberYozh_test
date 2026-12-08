# Postline — Next.js 16 × JSONPlaceholder

A small production-grade site on **Next.js 16.5 (App Router) + TypeScript** that reads posts and comments
from [JSONPlaceholder](https://jsonplaceholder.typicode.com/) and serves them under the non-standard URLs
`/post-{id}` and `/post-{id}-comments`.

| Page     | URL                   | What it does                                                                 |
| -------- | --------------------- | ---------------------------------------------------------------------------- |
| Home     | `/`                   | 12 posts with short snippets; **Show More** loads the next 12                |
| Post     | `/post-{id}`          | Full post text and a button to its comments                                  |
| Comments | `/post-{id}-comments` | Comment list and a form; a submitted comment appears on the page immediately |

## The routing nuance

In the App Router a dynamic segment must be a **whole** path segment, so a folder named `post-[id]` does
not work. And `/post-1` and `/post-1-comments` share one segment and differ only by a suffix.

The solution ([ADR-0003](docs/adr/0003-custom-url-scheme-via-rewrites.md)):

1. File-system routes stay idiomatic: `app/posts/[id]/page.tsx` and `app/posts/[id]/comments/page.tsx`.
2. `next.config.ts` maps the public URLs with anchored **`beforeFiles` rewrites**:
   `/post-:id([1-9]\d{0,8})-comments → /posts/:id/comments` and `/post-:id([1-9]\d{0,8}) → /posts/:id`.
3. The internal URLs **308-redirect** to the public ones, so every resource has one canonical URL.
   Redirects run only against the incoming URL, so they cannot loop with the rewrites.
4. Malformed ids (`/post-abc`, `/post-01`) never reach a page and return **404**. Unknown ids
   (`/post-999`) return **404** via `notFound()`.
5. Links are built only through `routes.post(id)` and `routes.postComments(id)`. The rules are unit-tested
   with **Next's own bundled `path-to-regexp`**, and end-to-end against a production build: status codes,
   redirects, canonical tags, and soft client-side navigation.

## Beyond the minimum

- **Virtualized feed:** only the cards near the viewport are in the DOM ([ADR-0010](docs/adr/0010-virtualized-post-feed.md)), using `@tanstack/react-virtual` on rows of the responsive grid. The server still renders the full list (SEO, no-JS) and hydration switches to windowing without a mismatch. Tab and Shift+Tab reach every post in order, a focused card is never unmounted, and Back or reload returns to the post you came from (the anchor is stored in the history entry). Screen readers get the full size through `aria-setsize`/`aria-posinset`.

- **Show More works without JavaScript and survives Back/refresh.** State lives in the URL (`/?page=N`)
  and the control is a real link with soft navigation and a pending spinner (`useLinkStatus`). It is a
  link styled as a button on purpose: it changes the URL. `N` is capped before any I/O, so it cannot
  amplify upstream calls ([ADR-0005](docs/adr/0005-url-driven-pagination.md)).
- **Comment form:** Server Action, `useActionState` and `useOptimistic`. The comment shows instantly with
  "Sending…". Validation uses one zod schema on the client and the server. Values are kept on error, and
  fields are locked while sending. Keys are client-generated because JSONPlaceholder returns `id: 501`
  for every created comment ([ADR-0006](docs/adr/0006-comment-submission-flow.md)).
- **Data layer:** server-only and zod-validated, with timeouts, a GET retry and typed errors. The feed is
  cached per page. Posts 1–12 are prerendered with ISR and the rest render on demand
  ([ADR-0004](docs/adr/0004-data-layer-and-caching.md)).
- **SEO:** per-page metadata, canonical public URLs, `sitemap.xml` and `robots.txt`.
- **Accessibility:** skip link, landmarks, labelled fields with linked errors, `aria-live` status,
  visible focus, `prefers-reduced-motion`, light/dark theme.
- **Security:** CSP and security headers, server-side validation, a non-root container, a health check.
- **Quality:** 164 unit/component tests (≈ 90% coverage, 80% thresholds enforced), 49 Playwright e2e
  tests, strict TypeScript, ESLint and Prettier, and a CI workflow (verify → e2e → Docker build + smoke test).

## Quick start

Requirements: Node.js ≥ 20.9 (developed on 24), npm, and network access to `jsonplaceholder.typicode.com`.

```bash
npm ci
npm run dev            # http://localhost:3000
```

Production build:

```bash
npm run build
npm run start
```

### Docker

```bash
docker build -t postline .
docker run --rm -p 3000:3000 postline
# or
docker compose up --build
```

The image is a multi-stage build on `node:24-alpine`. It contains only the standalone output, runs as the
non-root user `nextjs` and has a `HEALTHCHECK` on `/api/health`
([ADR-0009](docs/adr/0009-containerization.md)). The build needs network access to the upstream API,
because it prerenders posts 1–12.

> Verified locally with Docker 29.10. The image builds, and the container becomes `healthy` within about
> 6 s and runs as uid 1001. All 49 Playwright e2e runs pass against it
> (`E2E_BASE_URL=http://localhost:3000 npm run test:e2e`). The application layer is about 40 MB; the rest
> of the image is the `node:24-alpine` base. The CI `docker` job repeats the build and runs a smoke test.

### Configuration

| Variable                  | Default                                | Purpose                                       |
| ------------------------- | -------------------------------------- | --------------------------------------------- |
| `JSONPLACEHOLDER_API_URL` | `https://jsonplaceholder.typicode.com` | Upstream API base URL                         |
| `SITE_URL`                | `http://localhost:3000`                | Public origin for canonical URLs, sitemap, OG |

Both are validated at startup ([`src/lib/env.ts`](src/lib/env.ts)). In Docker, pass them as **build args**
(`docker build --build-arg SITE_URL=https://example.com .`): prerendered pages bake them in, and the
runner stage reuses the same values at runtime. `SITE_URL` must be the same at build time and at runtime.
Overriding it only with `docker run -e` would mix baked-in and runtime values. If the app runs behind a reverse proxy that changes the `Host` header,
add the public origin to `experimental.serverActions.allowedOrigins`, which Server Actions use for CSRF
protection.

## Scripts

| Script                    | Description                                                                    |
| ------------------------- | ------------------------------------------------------------------------------ |
| `npm run dev`             | Development server                                                             |
| `npm run build` / `start` | Production build / server                                                      |
| `npm run typecheck`       | `next typegen` + `tsc --noEmit` (strict)                                       |
| `npm run lint`            | ESLint, zero warnings allowed                                                  |
| `npm run format[:check]`  | Prettier                                                                       |
| `npm run test[:coverage]` | Vitest unit/component tests (with coverage thresholds)                         |
| `npm run test:e2e`        | Playwright against a production build (`npx playwright install chromium` once) |
| `npm run verify`          | typecheck + lint + format check + tests with coverage                          |

Set `E2E_BASE_URL=http://localhost:3000` to run the e2e suite against a running instance, such as the
Docker container.

## Project structure

```
src/app/          routes (thin): home, posts/[id], posts/[id]/comments, api/health, sitemap, robots
src/features/     posts (cards, Show More, loaders), comments (section, action, schema)
src/components/ui design-system primitives
src/lib/          api (client, schemas, errors), routing (rewrites, routes, id pattern), env, pagination, text
e2e/              Playwright specs (desktop + a 1-column mobile project for the feed)
docs/             architecture.md, plan.md, adr/
```

The full description with diagrams is in [docs/architecture.md](docs/architecture.md). Decisions are in
[docs/adr](docs/adr/README.md).

## Known limitations

- JSONPlaceholder does not persist writes, so submitted comments disappear after a reload. The UI says so.
- The comment form needs JavaScript. Show More does not.
- The CSP allows `'unsafe-inline'` scripts: nonces would make every page dynamic and disable ISR. The
  trade-off is described in ADR-0009.
- E2E tests run against the real upstream API, so they need network access.
- Because the feed is virtualized, browser find-in-page (Ctrl+F) and screen-reader browse mode see only the rendered cards (ADR-0010).

## How this was built

The repository includes the AI tooling used during development:

- `.claude/skills/`: project conventions for App Router, the JSONPlaceholder contract, testing, ADRs and Docker/CI.
- `.claude/agents/solution-critic.md`: an independent quality-gate reviewer. It reviewed the design
  (plan and ADRs) before implementation started; its two blocking findings, unbounded pagination fan-out
  and React 19 form-reset semantics, were fixed before any code was written. It then reviewed the finished
  implementation.
