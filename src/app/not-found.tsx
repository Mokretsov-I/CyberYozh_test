import type { Metadata } from "next";
import Link from "next/link";

import { buttonVariants } from "@/components/ui/button";
import { routes } from "@/lib/routing/routes";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <div className="mx-auto max-w-md space-y-4 py-16 text-center">
      <p className="text-primary font-mono text-sm font-semibold">404</p>
      <h1 className="text-3xl font-bold tracking-tight">Page not found</h1>
      <p className="text-muted-foreground">
        The post you are looking for does not exist or the address is mistyped.
      </p>
      <Link href={routes.home()} className={buttonVariants()}>
        Back to all posts
      </Link>
    </div>
  );
}
