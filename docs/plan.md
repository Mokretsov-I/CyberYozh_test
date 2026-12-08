# Implementation plan

Source of requirements: [`task.md`](../task.md). Decisions: [`docs/adr`](adr/README.md).

## 1. Requirements traceability

| ID  | Requirement (task.md)                                                 | Implementation                                                                                                                                             | Verification                                                       |
| --- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| R1  | Latest Next.js, App Router, TypeScript                                | Next 16.5.1, `src/app`, TS strict (ADR-0002)                                                                                                               | `package.json`, `npm run typecheck`                                |
| R2  | Use `posts`, `posts/{id}`, `posts/{id}/comments` of JSONPlaceholder   | `src/lib/api/*` (ADR-0004)                                                                                                                                 | `client.test.ts`, `posts.test.ts`, `comments.test.ts`              |
| R3  | `/` — 12 posts with short snippets                                    | `src/app/page.tsx`, `PostCard`, `toSnippet`                                                                                                                | `text.test.ts`, `home.spec.ts`                                     |
| R4  | Show More loads the next 12                                           | `ShowMoreLink`, `?page=N` (ADR-0005)                                                                                                                       | `pagination.test.ts`, `show-more-link.test.tsx`, `home.spec.ts`    |
| R5  | `/post-{id}` — full post text + button to comments                    | rewrite → `src/app/posts/[id]/page.tsx` (ADR-0003)                                                                                                         | `routing.spec.ts`, `post.spec.ts`                                  |
| R6  | `/post-{id}-comments` — list + form, new comment appears after submit | rewrite → `src/app/posts/[id]/comments/page.tsx`, `CommentsSection`, Server Action (ADR-0006)                                                              | `actions.test.ts`, `comments-section.test.tsx`, `comments.spec.ts` |
| R7  | POST `/posts/{id}/comments`                                           | `createComment` in data layer                                                                                                                              | `comments.test.ts`                                                 |
| R8  | Non-standard routing is a key criterion                               | Rewrites + 308 canonical redirects + regex validation                                                                                                      | `rewrites.test.ts`, `routes.test.ts`, `routing.spec.ts`            |
| R9  | Dockerfile to build and run                                           | Multi-stage standalone image (ADR-0009)                                                                                                                    | CI `docker` job, README instructions                               |
| R10 | Creativity / knowledge beyond the minimum                             | ISR, optimistic UI, progressive enhancement of Show More, a11y, SEO (metadata, sitemap, robots, canonical), security headers + CSP, health check, CI, ADRs | review                                                             |

## 2. Phases

### Phase 0 — Foundation

- `package.json` with pinned versions and scripts (`dev`, `build`, `start`, `lint`, `typecheck`, `format`, `test`, `test:coverage`, `test:e2e`, `verify`).
- `tsconfig.json` (strict, `noUncheckedIndexedAccess`, `@/*` alias), ESLint flat config, Prettier, `.editorconfig`, `.gitignore`.
- Tailwind 4 + PostCSS, `globals.css` with tokens.
- `src/lib/env.ts` — zod-validated env (`JSONPLACEHOLDER_API_URL`, `SITE_URL`).

### Phase 1 — Domain & data layer

- `src/lib/api/schemas.ts` (Post, Comment, CreatedComment with `postId` coercion), `errors.ts`, `client.ts`, `posts.ts`, `comments.ts`.
- `src/lib/text.ts` (`toSnippet`), `src/lib/pagination.ts` (`parsePageParam` with `MAX_PAGES = 50` cap, `POSTS_PER_PAGE = 12`).
- `getFeed(pages)` — page 1 first (total from `x-total-count`), then pages `2..min(N, last)` in parallel (ADR-0005).
- `src/features/comments/schema.ts` — `commentInputSchema`.

### Phase 2 — Routing

- `src/lib/routing/routes.ts` (builders), `src/lib/routing/rewrites.ts` (rules), `next.config.ts` wiring
  (`rewrites().beforeFiles`, `redirects()`, `headers()`, `output: "standalone"`).

### Phase 3 — UI

- Primitives (only what pages use): `Button` + `buttonVariants` (for links), `Card`, `Input`, `Textarea`, `Skeleton`.
- Layout: root `layout.tsx` (header, skip link, footer), `not-found.tsx`, `error.tsx`, `global-error.tsx`.
- Home: `PostCard`, `PostList`, `ShowMoreLink` (client, `useLinkStatus`).
- Post page + `loading.tsx`; comments page + `loading.tsx`; `CommentList`, `CommentItem`, `CommentsSection` (client), `actions.ts`.
- SEO: `generateMetadata`, `sitemap.ts`, `robots.ts`, `metadataBase`.
- `src/app/api/health/route.ts`.

### Phase 4 — Tests

- Unit/component tests listed in §1; coverage thresholds 80%.
- Playwright: `routing.spec.ts`, `home.spec.ts`, `post.spec.ts`, `comments.spec.ts`.

### Phase 5 — Delivery & docs

- `Dockerfile`, `.dockerignore`, `docker-compose.yml`, `.github/workflows/ci.yml`.
- `README.md`, `docs/architecture.md`.
- Final critic review of the implementation (code quality gate).

## 3. Definition of Done

- All requirements R1–R10 traced to code and tests.
- `npm run verify` and `npm run test:e2e` pass locally; `npm run build` succeeds.
- No `any`, no `@ts-ignore`, no ESLint warnings.
- README explains run/build/test/docker; architecture doc reflects the code; ADRs are consistent with the code.

## 4. Risks & mitigations

| Risk                                                | Impact                              | Mitigation                                                                                |
| --------------------------------------------------- | ----------------------------------- | ----------------------------------------------------------------------------------------- |
| Upstream API slow/unavailable                       | Build or page failures              | Timeouts, one GET retry, ISR cache, `error.tsx` with retry                                |
| Rewrite pattern semantics differ from expectations  | Broken key requirement              | Tests use Next's own `path-to-regexp`; e2e against prod build                             |
| Upstream returns duplicate ids for created comments | React key collisions, lost comments | Client-generated keys                                                                     |
| Container differs from local runtime                | Works locally, fails in Docker      | Standalone output; e2e suite runs against the container (`E2E_BASE_URL`); CI `docker` job |
| TypeScript 7 incompatibility with lint stack        | Broken lint                         | Pin TS 6.0.x (ADR-0002)                                                                   |
