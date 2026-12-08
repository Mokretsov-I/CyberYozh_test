import { type ComponentProps } from "react";

import { cn } from "@/lib/cn";

export function Card({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      className={cn("border-border bg-card rounded-xl border p-5 shadow-sm", className)}
      {...props}
    />
  );
}
