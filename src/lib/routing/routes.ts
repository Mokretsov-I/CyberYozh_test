/**
 * Single source of truth for public URLs. Never build `/post-…` strings by hand.
 * The mapping to file-system routes lives in ./rewrites.ts (ADR-0003).
 */
export const routes = {
  home: (page = 1): string => (page > 1 ? `/?page=${page}` : "/"),
  post: (id: number): string => `/post-${id}`,
  postComments: (id: number): string => `/post-${id}-comments`,
} as const;
