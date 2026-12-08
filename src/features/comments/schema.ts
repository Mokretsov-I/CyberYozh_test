import { z } from "zod";

/** Shared by the client form (instant feedback) and the Server Action (authoritative). */
export const commentInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(100, "Name must be at most 100 characters."),
  email: z
    .string()
    .trim()
    .max(254, "Email must be at most 254 characters.")
    .pipe(z.email("Enter a valid email address.")),
  body: z
    .string()
    .trim()
    .min(5, "Comment must be at least 5 characters.")
    .max(2000, "Comment must be at most 2000 characters."),
});

export type CommentInput = z.infer<typeof commentInputSchema>;
export type CommentField = keyof CommentInput;
export type FieldErrors = Partial<Record<CommentField, string>>;

export const EMPTY_COMMENT_INPUT: CommentInput = { name: "", email: "", body: "" };

/** Keeps the first message per field — one actionable hint at a time. */
export function toFieldErrors(error: z.ZodError): FieldErrors {
  const fieldErrors: FieldErrors = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if ((field === "name" || field === "email" || field === "body") && !fieldErrors[field]) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}
