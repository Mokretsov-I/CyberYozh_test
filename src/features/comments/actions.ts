"use server";

import { createComment } from "@/lib/api/comments";
import { NotFoundError } from "@/lib/api/errors";
import { getPost } from "@/lib/api/posts";
import { type Comment } from "@/lib/api/schemas";
import { parsePostId } from "@/lib/routing/post-id";

import { commentInputSchema, toFieldErrors, type FieldErrors } from "./schema";

export type CreateCommentResult =
  | { status: "success"; comment: Comment }
  | { status: "error"; message: string; fieldErrors?: FieldErrors };

/**
 * Server Action behind the comment form (ADR-0006). Arguments come from the network,
 * so they are typed `unknown` and validated here. Expected failures are returned as
 * values; unexpected ones are logged and mapped to a generic message.
 */
export async function createCommentAction(
  postId: unknown,
  input: unknown,
): Promise<CreateCommentResult> {
  const id = parsePostId(typeof postId === "number" ? String(postId) : postId);
  if (id === null) {
    return { status: "error", message: "This post does not exist." };
  }

  const parsed = commentInputSchema.safeParse(input);
  if (!parsed.success) {
    return {
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: toFieldErrors(parsed.error),
    };
  }

  try {
    // The upstream accepts comments for any id; verify the post exists (cached GET).
    await getPost(id);
    const comment = await createComment(id, parsed.data);
    return { status: "success", comment };
  } catch (error) {
    if (error instanceof NotFoundError) {
      return { status: "error", message: "This post does not exist." };
    }
    console.error("[createCommentAction] failed to create comment", { postId: id, error });
    return { status: "error", message: "Could not send your comment. Please try again." };
  }
}
