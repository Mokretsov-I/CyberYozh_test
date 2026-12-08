type ClassValue = string | false | null | undefined;

/** Joins truthy class names. Tailwind classes in this project never conflict by design. */
export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(" ");
}
