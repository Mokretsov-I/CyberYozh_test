import type { MetadataRoute } from "next";

import { getFeed } from "@/lib/api/posts";
import { env } from "@/lib/env";
import { MAX_PAGES } from "@/lib/pagination";
import { routes } from "@/lib/routing/routes";

export const revalidate = 3600;

/** Lists canonical public URLs only (never the internal /posts/... routes). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { posts } = await getFeed(MAX_PAGES);
  const url = (path: string) => `${env.SITE_URL}${path}`;

  return [
    { url: url(routes.home()), changeFrequency: "daily", priority: 1 },
    ...posts.flatMap((post) => [
      { url: url(routes.post(post.id)), changeFrequency: "weekly" as const, priority: 0.8 },
      { url: url(routes.postComments(post.id)), changeFrequency: "daily" as const, priority: 0.5 },
    ]),
  ];
}
