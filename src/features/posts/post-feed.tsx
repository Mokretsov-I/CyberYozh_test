"use client";

import { defaultRangeExtractor, useWindowVirtualizer, type Range } from "@tanstack/react-virtual";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type FocusEvent,
  type MouseEvent,
  type RefObject,
} from "react";

import { type Post } from "@/lib/api/schemas";
import { cn } from "@/lib/cn";

import { PostCard } from "./post-card";
import {
  chunk,
  GRID_MEDIA,
  resolveColumns,
  rowOf,
  withPinnedRows,
  type GridColumns,
} from "./virtual-grid";

/**
 * Close to a real card row (incl. the 16px row gap) per layout, to minimise layout
 * shift before rows are measured: narrower cards wrap into taller rows.
 */
const ESTIMATED_ROW_HEIGHT: Record<GridColumns, number> = { 1: 196, 2: 236, 3: 216 };
const OVERSCAN_ROWS = 3;
const ANCHOR_WRITE_DELAY_MS = 300;
const ANCHOR_KEY = "feedAnchor";

const COLUMN_CLASSES: Record<GridColumns, string> = {
  1: "grid-cols-1",
  2: "grid-cols-2",
  3: "grid-cols-3",
};

type FeedAnchor = { postId: number; align: "start" | "center" };

/**
 * Home feed (ADR-0010). Renders the full grid on the server and during hydration
 * (no-JS, SEO, no mismatch), then switches to a windowed grid on the client.
 */
export function PostFeed({ posts }: { posts: Post[] }) {
  const hydrated = useSyncExternalStore(subscribeNoop, getTrue, getFalse);
  // Survives the mode switch so a card focused before hydration keeps focus after it.
  const focusedIndexRef = useRef<number | null>(null);

  return hydrated ? (
    <WindowedGrid posts={posts} focusedIndexRef={focusedIndexRef} />
  ) : (
    <StaticGrid posts={posts} focusedIndexRef={focusedIndexRef} />
  );
}

type GridProps = {
  posts: Post[];
  focusedIndexRef: RefObject<number | null>;
};

function StaticGrid({ posts, focusedIndexRef }: GridProps) {
  // Layout-effect cleanup runs while the old nodes are still attached: remember which
  // card had focus (even if it was focused before React hydrated) for the windowed grid.
  useLayoutEffect(
    () => () => {
      focusedIndexRef.current = itemIndexOf(document.activeElement ?? document.body);
    },
    [focusedIndexRef],
  );

  return (
    <div role="list" aria-label="Posts" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {posts.map((post, index) => (
        <FeedItem key={post.id} post={post} index={index} total={posts.length} />
      ))}
    </div>
  );
}

