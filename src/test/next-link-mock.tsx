import { type AnchorHTMLAttributes, type ReactNode } from "react";

/**
 * Minimal stand-in for `next/link` in jsdom (the real one needs a mounted App Router).
 * Usage: `vi.mock("next/link", () => import("@/test/next-link-mock"))`.
 */
export const linkStatus = { pending: false };

export function useLinkStatus() {
  return linkStatus;
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  children: ReactNode;
  scroll?: boolean;
  replace?: boolean;
  prefetch?: boolean | null;
};

export default function Link({ href, children, scroll, replace, prefetch, ...rest }: LinkProps) {
  return (
    <a
      href={href}
      data-scroll={String(scroll ?? true)}
      data-replace={String(replace ?? false)}
      data-prefetch={String(prefetch ?? "auto")}
      {...rest}
    >
      {children}
    </a>
  );
}
