import { render, screen } from "@testing-library/react";

import { buildPost } from "@/test/fixtures";

import { PostCard } from "./post-card";

vi.mock("next/link", () => import("@/test/next-link-mock"));

describe("PostCard", () => {
  it("links the capitalized title to the public post URL and shows a snippet", () => {
    const body = "word ".repeat(60).trim();
    render(<PostCard post={buildPost({ id: 42, title: "hello world", body })} />);

    expect(screen.getByRole("link", { name: "Hello world" })).toHaveAttribute("href", "/post-42");
    const snippet = screen.getByText(/^word word/);
    expect(snippet.textContent!.endsWith("…")).toBe(true);
    expect(snippet.textContent!.length).toBeLessThan(body.length);
  });
});