function WindowedGrid({ posts, focusedIndexRef }: GridProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const columns = useSyncExternalStore(subscribeColumns, getColumns, getServerColumns);
  const rows = useMemo(() => chunk(posts, columns), [posts, columns]);
  const scrollMargin = useLiveScrollMargin(listRef);

  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const focusedRow = focusedIndex === null ? null : rowOf(focusedIndex, columns);

  // Pin first/last rows and the focused row ±1: native Tab order then always has a
  // rendered neighbour, and a focused card is never unmounted while scrolling.
  const rangeExtractor = useCallback(
    (range: Range) =>
      withPinnedRows(
        defaultRangeExtractor(range),
        [
          0,
          range.count - 1,
          ...(focusedRow === null ? [] : [focusedRow - 1, focusedRow, focusedRow + 1]),
        ],
        range.count,
      ),
    [focusedRow],
  );

  const firstVisibleIndexRef = useRef(0);
  const anchorTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Stable identities: the virtualizer recomputes measurements when these change.
  const estimateSize = useCallback(() => ESTIMATED_ROW_HEIGHT[columns], [columns]);
  const getItemKey = useCallback(
    (row: number) => `${columns}:${rows[row]?.[0]?.id ?? row}`,
    [columns, rows],
  );

  const virtualizer = useWindowVirtualizer({
    count: rows.length,
    estimateSize,
    overscan: OVERSCAN_ROWS,
    scrollMargin,
    rangeExtractor,
    getItemKey,
    onChange: (instance) => {
      // Only user scrolling moves the anchor; re-layouts (resize, Show More) must not.
      if (!instance.isScrolling || !instance.range) return;
      const firstIndex = instance.range.startIndex * columns;
      firstVisibleIndexRef.current = firstIndex;
      clearTimeout(anchorTimerRef.current);
      anchorTimerRef.current = setTimeout(() => {
        const post = posts[firstIndex];
        if (post) writeAnchor({ postId: post.id, align: "start" });
      }, ANCHOR_WRITE_DELAY_MS);
    },
  });

  useEffect(() => () => clearTimeout(anchorTimerRef.current), []);

  // Back / Forward / reload: return to the post stored in this history entry.
  const restoredRef = useRef(false);
  useEffect(() => {
    if (restoredRef.current) return;
    restoredRef.current = true;
    const anchor = readAnchor();
    const index = anchor ? posts.findIndex((post) => post.id === anchor.postId) : -1;
    if (!anchor || index < 0) return;
    firstVisibleIndexRef.current = index;
    const frame = requestAnimationFrame(() =>
      virtualizer.scrollToIndex(rowOf(index, columns), { align: anchor.align }),
    );
    return () => cancelAnimationFrame(frame);
  }, [posts, columns, virtualizer]);

  // Breakpoint change: keep the post that was at the top of the viewport in view.
  const previousColumnsRef = useRef(columns);
  useLayoutEffect(() => {
    if (previousColumnsRef.current === columns) return;
    previousColumnsRef.current = columns;
    virtualizer.scrollToIndex(rowOf(firstVisibleIndexRef.current, columns), { align: "start" });
  }, [columns, virtualizer]);

  // A card focused before hydration was remounted by the mode switch: restore focus.
  // Its row may be outside the window (user scrolled before hydration): bring it in first.
  useEffect(() => {
    const index = focusedIndexRef.current;
    if (index === null || document.activeElement !== document.body) return;
    const focusCard = () =>
      listRef.current
        ?.querySelector<HTMLElement>(`[data-post-index="${index}"] a`)
        ?.focus({ preventScroll: true });
    if (listRef.current?.querySelector(`[data-post-index="${index}"]`)) {
      focusCard();
      return;
    }
    virtualizer.scrollToIndex(rowOf(index, columns), { align: "auto" });
    const frame = requestAnimationFrame(focusCard);
    return () => cancelAnimationFrame(frame);
    // Runs once after the swap; later focus changes are tracked by handleFocus.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleFocus(event: FocusEvent<HTMLDivElement>) {
    const index = itemIndexOf(event.target);
    focusedIndexRef.current = index;
    setFocusedIndex(index);
  }

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) {
      return;
    }
    focusedIndexRef.current = null;
    setFocusedIndex(null);
  }

  function handleClickCapture(event: MouseEvent<HTMLDivElement>) {
    if (!(event.target instanceof Element) || !event.target.closest("a")) return;
    const post = posts[itemIndexOf(event.target) ?? -1];
    if (!post) return;
    clearTimeout(anchorTimerRef.current);
    writeAnchor({ postId: post.id, align: "center" });
  }

  return (
    <div
      ref={listRef}
      role="list"
      aria-label="Posts"
      className="relative"
      style={{ height: virtualizer.getTotalSize() }}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onClickCapture={handleClickCapture}
    >
      {virtualizer.getVirtualItems().map((virtualRow) => {
        const row = rows[virtualRow.index] ?? [];
        const firstIndex = virtualRow.index * columns;
        return (
          <div
            key={virtualRow.key}
            ref={virtualizer.measureElement}
            data-index={virtualRow.index}
            role="presentation"
            className={cn(
              "absolute inset-x-0 top-0 grid gap-4",
              COLUMN_CLASSES[columns],
              virtualRow.index < rows.length - 1 && "pb-4",
            )}
            style={{
              transform: `translateY(${virtualRow.start - virtualizer.options.scrollMargin}px)`,
            }}
          >
            {row.map((post, offset) => (
              <FeedItem
                key={post.id}
                post={post}
                index={firstIndex + offset}
                total={posts.length}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}

function FeedItem({ post, index, total }: { post: Post; index: number; total: number }) {
  return (
    <div role="listitem" aria-setsize={total} aria-posinset={index + 1} data-post-index={index}>
      <PostCard post={post} />
    </div>
  );
}

/** Offset of the list in the document; it moves with fonts, wrapping and viewport width. */
function useLiveScrollMargin(ref: RefObject<HTMLElement | null>): number {
  const [margin, setMargin] = useState(0);
  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;
    // React bails out when the value is unchanged, so frequent calls are cheap.
    const update = () =>
      setMargin(Math.round(element.getBoundingClientRect().top + window.scrollY));
    update();
    window.addEventListener("resize", update);
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(update) : null;
    observer?.observe(document.body);
    return () => {
      window.removeEventListener("resize", update);
      observer?.disconnect();
    };
  }, [ref]);
  return margin;
}

function itemIndexOf(target: EventTarget): number | null {
  if (!(target instanceof Element)) return null;
  const value = target.closest<HTMLElement>("[data-post-index]")?.dataset.postIndex;
  return value === undefined ? null : Number(value);
}

function readAnchor(): FeedAnchor | null {
  const state: unknown = window.history.state;
  if (typeof state !== "object" || state === null || !(ANCHOR_KEY in state)) return null;
  const anchor = (state as Record<string, unknown>)[ANCHOR_KEY];
  if (
    typeof anchor === "object" &&
    anchor !== null &&
    typeof (anchor as FeedAnchor).postId === "number" &&
    ((anchor as FeedAnchor).align === "start" || (anchor as FeedAnchor).align === "center")
  ) {
    return anchor as FeedAnchor;
  }
  return null;
}

/**
 * Stores the anchor in the current history entry (keeps Next's own state keys).
 * Writes only on change, which keeps well below Safari's replaceState rate limit.
 */
function writeAnchor(anchor: FeedAnchor) {
  const current = readAnchor();
  if (current?.postId === anchor.postId && current.align === anchor.align) return;
  const state: unknown = window.history.state;
  window.history.replaceState(
    { ...(typeof state === "object" && state !== null ? state : {}), [ANCHOR_KEY]: anchor },
    "",
  );
}

const subscribeNoop = () => () => {};
const getTrue = () => true;
const getFalse = () => false;

function subscribeColumns(onChange: () => void) {
  const queries = [window.matchMedia(GRID_MEDIA.sm), window.matchMedia(GRID_MEDIA.lg)];
  for (const query of queries) query.addEventListener("change", onChange);
  return () => {
    for (const query of queries) query.removeEventListener("change", onChange);
  };
}

function getColumns(): GridColumns {
  return resolveColumns({
    sm: window.matchMedia(GRID_MEDIA.sm).matches,
    lg: window.matchMedia(GRID_MEDIA.lg).matches,
  });
}

/** Required by useSyncExternalStore; never used in practice — WindowedGrid mounts only after hydration. */
const getServerColumns = (): GridColumns => 3;
