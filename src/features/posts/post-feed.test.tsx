import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { hydrateRoot } from "react-dom/client";
import { renderToString } from "react-dom/server";

import { buildPosts } from "@/test/fixtures";

import { PostFeed } from "./post-feed";

vi.mock("next/link", () => import("@/test/next-link-mock"));

const ROW_HEIGHT = 200;

/** jsdom has no layout engine: provide the browser APIs the windowed grid relies on. */
function stubBrowserLayout({ wide = true } = {}) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn((query: string) => ({
      matches: wide,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
  // Rows (`data-index`) measure 200px high (the virtualizer reads offsetHeight).
  vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (
    this: HTMLElement,
  ) {
    return this.hasAttribute("data-index") ? ROW_HEIGHT : 0;
  });
  // The document is tall enough to scroll (jsdom reports 0, which clamps every offset).
  vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(10_000);
  const scrollTo = vi.fn();
  vi.stubGlobal("scrollTo", scrollTo);
  /** Calls that actually moved the page (the virtualizer may also issue top: 0 corrections). */
  const scrolledTo = () =>
    scrollTo.mock.calls
      .map(([options]) => (options as ScrollToOptions).top ?? 0)
      .filter((top) => top > 0);
  return { scrollTo, scrolledTo };
}

describe("PostFeed", () => {
  beforeEach(() => {
    window.history.replaceState(null, "");
  });

  it("server-renders the complete list with list semantics (no-JS, SEO)", () => {
    const html = renderToString(<PostFeed posts={buildPosts(30)} />);
    const container = document.createElement("div");
    container.innerHTML = html;

    const list = within(container).getByRole("list", { name: "Posts" });
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(30);
    expect(items[0]).toHaveAttribute("aria-posinset", "1");
    expect(items[29]).toHaveAttribute("aria-posinset", "30");
    expect(items.every((item) => item.getAttribute("aria-setsize") === "30")).toBe(true);
  });

  it("hydrates the server markup without mismatches, then switches to the windowed grid", async () => {
    stubBrowserLayout();
    const posts = buildPosts(24);
    const container = document.createElement("div");
    container.innerHTML = renderToString(<PostFeed posts={posts} />);
    document.body.append(container);
    const onRecoverableError = vi.fn();
    const consoleError = vi.spyOn(console, "error");

    await act(async () => {
      hydrateRoot(container, <PostFeed posts={posts} />, { onRecoverableError });
    });

    expect(onRecoverableError).not.toHaveBeenCalled();
    expect(consoleError).not.toHaveBeenCalled();
    // Windowed mode renders rows (role="presentation") inside the same list.
    const list = within(container).getByRole("list", { name: "Posts" });
    expect(list.querySelector('[role="presentation"]')).not.toBeNull();
    container.remove();
  });

  it("stores the clicked post as the scroll anchor of the current history entry", async () => {
    stubBrowserLayout();
    window.history.replaceState({ __NA: true }, "");
    const user = userEvent.setup();
    render(<PostFeed posts={buildPosts(12)} />);

    const link = screen.getByRole("link", { name: "Post 3" });
    link.addEventListener("click", (event) => event.preventDefault());
    await user.click(link);

    expect(window.history.state).toEqual({
      __NA: true, // Next's own keys are preserved
      feedAnchor: { postId: 3, align: "center" },
    });
  });

  it("restores the anchor from history on mount (Back / reload)", async () => {
    const { scrolledTo } = stubBrowserLayout();
    window.history.replaceState({ feedAnchor: { postId: 10, align: "center" } }, "");

    render(<PostFeed posts={buildPosts(24)} />);

    // Post 10 is in row 3 (3 columns): it must be scrolled towards the middle of the viewport.
    await waitFor(() => expect(scrolledTo().length).toBeGreaterThan(0));
    const rowStart = 3 * ROW_HEIGHT;
    const expected = rowStart - window.innerHeight / 2 + ROW_HEIGHT / 2;
    expect(scrolledTo().at(-1)).toBeCloseTo(expected, 0);
  });

  it("ignores a malformed anchor", async () => {
    const { scrolledTo } = stubBrowserLayout();
    window.history.replaceState({ feedAnchor: { postId: "10" } }, "");

    render(<PostFeed posts={buildPosts(24)} />);
    await new Promise((resolve) => requestAnimationFrame(resolve));

    expect(scrolledTo()).toEqual([]);
  });
});
