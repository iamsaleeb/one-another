import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

import { useRouter } from "next/navigation";
import { SearchBar } from "@/components/search-bar";
import type { SearchParams } from "@/lib/validations/search";

const mockPush = jest.fn();
const none: SearchParams = { type: "all", following: false };

function setup(params: Partial<SearchParams> = {}) {
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  return render(<SearchBar params={{ ...none, ...params }} />);
}

const input = () => screen.getByPlaceholderText(/search events & churches/i);

beforeEach(() => {
  jest.clearAllMocks();
});

describe("SearchBar", () => {
  it("renders the input and the search button", () => {
    setup();
    expect(input()).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /^search$/i })
    ).toBeInTheDocument();
  });

  it("pre-fills the words searched for", () => {
    setup({ q: "grace" });
    expect(screen.getByDisplayValue("grace")).toBeInTheDocument();
  });

  it("shows no clear button until there are words", () => {
    setup({ when: "today" });
    expect(
      screen.queryByRole("button", { name: /clear search/i })
    ).not.toBeInTheDocument();
  });

  it("searches for the trimmed words", async () => {
    setup();
    await userEvent.type(input(), "  worship  {Enter}");
    expect(mockPush).toHaveBeenCalledWith("/?q=worship");
  });

  it("keeps the chips' filters when searching", async () => {
    setup({ when: "today", category: "LITURGY", following: true });
    await userEvent.type(input(), "grace{Enter}");
    expect(mockPush).toHaveBeenCalledWith(
      "/?q=grace&category=LITURGY&when=today&following=1"
    );
  });

  it("goes to / on an empty search", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("clears the words but keeps the filters", async () => {
    setup({ q: "grace", type: "churches", when: "weekend" });
    await userEvent.click(
      screen.getByRole("button", { name: /clear search/i })
    );
    expect(input()).toHaveValue("");
    expect(mockPush).toHaveBeenCalledWith("/?when=weekend");
  });

  it("follows the URL when it changes", () => {
    const { rerender } = setup({ q: "grace" });
    rerender(<SearchBar params={{ ...none, q: "hope" }} />);
    expect(input()).toHaveValue("hope");
  });

  it("tells the server the browser's timezone", () => {
    setup();
    expect(document.cookie).toMatch(/tz=/);
  });
});
