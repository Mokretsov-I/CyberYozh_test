# Architecture

This document describes the system as built. The reasoning behind each choice is in the
[ADRs](adr/README.md); the delivery plan and requirement traceability are in [plan.md](plan.md).

## 1. Context

```mermaid
flowchart LR
    U["Browser"] -- "HTML / RSC payload<br/>Server Action POST" --> N["Next.js 16 server<br/>(standalone, Node 24)"]
    N -- "GET /posts, /posts/{id}, /posts/{id}/comments<br/>POST /posts/{id}/comments" --> J[("JSONPlaceholder API")]
    N <-- "Data Cache / ISR" --> C[("Local cache")]
```

- The browser **never** talks to JSONPlaceholder directly. All upstream I/O happens in Server Components
  and Server Actions through a `server-only` data layer.
- JSONPlaceholder is read-mostly and its writes are fake (not persisted, `id: 501` for every created comment).

## 2. Routing

Public URLs required by the task cannot be expressed as App Router folders (`post-[id]` is not a dynamic
segment). They are mapped declaratively in `next.config.ts` from rules in `src/lib/routing/rewrites.ts`
(ADR-0003).

| Public URL                    | How it is served                                       | File-system route                         |
| ----------------------------- | ------------------------------------------------------ | ----------------------------------------- |
| `/`, `/?page=N`               | direct                                                 | `src/app/page.tsx`                        |
| `/post-{id}`                  | `beforeFiles` rewrite                                  | `src/app/posts/[id]/page.tsx`             |
| `/post-{id}-comments`         | `beforeFiles` rewrite                                  | `src/app/posts/[id]/comments/page.tsx`    |
| `/posts/{id}[/comments]`      | **308** redirect to the public URL (one canonical URL) | —                                         |
| `/api/health`                 | Route Handler (Docker healthcheck)                     | `src/app/api/health/route.ts`             |
| `/sitemap.xml`, `/robots.txt` | Metadata routes (public URLs only)                     | `src/app/sitemap.ts`, `src/app/robots.ts` |

Request resolution in Next 16 is a single pass:

```mermaid
flowchart LR
    R["Request"] --> H["headers"] --> RD{"redirects<br/>/posts/:id → /post-:id"}
    RD -- match --> X["308"]
    RD -- no match --> RW{"beforeFiles rewrites<br/>/post-:id → /posts/:id"}
    RW --> FS["filesystem / app routes"] --> P["Page render"]
```

- The id pattern `[1-9]\d{0,8}` (`src/lib/routing/post-id.ts`) is shared by the rewrite rules and the
  runtime param parser, so malformed ids (`/post-abc`, `/post-01`) never reach a page and return **404**.
- Ids that are well-formed but unknown upstream (`/post-999`) → `NotFoundError` → `notFound()` → **404**.
- UI code builds links only via `routes.post(id)` / `routes.postComments(id)` (`src/lib/routing/routes.ts`).

## 3. Rendering & caching

| Route                 | Mode                                        | Data                                                                |
| --------------------- | ------------------------------------------- | ------------------------------------------------------------------- |
| `/`                   | Dynamic (reads `searchParams`)              | page 1 first (total from `x-total-count`), pages `2..N` in parallel |
| `/post-{id}`          | ISR, ids 1–12 prerendered, others on demand | `GET /posts/{id}`                                                   |
| `/post-{id}-comments` | ISR, ids 1–12 prerendered, others on demand | `GET /posts/{id}` ∥ `GET /posts/{id}/comments`                      |

- Every upstream GET uses `next: { revalidate: 3600, tags }`; each feed page is a separate cache entry,
  so "Show More" costs at most one upstream call.
- `?page=N` is capped at 50 **before** any I/O and clamped to the last page (ADR-0005).
- `loadPostOrNotFound` is wrapped in React `cache` so `generateMetadata` and the page share one call.

## 4. Data layer (`src/lib/api`)

