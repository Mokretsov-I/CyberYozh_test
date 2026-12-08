import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { CommentsSection } from "@/features/comments/comments-section";
import { loadPostOrNotFound } from "@/features/posts/load-post";
import { firstPagePostParams } from "@/features/posts/static-params";
import { getPostComments } from "@/lib/api/comments";
import { parsePostId } from "@/lib/routing/post-id";
import { routes } from "@/lib/routing/routes";
import { capitalize } from "@/lib/text";

// Served at the public URL /post-{id}-comments via a rewrite (ADR-0003).
export const revalidate = 3600;
export const dynamicParams = true;

export function generateStaticParams() {
  return firstPagePostParams();
}

export async function generateMetadata({
  params,
}: PageProps<"/posts/[id]/comments">): Promise<Metadata> {
  const { id } = await params;
  const post = await loadPostOrNotFound(id);
  return {
    title: `Comments: ${capitalize(post.title)}`,
    description: `Discussion of post #${post.id}.`,
    alternates: { canonical: routes.postComments(post.id) },
  };
}

export default async function PostCommentsPage({ params }: PageProps<"/posts/[id]/comments">) {
  const { id } = await params;
  const postId = parsePostId(id);
  if (postId === null) notFound();

  // Both requests run in parallel. The upstream returns `200 []` for comments of a
  // missing post, so the post request is the one that decides 404.
  const [post, comments] = await Promise.all([loadPostOrNotFound(id), getPostComments(postId)]);

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <nav aria-label="Breadcrumb">
        <Link
          href={routes.post(post.id)}
          className="text-muted-foreground hover:text-foreground text-sm"
        >
          ← Back to post
        </Link>
      </nav>

      <header className="space-y-2">
        <p className="text-muted-foreground font-mono text-sm">Post #{post.id}</p>
        <h1 className="text-2xl leading-tight font-bold tracking-tight sm:text-3xl">
          {capitalize(post.title)}
        </h1>
      </header>

      <CommentsSection postId={post.id} initialComments={comments} />
    </div>
  );
}
