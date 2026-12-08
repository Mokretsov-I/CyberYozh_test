import { z } from "zod";

const id = z.number().int().positive();

export const postSchema = z.object({
  userId: id,
  id,
  title: z.string(),
  body: z.string(),
});

export const postListSchema = z.array(postSchema);

export const commentSchema = z.object({
  postId: id,
  id,
  name: z.string(),
  email: z.string(),
  body: z.string(),
});

export const commentListSchema = z.array(commentSchema);

/**
 * Response of `POST /posts/{id}/comments`. JSONPlaceholder echoes `postId` from the URL
 * as a string ("1") and always returns `id: 501`, hence the coercion.
 */
export const createdCommentSchema = commentSchema.extend({
  postId: z.coerce.number().pipe(id),
});

export type Post = z.infer<typeof postSchema>;
export type Comment = z.infer<typeof commentSchema>;