```mermaid
flowchart TB
    subgraph app["Routes & actions"]
      HP["page.tsx"] --> F["getFeed"]
      PP["posts/[id]/page.tsx"] --> LP["loadPostOrNotFound"]
      CP["posts/[id]/comments/page.tsx"] --> LP & GC["getPostComments"]
      SA["createCommentAction"] --> GP["getPost"] & CC["createComment"]
    end
    F & LP & GC & GP & CC --> CL["apiRequest<br/>(createApiClient)"]
    CL --> V{"zod schema"}
    CL --> E["NotFoundError / UpstreamError / InvalidResponseError"]
```

`createApiClient` (dependency-injected `fetch`, fully unit-tested):

- 8 s timeout via `AbortSignal.timeout`;
- one retry with backoff for GET on network errors/5xx; POST never retries;
- 404 → `NotFoundError`; other failures → `UpstreamError`; schema mismatch / bad JSON → `InvalidResponseError`;
- every body is validated by zod; types are inferred from the schemas (`src/lib/api/schemas.ts`).

## 5. Comment submission

```mermaid
sequenceDiagram
    participant U as User
    participant C as CommentsSection (client)
    participant A as createCommentAction (server)
    participant J as JSONPlaceholder
    U->>C: submit form
    C->>C: validate with shared zod schema
    alt invalid
      C-->>U: field errors, values kept
    else valid
      C->>C: addOptimistic (shows "Sending…", fields locked)
      C->>A: Server Action (POST to /post-{id}-comments)
      A->>A: validate id + input again
      A->>J: GET /posts/{id} (cached) → POST /posts/{id}/comments
      J-->>A: 201 {…, postId: "1", id: 501}
      A-->>C: {status: "success", comment} | {status: "error", …}
      C-->>U: confirmed comment appended (client key) / error with values kept
    end
```

- `useActionState` state is the single owner of the form result (`added`, `values`, `fieldErrors`, `error`).
- Inputs use `defaultValue={state.values.x}` because React 19 resets forms after every action.
- Fields are inside `<fieldset disabled={isPending}>` so the automatic reset cannot wipe text typed while sending.
- React keys are `crypto.randomUUID()` — upstream ids for created comments are always 501.
- The Server Action re-validates everything; unexpected errors are logged server-side and returned as a
  generic message (no internals leak).

## 6. Virtualized home feed (ADR-0010)

```mermaid
flowchart LR
    S["Server: page.tsx<br/>getFeed(N)"] -- "posts (RSC)" --> F["PostFeed (client)"]
    F -- "SSR + hydration pass" --> G["StaticGrid<br/>all cards"]
    F -- "after hydration<br/>(useSyncExternalStore)" --> W["WindowedGrid<br/>useWindowVirtualizer"]
    W --> R["rows = chunk(posts, columns)<br/>columns from matchMedia (40rem / 64rem)"]
    W --> P["rangeExtractor: visible + overscan<br/>+ first/last row + focused row ±1"]
    W --> A["history.state.feedAnchor<br/>(click / debounced scroll)"]
```

- The server render and the hydration pass render the full grid, so there is no mismatch and no-JS/SEO work.
  After hydration only the rendered rows (the visible range, 3 rows of overscan and at most 5 pinned rows)
  are in the DOM.
- Row keys are `${columns}:${firstPostId}`. Because 12 is divisible by 1, 2 and 3, Show More only appends rows.
- `scrollMargin` is recomputed on resize and body size changes. The row gap is padding inside the measured row.
- Scroll anchoring: the clicked or first visible post id is stored in the current history entry and restored with
  `scrollToIndex` on Back/Forward/reload. It is also re-applied when a breakpoint changes the column count.
- A card focused before hydration gets focus back after the grid switches (StaticGrid's layout-effect cleanup
  records it).

## 7. Source layout

