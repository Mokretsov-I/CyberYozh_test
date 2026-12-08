# ADR-0002: Technology stack and versions

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The task requires "the latest current version of Next.js", App Router and TypeScript, and a Dockerfile.
Versions verified against the npm registry on 2026-12-08.

## Decision

| Concern          | Choice                                                      | Notes                                                                                                                                                                                        |
| ---------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Framework        | **Next.js 16.5.1** (`latest` dist-tag)                      | App Router, Turbopack (default bundler in 16), `output: "standalone"`                                                                                                                        |
| UI runtime       | React 19.3                                                  | `useActionState`, `useOptimistic`, Server Actions                                                                                                                                            |
| Language         | **TypeScript 6.0.x**, `strict` + `noUncheckedIndexedAccess` | TS 7.0 is `latest`, but `eslint-config-next@16.5.1` / `typescript-eslint` require `<6.1.0`. We pin the newest version the lint toolchain supports.                                           |
| Validation       | zod 4                                                       | API responses, env, form input — one schema for client and server                                                                                                                            |
| Styling          | Tailwind CSS 4                                              | see ADR-0007                                                                                                                                                                                 |
| Lint / format    | ESLint 9 flat config (`eslint-config-next`), Prettier 3     | `next lint` was removed in Next 16. ESLint 10 is out, but `eslint-plugin-react`, `-import` and `-jsx-a11y` (deps of `eslint-config-next`) declare peer `eslint ≤ 9`                          |
| Unit / component | Vitest 5, Testing Library, jsdom                            | see ADR-0008                                                                                                                                                                                 |
| E2E              | Playwright                                                  |                                                                                                                                                                                              |
| Runtime          | Node.js 24 (Maintenance LTS)                                | Matches the toolchain the project is developed and tested with; `engines.node >= 20.9` (Next 16 minimum). Docker uses `node:24-alpine`. Moving to Node 26 (Active LTS) is a one-line change. |
| Type generation  | `next typegen` before `tsc`                                 | generates the global `PageProps`/`LayoutProps` types so `typecheck` works on a clean checkout                                                                                                |
| Package manager  | npm with committed `package-lock.json`                      | zero extra tooling for reviewers                                                                                                                                                             |

Exact versions are pinned in `package.json` (no `^` ranges for the framework) to make builds reproducible.

## Alternatives considered

| Option                | Pros                 | Cons                                                        | Why not chosen                         |
| --------------------- | -------------------- | ----------------------------------------------------------- | -------------------------------------- |
| TypeScript 7 (native) | Faster type checking | Unsupported by the typescript-eslint peer range             | Would break or silently weaken linting |
| ESLint 10             | Newest               | `eslint-plugin-react`/`-import`/`-jsx-a11y` peers stop at 9 | Unsupported plugin combination         |
| pnpm                  | Faster, stricter     | Reviewers need extra tooling                                | npm is universal                       |
| Jest                  | Mature               | Slower, needs Babel/SWC transform setup for ESM             | Vitest is native ESM + TS              |

## Consequences

- Upgrading TypeScript to 7 is a follow-up once `typescript-eslint` supports it.
