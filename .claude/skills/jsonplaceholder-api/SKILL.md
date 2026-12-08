---
name: jsonplaceholder-api
description: Contract, quirks and client rules for the JSONPlaceholder upstream API (posts, posts/{id}, posts/{id}/comments). Use when touching src/lib/api, writing mocks/fixtures, or debugging data issues.
---

# JSONPlaceholder data layer

Base URL: `https://jsonplaceholder.typicode.com` (overridable via `JSONPLACEHOLDER_API_URL`).

## Allowed endpoints (per task spec — do not use others, e.g. `/users`)

| Method | Path                   | Used for                        |
| ------ | ---------------------- | ------------------------------- |
| GET    | `/posts?_start&_limit` | Home feed pages (12 per page)   |
| GET    | `/posts/{id}`          | Post page, comments page header |
| GET    | `/posts/{id}/comments` | Comments list                   |
| POST   | `/posts/{id}/comments` | Comment submission (fake write) |

## Known quirks (encode them in code + tests)

- `GET /posts` returns 100 posts. With `_start/_limit` the total is in the `x-total-count` header.
- `GET /posts/{unknown}` → **404 with body `{}`** → map to `NotFoundError`.
- `GET /posts/{unknown}/comments` → **200 `[]`** — so the comments page must load the post first to detect 404.
- `POST /posts/{id}/comments` returns **201** with the payload plus `id: 501` **for every call** —
  ids are NOT unique; the UI must use its own client-generated keys.
- Writes are **not persisted**: a reload drops user comments. This is documented behaviour (ADR-0006).

## Client rules (`src/lib/api/client.ts`)

- `import "server-only"` — never bundle the client into the browser.
- Every call has a timeout (`AbortSignal.timeout`) and validates the JSON with a zod schema.
- Errors are typed: `NotFoundError` (404), `UpstreamError` (other non-2xx, network, timeout),
  `InvalidResponseError` (schema mismatch).
- Idempotent GETs retry once on network errors / 5xx with a short backoff. POSTs never retry.
- GETs are cached with `next: { revalidate: REVALIDATE_SECONDS, tags: [...] }`.

## Test fixtures

Use builders in `src/test/fixtures.ts` (`buildPost`, `buildComment`) instead of inline literals.
Mock `fetch` via `vi.stubGlobal("fetch", ...)` and return `new Response(JSON.stringify(...), { status, headers })`.
