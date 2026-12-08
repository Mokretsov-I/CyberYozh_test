import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { buildComment } from "@/test/fixtures";

import { createCommentAction, type CreateCommentResult } from "./actions";
import { CommentsSection } from "./comments-section";

vi.mock("./actions", () => ({ createCommentAction: vi.fn() }));

const input = { name: "Ann Lee", email: "ann@example.com", body: "Great post, thanks!" };

/** Mirrors the real upstream: every created comment gets id 501. */
function upstreamCreated(values: typeof input) {
  return { status: "success", comment: buildComment({ ...values, postId: 1, id: 501 }) } as const;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

function renderSection(initialComments = [buildComment({ id: 1, name: "first commenter" })]) {
  const user = userEvent.setup();
  render(<CommentsSection postId={1} initialComments={initialComments} />);
  const fields = {
    name: screen.getByLabelText("Name"),
    email: screen.getByLabelText("Email"),
    body: screen.getByLabelText("Comment"),
  };
  const submit = screen.getByRole("button", { name: "Post comment" });

  async function fill(values: Partial<typeof input> = input) {
    for (const [key, value] of Object.entries(values) as Array<[keyof typeof input, string]>) {
      await user.clear(fields[key]);
      if (value) await user.type(fields[key], value);
    }
  }
  return { user, fields, submit, fill };
}

const commentList = () => screen.getByRole("list", { name: "Comments" });

describe("CommentsSection", () => {
  it("renders server comments with a total count", () => {
    renderSection([buildComment({ id: 1, name: "alpha" }), buildComment({ id: 2, name: "beta" })]);

    expect(screen.getByRole("heading", { name: "Comments (2)" })).toBeInTheDocument();
    expect(within(commentList()).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Alpha" })).toBeInTheDocument();
  });

  it("shows an empty state when there are no comments", () => {
    renderSection([]);

    expect(screen.getByText("No comments yet. Be the first to comment.")).toBeInTheDocument();
  });

  it("validates on the client without calling the server", async () => {
    const { user, fields, submit, fill } = renderSection();
    await fill({ name: "A", email: "bad", body: "" });

    await user.click(submit);

    expect(await screen.findByText("Name must be at least 2 characters.")).toBeInTheDocument();
    expect(screen.getByText("Enter a valid email address.")).toBeInTheDocument();
    expect(screen.getByText("Comment must be at least 5 characters.")).toBeInTheDocument();
    expect(fields.email).toHaveAttribute("aria-invalid", "true");
    expect(fields.email).toHaveAccessibleDescription("Enter a valid email address.");
    // Values survive React's automatic form reset.
    expect(fields.name).toHaveValue("A");
    expect(fields.email).toHaveValue("bad");
    // Focus moves to the first invalid field.
    await waitFor(() => expect(fields.name).toHaveFocus());
    expect(createCommentAction).not.toHaveBeenCalled();
  });

  it("shows the comment optimistically, then confirms it and clears the form", async () => {
    const pending = deferred<CreateCommentResult>();
    vi.mocked(createCommentAction).mockReturnValue(pending.promise);
    const { user, fields, fill } = renderSection();
    await fill();

    await user.click(screen.getByRole("button", { name: "Post comment" }));

    // Optimistic entry while the request is in flight.
    expect(await screen.findByText("Sending…", { selector: "p" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sending…" })).toBeDisabled();
    // Typing is blocked while sending, so the automatic form reset cannot wipe new input.
    expect(fields.body).toBeDisabled();
    expect(within(commentList()).getByText(input.body)).toBeInTheDocument();
    expect(createCommentAction).toHaveBeenCalledWith(1, input);

    pending.resolve(upstreamCreated(input));

    const status = await screen.findByText("Your comment was added.");
    // Focus is not lost to <body> after the disabled button re-enables.
    await waitFor(() => expect(status.parentElement).toHaveFocus());
    expect(screen.queryByText("Sending…", { selector: "p" })).not.toBeInTheDocument();
    expect(within(commentList()).getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByRole("heading", { name: "Comments (2)" })).toBeInTheDocument();
    expect(fields.name).toHaveValue("");
    expect(fields.email).toHaveValue("");
    expect(fields.body).toHaveValue("");
  });

  it("keeps entered values and rolls back the optimistic entry on a server error", async () => {
    vi.mocked(createCommentAction).mockResolvedValue({
      status: "error",
      message: "Could not send your comment. Please try again.",
    });
    const { user, fields, submit, fill } = renderSection();
    await fill();

    await user.click(submit);

    expect(
      await screen.findByText("Could not send your comment. Please try again."),
    ).toBeInTheDocument();
    expect(within(commentList()).getAllByRole("listitem")).toHaveLength(1);
    expect(fields.name).toHaveValue(input.name);
    expect(fields.email).toHaveValue(input.email);
    expect(fields.body).toHaveValue(input.body);
  });

  it("shows server-side field errors", async () => {
    vi.mocked(createCommentAction).mockResolvedValue({
      status: "error",
      message: "Please fix the highlighted fields.",
      fieldErrors: { email: "Enter a valid email address." },
    });
    const { user, fields, submit, fill } = renderSection();
    await fill();

    await user.click(submit);

    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    await waitFor(() => expect(fields.email).toHaveFocus());
  });

  it("handles a failure to reach the Server Action", async () => {
    vi.mocked(createCommentAction).mockRejectedValue(new TypeError("Failed to fetch"));
    const { user, submit, fill } = renderSection();
    await fill();

    await user.click(submit);

    expect(
      await screen.findByText("Could not reach the server. Please try again."),
    ).toBeInTheDocument();
  });

  it("keeps every added comment although the upstream returns the same id (501)", async () => {
    vi.mocked(createCommentAction).mockImplementation(async (_postId, values) =>
      upstreamCreated(values as typeof input),
    );
    const { user, submit, fill } = renderSection([]);

    await fill({ ...input, body: "First new comment" });
    await user.click(submit);
    await screen.findByText("Your comment was added.");

    await fill({ ...input, body: "Second new comment" });
    await user.click(submit);

    await waitFor(() => expect(within(commentList()).getAllByRole("listitem")).toHaveLength(2));
    expect(screen.getByText("First new comment")).toBeInTheDocument();
    expect(screen.getByText("Second new comment")).toBeInTheDocument();
  });
});
