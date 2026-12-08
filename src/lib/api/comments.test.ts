import { buildComment, jsonResponse } from "@/test/fixtures";

import { createApiClient } from "./client";
import { createComment, getPostComments } from "./comments";

function clientReturning(response: Response) {
  const fetchMock = vi.fn<typeof fetch>().mockResolvedValue(response);
  return { request: createApiClient({ baseUrl: "https://api.test", fetch: fetchMock }), fetchMock };
}

describe("getPostComments", () => {
  it("returns validated comments", async () => {
    const comments = [buildComment({ id: 1 }), buildComment({ id: 2 })];
    const { request, fetchMock } = clientReturning(jsonResponse(comments));

    await expect(getPostComments(1, request)).resolves.toEqual(comments);
    expect(fetchMock.mock.calls[0]![0]).toBe("https://api.test/posts/1/comments");
  });
});

describe("createComment", () => {
  it("posts the comment and coerces the string postId returned by JSONPlaceholder", async () => {
    // Real upstream response shape: postId echoed from the URL as a string, id always 501.
    const { request, fetchMock } = clientReturning(
      jsonResponse(
        { name: "Ann", email: "ann@example.com", body: "Hello there", postId: "3", id: 501 },
        { status: 201 },
      ),
    );

    const created = await createComment(
      3,
      { name: "Ann", email: "ann@example.com", body: "Hello there" },
      request,
    );

    expect(created).toEqual({
      name: "Ann",
      email: "ann@example.com",
      body: "Hello there",
      postId: 3,
      id: 501,
    });
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe("https://api.test/posts/3/comments");
    expect(JSON.parse(init!.body as string)).toEqual({
      name: "Ann",
      email: "ann@example.com",
      body: "Hello there",
      postId: 3,
    });
  });
});
