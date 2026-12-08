"use client";

import Link, { useLinkStatus } from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { routes } from "@/lib/routing/routes";

/**
 * "Show More" is a real link to `/?page=N+1` (ADR-0005): it works without JavaScript,
 * survives reloads/Back navigation and is a soft navigation when JS is available.
 */
export function ShowMoreLink({ nextPage }: { nextPage: number }) {
  return (
    <Link
      href={routes.home(nextPage)}
      scroll={false}
      replace
      prefetch={false}
      className={buttonVariants({ variant: "outline", size: "lg" })}
    >
      <ShowMoreLabel />
    </Link>
  );
}

/** Must be rendered inside `<Link>` — `useLinkStatus` reads that link's pending state. */
function ShowMoreLabel() {
  const { pending } = useLinkStatus();
  return (
    <span aria-busy={pending || undefined} className="inline-flex items-center gap-2">
      {pending && (
        <span
          aria-hidden="true"
          className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
        />
      )}
      {pending ? "Loading…" : "Show More"}
    </span>
  );
}
