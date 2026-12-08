# ADR-0003: Serve `/post-{id}` URLs via declarative rewrites + canonical redirects

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The task requires the public URLs `/post-{id}` and `/post-{id}-comments`, and explicitly calls the
non-standard routing "an important evaluation criterion".

In the App Router a dynamic segment must occupy **the whole path segment**: a folder named
`post-[id]` is _not_ a dynamic route — it would only match the literal string `post-[id]`.
Additionally, both URLs live in the same path segment and differ only by a suffix, so even a
`[slug]` segment would have to disambiguate them manually.

## Decision

1. **File-system routes use idiomatic segments**:
   - `src/app/posts/[id]/page.tsx` — post page
   - `src/app/posts/[id]/comments/page.tsx` — comments page
2. **Public URLs are mapped by `beforeFiles` rewrites** defined in `src/lib/routing/rewrites.ts`
   and consumed by `next.config.ts`:

   | Public URL (source)                 | Internal route (destination) |
   | ----------------------------------- | ---------------------------- |
   | `/post-:id([1-9]\\d{0,8})-comments` | `/posts/:id/comments`        |
   | `/post-:id([1-9]\\d{0,8})`          | `/posts/:id`                 |
   - The regex accepts only canonical positive integers (no leading zeros, ≤ 9 digits), so
     `/post-abc`, `/post-01`, `/post--1` fall through to the 404 page without hitting the upstream.
   - The `-comments` rule is listed first; the anchored regex makes the order irrelevant for
     correctness, but it keeps intent obvious.

3. **Internal URLs permanently redirect (308) to public ones** (`/posts/1` → `/post-1`,
   `/posts/1/comments` → `/post-1-comments`) so there is exactly one canonical URL per resource
   (SEO, analytics, cache keys). Redirect sources use the same id regex
   (`/posts/:id([1-9]\\d{0,8})`, `/posts/:id([1-9]\\d{0,8})/comments`), so `/posts/abc` is a direct 404.
   Next 16 resolves a request in one pass — headers → redirects → proxy → `beforeFiles` rewrites →
   filesystem → `afterFiles` → `fallback` (`server/lib/router-utils/resolve-routes.js`) — so a rewrite
   destination is never re-checked against redirects (no loop). The UI never links to `/posts/...`.
   **Case sensitivity:** Next matches custom routes case-insensitively, so `/POST-1` is also served (200).
   The page's `alternates.canonical` points to `/post-1`. A case-normalising redirect must **not** be
   added: with case-insensitive matching it would loop.
   **Server Actions** posted from `/post-{id}-comments` are dispatched after the rewrite (e2e-verified).
4. **URLs in the UI are built by `routes.post(id)` / `routes.postComments(id)`** in
   `src/lib/routing/routes.ts` — the single source of truth for the public scheme;
   `generateMetadata` sets `alternates.canonical`, and `sitemap.ts` emits public URLs.
5. Pages still parse `params.id` with zod and call `notFound()` on invalid input (defence in depth).

## Alternatives considered

| Option                                                                   | Pros                                                                                                                                                                                               | Cons                                                                                                                                                     | Why not chosen               |
| ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| **A. Rewrites + redirects (chosen)**                                     | Declarative, resolved by the router before rendering, zero runtime code, works for client navigation/prefetch, keeps per-route `loading`/`error`/metadata, static generation (ISR) works unchanged | Internal URLs exist (mitigated by 308 redirects); regex lives in config                                                                                  | —                            |
| B. Single `app/[slug]/page.tsx` that parses `post-1` / `post-1-comments` | No config, everything in TS                                                                                                                                                                        | One file renders two different pages; shared `loading.tsx`/`error.tsx`; captures every top-level slug (`/about` would hit the parser); weaker separation | Couples unrelated pages      |
| C. `proxy.ts` (formerly middleware) with `NextResponse.rewrite`          | Full programmatic control                                                                                                                                                                          | Executes code on every request, harder to cache, more moving parts                                                                                       | Declarative config is enough |
| D. Folder named `post-[id]`                                              | —                                                                                                                                                                                                  | Not supported by the App Router (not a dynamic segment)                                                                                                  | Does not work                |
| E. Catch-all `[...slug]`                                                 | Flexible                                                                                                                                                                                           | Same drawbacks as B, plus loses static typing of params                                                                                                  | Over-broad                   |

## Consequences

- Positive: clean, typed file-system routes; the URL scheme can change in one module.
- Negative: two places express the mapping (rewrite rules + `routes.ts` builders) — guarded by
  unit tests that run every builder output through the actual rewrite matchers.
- Verification:
  - `rewrites.test.ts` compiles the rules with Next's bundled `path-to-regexp`
    (`next/dist/compiled/path-to-regexp`) and checks accepted/rejected paths.
  - `routes.test.ts` asserts builders produce URLs matched by the rules.
  - Playwright `routing.spec.ts` checks: public URLs render; internal URLs 308-redirect; malformed URLs
    (`/post-abc`, `/post-01`) and upstream-missing ids (`/post-999`, `/post-999-comments`) return **HTTP 404**;
    `/POST-1` declares the canonical `/post-1`; soft navigation home → post → comments keeps public URLs
    in the address bar without a full reload.
