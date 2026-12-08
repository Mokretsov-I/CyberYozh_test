import { render, screen } from "@testing-library/react";

import { linkStatus } from "@/test/next-link-mock";

import { ShowMoreLink } from "./show-more-link";

vi.mock("next/link", () => import("@/test/next-link-mock"));

describe("ShowMoreLink", () => {
  afterEach(() => {
    linkStatus.pending = false;
  });

  it("links to the next page without scrolling and without adding history entries", () => {
    render(<ShowMoreLink nextPage={2} />);

    const link = screen.getByRole("link", { name: "Show More" });
    expect(link).toHaveAttribute("href", "/?page=2");
    expect(link).toHaveAttribute("data-scroll", "false");
    expect(link).toHaveAttribute("data-replace", "true");
  });

  it("shows a busy state while the navigation is pending", () => {
    linkStatus.pending = true;
    render(<ShowMoreLink nextPage={3} />);

    const link = screen.getByRole("link", { name: "Loading…" });
    expect(link.querySelector("[aria-busy='true']")).not.toBeNull();
  });
});
