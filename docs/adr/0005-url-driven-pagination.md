# ADR-0005: URL-driven "Show More" pagination

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The home page shows 12 posts with short snippets and a **Show More** button that loads the next 12.
Common pitfall: holding the loaded list in client state means that after opening a post and pressing
**Back**, the user lands on a page with only the first 12 posts and loses their scroll position.

## Decision

- The number of loaded pages is stored in the URL: `/?page=N`.
- **Parsing (before any I/O):** `parsePageParam` accepts only a single canonical positive integer;
  anything else (`abc`, `-1`, `1.5`, `0`, repeated `?page=`) → `1`; values above the hard cap
  `MAX_PAGES = 50` are clamped to 50. One request can therefore never fan out to more than 50 upstream calls.
- **Fetch algorithm:**
  1. fetch page 1 (`GET /posts?_start=0&_limit=12`) and read the total from `x-total-count`;
  2. compute `lastPage = ceil(total / 12)` and `effective = min(N, lastPage)`;
  3. fetch pages `2..effective` **in parallel**. Every page is an independent Data Cache entry
     (`_start`/`_limit` are part of the URL), so showing page N+1 costs at most one upstream request.
- **Over-range values** (e.g. `?page=40` with 9 pages) render the clamped list without a redirect;
  Show More is hidden. The canonical URL of the home page is always `/` (`alternates.canonical`), so
  `?page=` variants are never indexed as separate documents.
- **Show More is a `<Link href="/?page=N+1" scroll={false} replace>`**:
  - works without JavaScript (progressive enhancement) — it is a real link;
  - with JavaScript it is a soft navigation (RSC payload only, client state preserved);
  - `replace` keeps history clean, so Back from a post returns to the same expanded list;
  - pending state via `useLinkStatus` (spinner + `aria-busy`);
  - a polite `aria-live` status ("Showing 24 of 100 posts") announces the result;
  - focus stays on the Show More link, which is now placed _after_ the new posts, so keyboard users
    continue naturally (Shift+Tab reaches the new cards). Moving focus programmatically was rejected:
    it would also fire on Back navigation / direct loads of `?page=N` and steal focus unexpectedly.
- The control is a link styled as a button on purpose: it changes the URL (navigation semantics) and
  works without JavaScript. The task's "Show More button" is satisfied visually and functionally.
- The button is hidden when all posts are shown (`x-total-count` header).
- No `loading.tsx` at the root, so the already-rendered list never flashes back to a skeleton during
  Show More navigation.
- Snippets: body is collapsed to a single line and truncated on a word boundary to ~110 chars with an ellipsis (`toSnippet`).

## Alternatives considered

| Option                                         | Pros                        | Cons                                                    | Why not chosen                      |
| ---------------------------------------------- | --------------------------- | ------------------------------------------------------- | ----------------------------------- |
| Client state + Server Action returning next 12 | Transfers only 12 new posts | State lost on Back/refresh, not shareable, no-JS broken | Worse UX for a minor payload saving |
| Client fetching from a Route Handler           | Cacheable GET               | Same state-loss issues; extra API surface               | Same                                |
| Infinite scroll                                | Smooth                      | Spec asks for a button; accessibility issues            | Not requested                       |
| Fetch all 100 posts and slice                  | One request                 | Over-fetching, does not scale to real APIs              | Not production-like                 |

## Consequences

- The home page is dynamically rendered (reads `searchParams`), but it is cheap: all data comes from the cache.
- RSC payload for page N contains N×12 posts (≤ 100 posts here) — acceptable.
- Verified by `pagination.test.ts` (incl. `1e9`, `-1`, `1.5`, `abc`, repeated params, cap),
  `posts.test.ts` (fetch algorithm, clamping), `show-more-link.test.tsx` and Playwright `home.spec.ts`
  (12 → 24 posts, Back navigation keeps 24, button disappears on the last page, `?page=999` is clamped).
