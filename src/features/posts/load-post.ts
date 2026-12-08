import "server-only";

import { notFound } from "next/navigation";
import { cache } from "react";

import { NotFoundError } from "@/lib/api/errors";
import { getPost } from "@/lib/api/posts";
import { type Post } from "@/lib/api/schemas";
import { parsePostId } from "@/lib/routing/post-id";

/**
 * Resolves the `[id]` route param to a post or triggers the 404 page.
 * Wrapped in `cache` so `generateMetadata` and the page share one call per request.
 */
export const loadPostOrNotFound = cache(async (rawId: string): Promise<Post> => {
  const id = parsePostId(rawId);
  if (id === null) notFound();
  try {
    return await getPost(id);
  } catch (error) {
    if (error instanceof NotFoundError) notFound();
    throw error;
  }
});
