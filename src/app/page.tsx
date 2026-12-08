import type { Metadata } from "next";

import { getFeed } from "@/lib/api/posts";
import { parsePageParam } from "@/lib/pagination";
import { SITE_NAME } from "@/lib/site";
import { PostFeed } from "@/features/posts/post-feed";
import { ShowMoreLink } from "@/features/posts/show-more-link";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} — latest posts` },
  // `?page=N` variants are the same document; never index them separately (ADR-0005).
  alternates: { canonical: "/" },
};

export default async function HomePage({ searchParams }: PageProps<"/">) {
  const { page } = await searchParams;
  const feed = await getFeed(parsePageParam(page));

  return (
    <div className="space-y-8">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Latest posts</h1>
        <p className="text-muted-foreground">Short reads from the JSONPlaceholder community.</p>
      </div>

      <PostFeed posts={feed.posts} />

      <div className="flex flex-col items-center gap-3">
        <p role="status" className="text-muted-foreground text-sm">
          Showing {feed.posts.length} of {feed.total} posts
        </p>
        {feed.hasMore && <ShowMoreLink nextPage={feed.page + 1} />}
      </div>
    </div>
  );
}
