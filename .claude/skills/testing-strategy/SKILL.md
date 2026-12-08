---
name: testing-strategy
description: How tests are organised, written and run in this project (Vitest + Testing Library for unit/component, Playwright for e2e). Use when adding features, fixing bugs, or before declaring any task done.
---

# Testing strategy

## Pyramid

| Layer      | Tool                             | Location            | What                                                       |
| ---------- | -------------------------------- | ------------------- | ---------------------------------------------------------- |
| Unit       | Vitest                           | `src/**/*.test.ts`  | pure helpers, zod schemas, API client, route patterns      |
| Component  | Vitest + Testing Library (jsdom) | `src/**/*.test.tsx` | client components, forms, server-action result handling    |
| End-to-end | Playwright (Chromium)            | `e2e/*.spec.ts`     | real `next start` build: routing, pagination, comment flow |

## Commands

```bash
npm run typecheck      # tsc --noEmit
npm run lint           # eslint
npm run test           # vitest run
npm run test:coverage  # vitest run --coverage (thresholds enforced)
npm run test:e2e       # playwright (builds & starts the app automatically)
npm run verify         # typecheck + lint + format:check + test:coverage
```

## Rules

- Every bug fix starts with a failing test.
- Test behaviour through public interfaces: for components use `getByRole`/`getByLabelText`,
  not CSS selectors or test ids (test ids only as last resort).
- Use `userEvent.setup()` for interactions, never `fireEvent` for user input.
- Mock at the boundary only: `fetch` for the API client, the actions module for client components.
  Do not mock the module under test's own helpers.
- `server-only` is aliased to an empty module in `vitest.config.mts`.
- Route rewrite patterns are tested with Next's bundled `path-to-regexp`
  (`next/dist/compiled/path-to-regexp`) so tests exercise the same matcher as production.
- Coverage thresholds (lines/branches/functions/statements) live in `vitest.config.mts`; do not lower them.
- e2e tests hit the real upstream API; keep assertions on structure/counts, not on Lorem-ipsum text.

## Definition of done

`npm run verify` is green, `npm run test:e2e` is green, new behaviour has tests, docs/ADRs updated if a decision changed.
