# ADR-0008: Testing strategy and quality gates

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The assignment is evaluated on quality. We need fast feedback for logic and confidence that the
non-standard routing works in a real Next.js server.

## Decision

- **Unit/component: Vitest + Testing Library + jsdom.**
  - pure helpers (`routes`, `pagination`, `text`), zod schemas, env parsing;
  - API client with stubbed `fetch` (status mapping, timeouts, retries, schema validation);
  - rewrite rules compiled by **Next's own bundled `path-to-regexp`** to guarantee parity with the router;
  - Server Actions with the data layer mocked;
  - client components (`CommentsSection`, `ShowMoreLink`) through accessible queries and `userEvent`.
- **E2E: Playwright (Chromium)** against a production build (`next build && next start`):
  routing (public URLs, 308 redirects, 404s), home pagination incl. Back navigation, post page,
  comment submission flow. E2E uses the real upstream API (it is the contract we integrate with).
- **Static checks:** `tsc --noEmit` (strict), ESLint (`eslint-config-next` core-web-vitals + TS), Prettier check.
- **Coverage thresholds** enforced in Vitest for `src/lib/**` and `src/features/**` (80% lines/branches/functions/statements).
  Route files under `src/app` are covered by e2e instead of unit tests (async Server Components are not
  supported by Testing Library).
- **One-command gate:** `npm run verify`; CI workflow runs verify → e2e → docker build.

## Alternatives considered

| Option                 | Pros                    | Cons                             | Why not chosen                               |
| ---------------------- | ----------------------- | -------------------------------- | -------------------------------------------- |
| Jest                   | Mature                  | ESM/TS setup friction            | Vitest is faster and native ESM              |
| MSW for HTTP mocking   | Realistic network layer | Extra setup for ~10 tests        | `fetch` stubs are enough at this size        |
| Cypress                | Good DX                 | Slower, heavier                  | Playwright is the Next.js-recommended choice |
| Mocked upstream in e2e | Deterministic           | Does not prove the real contract | Real API is stable and read-only             |

## Consequences

- E2E needs network access and installed Playwright browsers (`npx playwright install chromium`).
- Async Server Components are verified via e2e only — a known limitation of the ecosystem.
