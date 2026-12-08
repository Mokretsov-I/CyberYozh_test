# ADR-0004: Server-only, schema-validated data layer with ISR caching

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

All data comes from JSONPlaceholder, a third-party API we do not control. Its content is static
(writes are not persisted), it occasionally responds slowly, and some responses are quirky
(404 with `{}`, `postId` returned as a string on POST, duplicate `id: 501` for created comments).

## Decision

- A single HTTP client `src/lib/api/client.ts` (`import "server-only"`):
  - base URL from validated env (`JSONPLACEHOLDER_API_URL`, default `https://jsonplaceholder.typicode.com`);
  - per-request timeout (`AbortSignal.timeout`, 8 s);
  - one retry with backoff for **idempotent GETs** on network errors / 5xx; POST never retries;
  - typed errors: `NotFoundError`, `UpstreamError`, `InvalidResponseError`;
  - every JSON body is parsed with a zod schema (`src/lib/api/schemas.ts`); types are inferred from schemas.
- Domain functions `getPostsPage`, `getPost`, `getPostComments`, `createComment` in `src/lib/api/`.
- **Caching:** GETs use `next: { revalidate: 3600, tags: ["posts" | "post:{id}" | "comments:{id}"] }`.
  Tags allow targeted `revalidateTag` if a real backend is introduced.
- **Rendering:**
  - Post and comments pages: ISR. `generateStaticParams` is exported from **both** pages and prerenders the
    first feed page (ids 1–12) at build; other ids render on first request and are cached (`dynamicParams = true`).
  - `notFound()` must yield HTTP 404, not a streamed 200: the post/comments pages await their data before
    rendering, and the 404 status is asserted in e2e. If streaming via `loading.tsx` ever downgrades the status,
    the `loading.tsx` files are removed in favour of status correctness.
  - Home page renders dynamically per request (it reads `searchParams`, ADR-0005), but every
    upstream page fetch is served from the Data Cache.
  - Post and comments are fetched in parallel on the comments page.
- Data is fetched only in Server Components and Server Actions; the browser never calls the upstream API.

## Alternatives considered

| Option                                    | Pros                 | Cons                                                                                    | Why not chosen                                             |
| ----------------------------------------- | -------------------- | --------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Client-side fetching (TanStack Query/SWR) | Rich client cache    | Larger JS bundle, waterfalls, no SSR content for SEO, exposes upstream to the browser   | Server-first is the App Router default                     |
| `cacheComponents` / `"use cache"`         | Newest caching model | Requires restructuring every dynamic read behind Suspense; more surface for a small app | Stable `fetch` caching is sufficient; noted as a follow-up |
| Prerender all 100 posts at build          | Fastest TTFB         | 200 upstream calls per build, slower/flakier builds                                     | First page + ISR gives the same steady state               |
| No runtime validation (type casts)        | Less code            | Silent breakage when upstream changes                                                   | Untrusted input must be validated                          |

## Consequences

- The build needs network access to the upstream API (documented in README/Docker docs).
- Trade-off: with `dynamicParams = true` every distinct syntactically valid id (≤ 9 digits) can create an ISR
  entry, including cached 404s, so the cache is unbounded in theory. Acceptable for a demo; in production we would
  cap ids to the known range or set `dynamicParams = false` once the dataset is known.
- Upstream outages surface as `error.tsx` (with retry) instead of crashes; 404s as `not-found.tsx`.
- Verified by `client.test.ts` (timeouts, retries, error mapping, schema failures) and API function tests.
