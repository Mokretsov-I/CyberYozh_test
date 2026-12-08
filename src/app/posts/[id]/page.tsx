import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { loadPostOrNotFound } from "@/features/posts/load-post";
import { firstPagePostParams } from "@/features/posts/static-params";
import { routes } from "@/lib/routing/routes";
import { capitalize, toParagraphs, toSnippet } from "@/lib/text";

// Served at the public URL /post-{id} via a rewrite (ADR-0003).
export const revalidate = 3600;
export const dynamicParams = true;
export function generateStaticParams() {
  return firstPagePostParams();
}

export async function generateMetadata({ params }: PageProps<"/posts/[id]">): Promise<Metadata> {
  const { id } = await params;
  const post = await loadPostOrNotFound(id);
  return {
    title: capitalize(post.title),
    description: toSnippet(post.body, 160),
    alternates: { canonical: routes.post(post.id) },
    openGraph: { type: "article", url: routes.post(post.id) },
  };
}

export default async function PostPage({ params }: PageProps<"/posts/[id]">) {
  const { id } = await params;
  const post = await loadPostOrNotFound(id);

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <nav aria-label="Breadcrumb">
        <Link href={routes.home()} className="text-muted-foreground hover:text-foreground text-sm">
          ← All posts
        </Link>
      </nav>

      <header className="space-y-3">
        <p className="text-muted-foreground font-mono text-sm">Post #{post.id}</p>
        <h1 className="text-3xl leading-tight font-bold tracking-tight sm:text-4xl">
          {capitalize(post.title)}
        </h1>
      </header>

      <div className="space-y-4 text-lg leading-relaxed">
        {toParagraphs(post.body).map((paragraph, index) => (
          <p key={index}>{capitalize(paragraph)}</p>
        ))}
      </div>

      <Link href={routes.postComments(post.id)} className={buttonVariants({ size: "lg" })}>
        View comments
      </Link>
    </article>
  );
}
