import { createComment } from "@/lib/api/comments";
import { NotFoundError, UpstreamError } from "@/lib/api/errors";
import { getPost } from "@/lib/api/posts";
import { buildComment, buildPost } from "@/test/fixtures";

import { createCommentAction } from "./actions";

vi.mock("@/lib/api/comments", () => ({ createComment: vi.fn() }));
vi.mock("@/lib/api/posts", () => ({ getPost: vi.fn() }));

const input = { name: "Ann Lee", email: "ann@example.com", body: "Great post!" };

describe("createCommentAction", () => {
  beforeEach(() => {
    vi.mocked(getPost).mockResolvedValue(buildPost({ id: 3 }));
  });

  it("creates the comment for a valid request", async () => {
    const created = buildComment({ ...input, postId: 3, id: 501 });
    vi.mocked(createComment).mockResolvedValue(created);

    await expect(createCommentAction(3, input)).resolves.toEqual({
      status: "success",
      comment: created,
    });
    expect(createComment).toHaveBeenCalledWith(3, input);
  });

  it("trims input before sending it upstream", async () => {
    vi.mocked(createComment).mockResolvedValue(buildComment());

    await createCommentAction(3, {
      name: " Ann Lee ",
      email: " ann@example.com",
      body: "Great post! ",
    });

    expect(createComment).toHaveBeenCalledWith(3, input);
  });

  it.each([0, -1, 1.5, "abc", "01", null, undefined, {}])(
    "rejects invalid post id %j",
    async (postId) => {
      await expect(createCommentAction(postId, input)).resolves.toEqual({
        status: "error",
        message: "This post does not exist.",
      });
      expect(createComment).not.toHaveBeenCalled();
    },
  );

  it("returns field errors for invalid input without calling upstream", async () => {
    const result = await createCommentAction(3, { ...input, email: "nope" });

    expect(result).toEqual({
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: { email: "Enter a valid email address." },
    });
    expect(createComment).not.toHaveBeenCalled();
  });

  it("rejects comments for posts that do not exist upstream", async () => {
    vi.mocked(getPost).mockRejectedValue(new NotFoundError("Resource not found", "/posts/999"));

    await expect(createCommentAction(999, input)).resolves.toEqual({
      status: "error",
      message: "This post does not exist.",
    });
    expect(createComment).not.toHaveBeenCalled();
  });

  it("maps unexpected failures to a generic message and logs them", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(createComment).mockRejectedValue(new UpstreamError("boom", "/x", 500));

    await expect(createCommentAction(3, input)).resolves.toEqual({
      status: "error",
      message: "Could not send your comment. Please try again.",
    });
    expect(consoleError).toHaveBeenCalledOnce();
  });
});
