# ADR-0010: Virtualize the home feed with a hydration-safe window virtualizer

- **Status:** Accepted
- **Date:** 2026-12-08

## Context

Product requirement: the home feed list must be **virtualized**, i.e. only the cards near the viewport
exist in the DOM. The feed grows by 12 posts per "Show More" (ADR-0005). JSONPlaceholder has 100 posts, but
`MAX_PAGES = 50` allows 600 cards with a larger dataset. Windowing keeps DOM size, style/layout work and memory
bounded, whatever the list length.

The design review weighed CSS `content-visibility` against this (see Alternatives). Windowing was chosen
explicitly, so it must not break the contracts the project already makes:

- **SSR / no-JS:** the server-rendered list stays complete (SEO, progressive enhancement of Show More).
- **Hydration:** the server render and the first client render produce identical markup.
- **Responsive grid:** 1 / 2 / 3 columns at Tailwind v4 `sm` (40rem) and `lg` (64rem).
- **Keyboard:** Tab / Shift+Tab reach every post in visual order, including from Show More back into the list.
- **Back navigation / reload:** the user returns to the post they came from (ADR-0005).

## Decision

### Rendering modes

- `PostFeed` (client component) receives the posts fetched by the Server Component.
- `useSyncExternalStore(subscribeNoop, () => true, () => false)` tells the component whether it has hydrated.
  `subscribeNoop` is a stable module-level function.
  - **Server render and hydration pass:** a plain CSS grid with _all_ posts. No-JS and SEO behave as
    before, and hydration cannot mismatch.
  - **After hydration:** React re-renders with the client snapshot and the grid switches to windowed mode.
    Client-side mounts (Back, soft navigation) start windowed immediately. The swap remounts the cards once.
    This is accepted; the cost is one re-render of at most 100 small cards.
- **Windowed mode:** `useWindowVirtualizer` from `@tanstack/react-virtual` (headless, React 19-compatible).
  - **Rows are virtualized, not cards.** Posts are chunked by the current column count. The count comes from
    `matchMedia`, using the same breakpoint constants as the CSS grid via `useSyncExternalStore`.
  - Rows are measured with `measureElement`. `estimateSize` is close to a real card row to limit layout shift.
    The row gap is padding inside the measured row (`pb-4`) on every row except the last.
  - `getItemKey = (row) => \`${columns}:${firstPostIdOfRow}\``. The keys change when the column count changes,
    so stale measurements are never reused. Because 12 is divisible by 1, 2 and 3, Show More only appends
    rows; existing keys and measurements survive.
  - `scrollMargin`, the list's offset in the document, is **live**. It is recomputed in a layout effect, on
    `resize`, and from a `ResizeObserver` on `<body>`, since fonts, header wrapping and widths move it.

### Accessibility and keyboard

- The same element structure is used in both modes:
  - a `div role="list"` with `aria-label="Posts"`;
  - a `div role="listitem"` per card, carrying `aria-setsize` (total) and `aria-posinset` (1-based);
  - `<article>` semantics stay on the card itself;
  - row wrappers in windowed mode are `role="presentation"`.
- **No keydown interception.** A custom `rangeExtractor` keeps these rows rendered:
  - the visible range plus 3 rows of overscan;
  - the **first and last rows**, so Tab from the header and Shift+Tab from Show More land on real cards;
  - the **focused row ±1** (tracked with `focusin` / `focusout` on the list), so Tab and Shift+Tab always have a
    rendered neighbour and a focused card is never unmounted while the user scrolls with the wheel.
- DOM order always equals visual order, so the browser's native focus order is correct.
- Screen-reader browse mode and Ctrl+F only see rendered cards. This is the inherent trade-off of windowing
  and is accepted together with the requirement.

### Scroll anchoring (Back, reload, resize)

- The anchor is the **post id** plus an alignment, stored in the current history entry:
  `history.replaceState({ ...history.state, feedAnchor }, "")`. Next's internal keys are preserved.
  - It is written when a card link is clicked (the clicked post, centred), and debounced on scroll (the first
    visible post, start-aligned).
  - Because it lives in the history entry, a fresh visit to `/` has no anchor, while Back/Forward and reload
    find it.
- **Restore:** after the windowed grid mounts, if the entry has an anchor that is in the list, it scrolls to the
  anchor's row with `scrollToIndex`. TanStack corrects the position as rows get measured.
- **Column change:** when the breakpoint changes the column count, it scrolls to the row that now contains the
  last first-visible post.

### Code layout

- `src/features/posts/virtual-grid.ts`: pure logic, unit-tested. Covers column resolution, chunking, row math
  and pinned-range merging.
- `src/features/posts/post-feed.tsx`: the component. Server markup and hydration without warnings are tested
  in Vitest (`renderToString` + `hydrateRoot`); windowed behaviour is tested in Playwright, since jsdom has no
  layout engine.

## Alternatives considered

| Option                                  | Pros                                                           | Cons                                                                                                        | Why not chosen                                     |
| --------------------------------------- | -------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| CSS `content-visibility: auto`          | Near zero JS; keeps Ctrl+F, focus order and scroll restoration | Every node stays in the DOM and is hydrated; not windowing                                                  | Does not meet the requirement of a bounded DOM     |
| Tab/Shift+Tab keydown interception      | Renders the fewest rows                                        | Misses focus entering from outside (Show More, header), loses focus on wheel scroll, races with measurement | Pinned rows solve the same problem natively        |
| Virtualize individual cards             | Simpler math                                                   | Conflicts with a responsive CSS grid                                                                        | Rows map onto the grid                             |
| `react-window`                          | Mature                                                         | Container-scroll oriented; weaker dynamic measurement                                                       | TanStack handles window scroll and dynamic heights |
| Window from the very first (SSR) render | Smaller HTML                                                   | Breaks no-JS/SEO; hydration mismatch                                                                        | Full SSR list is required                          |

## Consequences

- DOM size is bounded: visible rows, overscan and at most 5 pinned rows, regardless of loaded pages.
- `PostCard` is now rendered by a client component, so it ships in the client bundle (small, no server-only code).
- ADR-0005's count-based checks become semantic. E2E uses `aria-setsize` / `aria-posinset` and the status text
  instead of counting DOM nodes; the no-JS spec still counts, because it renders the full list.
- New e2e coverage (`e2e/feed-virtualization.spec.ts`, desktop and a 1-column mobile project):
  - DOM bounded at `?page=9`, and scrolling reveals post 100;
  - no console or hydration errors;
  - Tab walks past the initial window, and Shift+Tab from Show More reaches the last loaded post;
  - focus survives wheel scrolling;
  - Back restores the clicked post into the viewport;
  - a resize across the `lg`/`sm` breakpoints keeps the anchor post visible.
