# ADR-0007: Tailwind CSS v4 with in-house UI primitives

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

The task allows any component library. The UI needs a handful of primitives: Button (and a link that
looks like a button), Card, Input, Textarea, Skeleton, Alert/Badge. Bundle size and Server Component
compatibility matter.

## Decision

- Tailwind CSS 4 (CSS-first config via `@theme` in `globals.css`, PostCSS plugin).
- Small typed primitives in `src/components/ui/*` following the shadcn/ui conventions
  (variants via a tiny `cva`-like map, `className` merging via `cn`). They are Server-Component-safe
  (no `"use client"` unless needed).
- Design tokens (colours, radius, fonts) as CSS variables; light/dark via `prefers-color-scheme`.
- Fonts via `next/font` (Geist), self-hosted at build time (no runtime request to Google).
- Accessibility: visible focus rings, colour contrast ≥ WCAG AA, `prefers-reduced-motion` respected.

## Alternatives considered

| Option                    | Pros                 | Cons                                                                        | Why not chosen                                               |
| ------------------------- | -------------------- | --------------------------------------------------------------------------- | ------------------------------------------------------------ |
| shadcn/ui via CLI + Radix | Polished, accessible | Pulls Radix and several deps for components we do not need (dialogs, menus) | Overkill for 6 primitives; we follow its conventions instead |
| MUI / Mantine             | Batteries included   | Heavy runtime CSS-in-JS / client components; friction with RSC              | Bundle + RSC concerns                                        |
| CSS Modules               | Zero deps            | Slower to build a consistent system                                         | Tailwind gives tokens + speed                                |

## Consequences

- Minimal client JS: only the comment form/section and the Show More link status are client components.
- Swapping to shadcn/ui later is straightforward because the API shape is the same.
