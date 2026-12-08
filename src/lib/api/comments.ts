import "server-only";

import { apiRequest, type ApiClient } from "./client";
import { commentListSchema, createdCommentSchema, type Comment } from "./schemas";

export type NewComment = {
  name: string;
  email: string;
  body: string;
};

export async function getPostComments(
  postId: number,
  request: ApiClient = apiRequest,
): Promise<Comment[]> {
  const { data } = await request(`/posts/${postId}/comments`, {
    schema: commentListSchema,
    tags: [`comments:${postId}`],
  });
  return data;
}

/**
 * Creates a comment. JSONPlaceholder fakes the write: it is not persisted and the
 * returned id is always 501 — callers must not use it as a unique key (ADR-0006).
 */
export async function createComment(
  postId: number,
  input: NewComment,
  request: ApiClient = apiRequest,
): Promise<Comment> {
  const { data } = await request(`/posts/${postId}/comments`, {
    method: "POST",
    schema: createdCommentSchema,
    body: { ...input, postId },
  });
  return data;
}
