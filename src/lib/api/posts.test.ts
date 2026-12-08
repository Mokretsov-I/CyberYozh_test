import { buildPost, buildPosts } from "@/test/fixtures";

import { type ApiClient, type RequestOptions } from "./client";
import { InvalidResponseError } from "./errors";
import { getFeed, getPost, getPostsPage } from "./posts";

/** Fake upstream with `total` posts that honours `_start` / `_limit`. */
function fakeUpstream(total: number) {
  const all = buildPosts(total);
  const calls: Array<{ path: string; query?: RequestOptions<unknown>["query"] }> = [];
  const request = vi.fn(async (path: string, options: RequestOptions<unknown>) => {
    calls.push({ path, query: options.query });
    const start = Number(options.query?._start ?? 0);
    const limit = Number(options.query?._limit ?? total);
    return {
      data: options.schema.parse(all.slice(start, start + limit)),
      headers: new Headers({ "x-total-count": String(total) }),
    };
  }) as unknown as ApiClient;
  return { request, calls };
}

describe("getPostsPage", () => {
  it("requests a 12-post window and reads the total from x-total-count", async () => {
    const { request, calls } = fakeUpstream(100);

    const page = await getPostsPage(2, request);

    expect(calls).toEqual([{ path: "/posts", query: { _start: 12, _limit: 12 } }]);
    expect(page.total).toBe(100);
    expect(page.posts.map((p) => p.id)).toEqual(Array.from({ length: 12 }, (_, i) => 13 + i));
  });

  it.each([[undefined], [""], ["abc"], ["-1"], ["1.5"]])(
    "fails loudly when x-total-count is %j",
    async (value) => {
      const headers = new Headers(value === undefined ? {} : { "x-total-count": value });
      const request = vi.fn(async () => ({ data: [], headers })) as unknown as ApiClient;

      await expect(getPostsPage(1, request)).rejects.toBeInstanceOf(InvalidResponseError);
    },
  );
});

describe("getFeed", () => {
  it("returns the first 12 posts for page 1", async () => {
    const { request, calls } = fakeUpstream(100);

    const feed = await getFeed(1, request);

    expect(feed).toMatchObject({ total: 100, page: 1, hasMore: true });
    expect(feed.posts).toHaveLength(12);
    expect(calls).toHaveLength(1);
  });

  it("loads pages 1..N in order, one request per page", async () => {
    const { request, calls } = fakeUpstream(100);

    const feed = await getFeed(3, request);

    expect(feed.posts.map((p) => p.id)).toEqual(Array.from({ length: 36 }, (_, i) => i + 1));
    expect(calls.map((c) => c.query?._start)).toEqual([0, 12, 24]);
  });

  it("clamps the requested pages to the last page and stops showing more", async () => {
    const { request, calls } = fakeUpstream(100);

    const feed = await getFeed(50, request);

    expect(feed).toMatchObject({ page: 9, hasMore: false });
    expect(feed.posts).toHaveLength(100);
    expect(calls).toHaveLength(9);
  });

  it("handles a total that fits into one page", async () => {
    const { request } = fakeUpstream(5);

    await expect(getFeed(3, request)).resolves.toMatchObject({ page: 1, hasMore: false });
  });
});

describe("getPost", () => {
  it("fetches a single post with a per-post cache tag", async () => {
    const post = buildPost({ id: 7 });
    const request = vi.fn(async (_path: string, options: RequestOptions<unknown>) => ({
      data: options.schema.parse(post),
      headers: new Headers(),
    })) as unknown as ApiClient;

    await expect(getPost(7, request)).resolves.toEqual(post);
    expect(request).toHaveBeenCalledWith("/posts/7", expect.objectContaining({ tags: ["post:7"] }));
  });
});
