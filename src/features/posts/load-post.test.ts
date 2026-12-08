import { notFound } from "next/navigation";

import { NotFoundError, UpstreamError } from "@/lib/api/errors";
import { getPost } from "@/lib/api/posts";
import { buildPost } from "@/test/fixtures";

import { loadPostOrNotFound } from "./load-post";

vi.mock("@/lib/api/posts", () => ({ getPost: vi.fn() }));
vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

describe("loadPostOrNotFound", () => {
  beforeEach(() => {
    vi.mocked(notFound).mockImplementation(() => {
      throw new Error("NEXT_NOT_FOUND");
    });
  });

  it("returns the post for a valid id", async () => {
    const post = buildPost({ id: 5 });
    vi.mocked(getPost).mockResolvedValue(post);

    await expect(loadPostOrNotFound("5")).resolves.toBe(post);
    expect(getPost).toHaveBeenCalledWith(5);
  });

  it.each(["abc", "0", "01"])(
    "renders 404 for malformed id %s without calling upstream",
    async (id) => {
      await expect(loadPostOrNotFound(id)).rejects.toThrow("NEXT_NOT_FOUND");
      expect(getPost).not.toHaveBeenCalled();
    },
  );

  it("renders 404 when the upstream has no such post", async () => {
    vi.mocked(getPost).mockRejectedValue(new NotFoundError("Resource not found", "/posts/999"));

    await expect(loadPostOrNotFound("999")).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("propagates other upstream errors to the error boundary", async () => {
    const failure = new UpstreamError("Upstream responded with 500", "/posts/7", 500);
    vi.mocked(getPost).mockRejectedValue(failure);

    await expect(loadPostOrNotFound("7")).rejects.toBe(failure);
  });
});
