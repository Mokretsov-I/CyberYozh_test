import Link from "next/link";

import { Card } from "@/components/ui/card";
import { type Post } from "@/lib/api/schemas";
import { routes } from "@/lib/routing/routes";
import { capitalize, toSnippet } from "@/lib/text";

export function PostCard({ post }: { post: Post }) {
  return (
    <article className="h-full">
      <Card className="group hover:border-primary/50 relative flex h-full flex-col gap-3 transition-colors">
        <p className="text-muted-foreground font-mono text-xs">#{post.id}</p>
        <h2 className="text-lg leading-snug font-semibold">
          {/* The stretched link makes the whole card clickable with a single tab stop. */}
          <Link
            href={routes.post(post.id)}
            className="group-hover:underline after:absolute after:inset-0 after:rounded-xl"
          >
            {capitalize(post.title)}
          </Link>
        </h2>
        <p className="text-muted-foreground text-sm leading-relaxed">{toSnippet(post.body)}</p>
      </Card>
    </article>
  );
}
