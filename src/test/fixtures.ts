import { type Comment, type Post } from "@/lib/api/schemas";

export function buildPost(overrides: Partial<Post> = {}): Post {
  return {
    userId: 1,
    id: 1,
    title: "sunt aut facere repellat",
    body: "quia et suscipit\nsuscipit recusandae consequuntur expedita",
    ...overrides,
  };
}

export function buildPosts(count: number, startId = 1): Post[] {
  return Array.from({ length: count }, (_, index) =>
    buildPost({ id: startId + index, title: `post ${startId + index}` }),
  );
}

export function buildComment(overrides: Partial<Comment> = {}): Comment {
  return {
    postId: 1,
    id: 1,
    name: "id labore ex et quam laborum",
    email: "eliseo@gardner.biz",
    body: "laudantium enim quasi est quidem magnam voluptate ipsam eos",
    ...overrides,
  };
}

export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    ...init,
    headers: { "Content-Type": "application/json", ...init.headers },
  });
}
