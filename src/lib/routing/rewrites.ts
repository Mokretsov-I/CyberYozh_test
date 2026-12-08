// Consumed by next.config.ts — keep this module free of path aliases and runtime deps.
import { POST_ID_PATTERN } from "./post-id";

export type RouteRule = { source: string; destination: string };
export type RedirectRule = RouteRule & { permanent: boolean };

const id = `:id(${POST_ID_PATTERN})`;

/**
 * Public URL scheme → file-system routes (ADR-0003).
 * The App Router cannot express `post-[id]` (a dynamic segment must be the whole
 * segment), so the public URLs are rewritten before the filesystem is checked.
 */
export const postRewrites: RouteRule[] = [
  { source: `/post-${id}-comments`, destination: "/posts/:id/comments" },
  { source: `/post-${id}`, destination: "/posts/:id" },
];

/**
 * Internal URLs permanently redirect to the public ones so every resource has a single
 * canonical URL. Redirects are evaluated only against the incoming URL, before rewrites,
 * so they never loop with the rules above.
 */
export const postRedirects: RedirectRule[] = [
  { source: `/posts/${id}/comments`, destination: "/post-:id-comments", permanent: true },
  { source: `/posts/${id}`, destination: "/post-:id", permanent: true },
];
