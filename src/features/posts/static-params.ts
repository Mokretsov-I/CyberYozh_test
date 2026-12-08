import "server-only";

import { getPostsPage } from "@/lib/api/posts";

/** Prerenders the posts of the first feed page at build time; the rest use on-demand ISR (ADR-0004). */
export async function firstPagePostParams(): Promise<{ id: string }[]> {
  const { posts } = await getPostsPage(1);
  return posts.map((post) => ({ id: String(post.id) }));
}
