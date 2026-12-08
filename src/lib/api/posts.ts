import "server-only";

import { lastPageFor, pageOffset, POSTS_PER_PAGE } from "@/lib/pagination";

import { apiRequest, type ApiClient } from "./client";
import { InvalidResponseError } from "./errors";
import { postListSchema, postSchema, type Post } from "./schemas";

export type PostsPage = {
  posts: Post[];
  total: number;
};

export type Feed = {
  posts: Post[];
  total: number;
  /** Number of pages actually rendered (requested pages clamped to the last page). */
  page: number;
  hasMore: boolean;
};

export async function getPostsPage(
  page: number,
  request: ApiClient = apiRequest,
): Promise<PostsPage> {
  const { data, headers } = await request("/posts", {
    schema: postListSchema,
    query: { _start: pageOffset(page), _limit: POSTS_PER_PAGE },
    tags: ["posts"],
  });
  const header = headers.get("x-total-count");
  const total = header === null || header.trim() === "" ? Number.NaN : Number(header);
  if (!Number.isInteger(total) || total < 0) {
    throw new InvalidResponseError("Missing or invalid x-total-count header", "/posts");
  }
  return { posts: data, total };
}

/**
 * Loads pages `1..requestedPages` for the home feed (ADR-0005):
 * page 1 first (to learn the total), then the remaining pages in parallel.
 * Each page is a separate Data Cache entry, so "Show More" costs one upstream call at most.
 */
export async function getFeed(
  requestedPages: number,
  request: ApiClient = apiRequest,
): Promise<Feed> {
  const first = await getPostsPage(1, request);
  const page = Math.min(Math.max(1, requestedPages), lastPageFor(first.total));

  const rest = await Promise.all(
    Array.from({ length: page - 1 }, (_, index) => getPostsPage(index + 2, request)),
  );
  const posts = [first, ...rest].flatMap((chunk) => chunk.posts);

  return { posts, total: first.total, page, hasMore: page < lastPageFor(first.total) };
}

export async function getPost(id: number, request: ApiClient = apiRequest): Promise<Post> {
  const { data } = await request(`/posts/${id}`, { schema: postSchema, tags: [`post:${id}`] });
  return data;
}