```
src/
  app/                       routes only: parse input → data layer → feature components
    page.tsx                 home feed (?page=N)
    posts/[id]/page.tsx      post page        (public: /post-{id})
    posts/[id]/comments/     comments page    (public: /post-{id}-comments)
    api/health/route.ts      liveness probe
    layout.tsx, error.tsx, not-found.tsx, sitemap.ts, robots.ts, globals.css
  features/
    posts/                   PostFeed (client, virtualized), virtual-grid helpers, PostCard,
                             ShowMoreLink (client), loadPostOrNotFound, static params
    comments/                CommentsSection (client), CommentItem, createCommentAction, shared schema
  components/ui/             Button/buttonVariants, Card, Input/Textarea, Skeleton
  lib/
    api/                     client, errors, schemas, posts, comments (server-only)
    routing/                 post-id pattern, rewrites/redirects, public URL builders
    env.ts, pagination.ts, text.ts, cn.ts, site.ts
  test/                      fixtures, setup, mocks
e2e/                         Playwright specs (routing, home, post, comments, platform, feed-virtualization)
```

Dependency rule: `app → features → components/lib`; `lib` never imports from `features` or `app`.
Client components: `PostFeed` (and the `PostCard`s it renders), `CommentsSection`, `ShowMoreLink`, `error.tsx`, `global-error.tsx`.
Everything else is a Server Component.

## 8. Cross-cutting concerns

| Concern       | Implementation                                                                                                                                          |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Configuration | `src/lib/env.ts` — zod-validated `JSONPLACEHOLDER_API_URL`, `SITE_URL`, fail-fast                                                                       |
| Errors        | `error.tsx` (retry = `router.refresh()` + `reset()`), `not-found.tsx`, typed API errors                                                                 |
| Security      | Server-side validation, no `dangerouslySetInnerHTML`, CSP + security headers, `poweredByHeader: false`, Server Action origin checks, non-root container |
| Accessibility | Landmarks, skip link, labelled fields with `aria-describedby` errors, `aria-live` status, focus rings, reduced motion                                   |
| SEO           | Per-page metadata, canonical public URLs, sitemap with public URLs only, `/posts/` disallowed in robots                                                 |
| Observability | `/api/health`; server-side `console.error` for unexpected action failures                                                                               |

### Implementation notes (refinements of accepted ADRs)

- ADR-0006: in addition to `defaultValue` restoration, the fields sit in a `<fieldset disabled={isPending}>`
  (see §5), and focus moves to the first invalid field or the status message when an action settles.
- ADR-0009: the project has no `public/` directory (the icon and metadata are generated by the App Router),
  so the Dockerfile copies only `.next/standalone` and `.next/static`.
- `src/app/global-error.tsx` handles errors thrown by the root layout itself (e.g. invalid env).
- ADR-0005 / ADR-0008 after ADR-0010: feed assertions are semantic (`aria-setsize`, `aria-posinset`, status text)
  instead of DOM counts, except in the no-JS spec. `post-feed.tsx` stays under the coverage threshold: server
  markup, hydration, anchor write and anchor restore are unit-tested with a stubbed layout; windowing is covered by e2e.
- Container verification: the container becomes healthy in about 6 s, runs as uid 1001, logs no errors and
  passes all 49 e2e runs via `E2E_BASE_URL`.

## 9. Quality gates

| Gate             | Command                                | Scope                                                          |
| ---------------- | -------------------------------------- | -------------------------------------------------------------- |
| Types            | `npm run typecheck`                    | `next typegen` + strict `tsc`                                  |
| Lint / format    | `npm run lint`, `npm run format:check` | ESLint (Next core-web-vitals + TS), Prettier                   |
| Unit + component | `npm run test:coverage`                | 164 tests, coverage thresholds 80% (actual ≈ 90%)              |
| End-to-end       | `npm run test:e2e`                     | 49 runs (desktop + mobile) against `next build && next start`  |
| Container        | CI `docker` job                        | image build + smoke test of `/post-1`, `/post-1-comments`, 404 |
