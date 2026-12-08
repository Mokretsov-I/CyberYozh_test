import { type ComponentProps } from "react";

import { cn } from "@/lib/cn";

const base =
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-colors " +
  "disabled:pointer-events-none disabled:opacity-60 aria-busy:cursor-progress";

const variants = {
  primary: "bg-primary text-primary-foreground hover:bg-primary/90 shadow-sm",
  outline: "border border-border bg-card hover:bg-muted",
  ghost: "hover:bg-muted",
} as const;

const sizes = {
  md: "h-10 px-4",
  lg: "h-11 px-6 text-base",
} as const;

export type ButtonVariantProps = {
  variant?: keyof typeof variants;
  size?: keyof typeof sizes;
};

/** Class names for anything that should look like a button (e.g. `<Link>`). */
export function buttonVariants({
  variant = "primary",
  size = "md",
}: ButtonVariantProps = {}): string {
  return cn(base, variants[variant], sizes[size]);
}

export function Button({
  className,
  variant,
  size,
  type = "button",
  ...props
}: ComponentProps<"button"> & ButtonVariantProps) {
  return (
    <button type={type} className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
