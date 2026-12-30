import type React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

jest.mock("next/navigation", () => ({
  useRouter: jest.fn(),
}));

import { useRouter } from "next/navigation";
import { SearchBar } from "@/components/search-bar";

const mockPush = jest.fn();

function setup(props: React.ComponentProps<typeof SearchBar> = {}) {
  (useRouter as jest.Mock).mockReturnValue({ push: mockPush });
  return render(<SearchBar {...props} />);
}

beforeEach(() => {
  jest.clearAllMocks();
});

// ─── Initial render ────────────────────────────────────────────────────────────

describe("SearchBar — initial render", () => {
  it("renders the search input", () => {
    setup();
    expect(
      screen.getByPlaceholderText(/search events & churches/i)
    ).toBeInTheDocument();
  });

  it("renders the search submit button", () => {
    setup();
    expect(
      screen.getByRole("button", { name: /^search$/i })
    ).toBeInTheDocument();
  });

  it("pre-fills query from initialQuery prop", () => {
    setup({ initialQuery: "grace" });
    expect(screen.getByDisplayValue("grace")).toBeInTheDocument();
  });

  it("does not show dropdown before interaction", () => {
    setup();
    expect(screen.queryByText("When")).not.toBeInTheDocument();
  });

  it("does not show clear button when no query or filters", () => {
    setup();
    expect(
      screen.queryByRole("button", { name: /clear search/i })
    ).not.toBeInTheDocument();
  });

  it("shows clear button when initialQuery is provided", () => {
    setup({ initialQuery: "worship" });
    expect(
      screen.getByRole("button", { name: /clear search/i })
    ).toBeInTheDocument();
  });

  it("shows clear button when an initial filter is active", () => {
    setup({ initialWhen: "today" });
    expect(
      screen.getByRole("button", { name: /clear search/i })
    ).toBeInTheDocument();
  });
});

// ─── Active filter pills ────────────────────────────────────────────────────────

describe("SearchBar — active filter pills", () => {
  it("shows a when pill for initialWhen", () => {
    setup({ initialWhen: "today" });
    expect(screen.getByText("Today")).toBeInTheDocument();
  });

  it("shows a category pill for initialCategory", () => {
    setup({ initialCategory: "BIBLE_STUDY" });
    expect(screen.getByText("Bible Study")).toBeInTheDocument();
  });

  it('shows a type pill for initialType when not "all"', () => {
    setup({ initialType: "events" });
    expect(screen.getByText("Events only")).toBeInTheDocument();
  });

  it('does not show a type pill when initialType is "all"', () => {
    setup({ initialType: "all" });
    expect(screen.queryByText("All")).not.toBeInTheDocument();
  });

  it("removes the when pill and navigates on its X button click", async () => {
    setup({ initialWhen: "tomorrow" });
    await userEvent.click(
      screen.getByRole("button", { name: /remove tomorrow filter/i })
    );
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("removes the category pill and navigates on its X button click", async () => {
    setup({ initialCategory: "CAMP" });
    await userEvent.click(
      screen.getByRole("button", { name: /remove camp filter/i })
    );
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("removes the type pill and navigates on its X button click", async () => {
    setup({ initialType: "churches" });
    await userEvent.click(
      screen.getByRole("button", { name: /remove churches only filter/i })
    );
    expect(mockPush).toHaveBeenCalledWith("/");
  });
});

// ─── Dropdown ──────────────────────────────────────────────────────────────────

describe("SearchBar — dropdown", () => {
  it("opens when the input is focused", async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    expect(screen.getByText("When")).toBeInTheDocument();
    expect(screen.getByText("Category")).toBeInTheDocument();
    expect(screen.getByText("Type")).toBeInTheDocument();
  });

  it("shows all when options in dropdown", async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    expect(screen.getByRole("radio", { name: "Today" })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Tomorrow" })).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "This Weekend" })
    ).toBeInTheDocument();
  });

  it("shows all category options in dropdown", async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    expect(
      screen.getByRole("radio", { name: "Youth Meeting" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Bible Study" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("radio", { name: "Servants Meeting" })
    ).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Camp" })).toBeInTheDocument();
  });

  it("closes on Escape key", async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    expect(screen.getByText("When")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByText("When")).not.toBeInTheDocument()
    );
  });

  it("closes when pressing outside", async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    expect(screen.getByText("When")).toBeInTheDocument();
    await userEvent.click(document.body);
    await waitFor(() =>
      expect(screen.queryByText("When")).not.toBeInTheDocument()
    );
  });

  it("stays open when the input is pressed again", async () => {
    setup();
    const input = screen.getByPlaceholderText(/search events/i);
    await userEvent.click(input);
    await userEvent.click(input);
    expect(screen.getByText("When")).toBeInTheDocument();
  });

  it("keeps focus in the input when it opens", async () => {
    setup();
    const input = screen.getByPlaceholderText(/search events/i);
    await userEvent.click(input);
    expect(input).toHaveFocus();
  });

  it("closes on submit", async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    await waitFor(() =>
      expect(screen.queryByText("When")).not.toBeInTheDocument()
    );
  });
});

// ─── Search submission ─────────────────────────────────────────────────────────

describe("SearchBar — search submission", () => {
  it("navigates with query on submit", async () => {
    setup();
    await userEvent.type(
      screen.getByPlaceholderText(/search events/i),
      "worship"
    );
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mockPush).toHaveBeenCalledWith("/?q=worship");
  });

  it("navigates to / on empty submit", async () => {
    setup();
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("trims whitespace from query before navigating", async () => {
    setup();
    await userEvent.type(
      screen.getByPlaceholderText(/search events/i),
      "  grace  "
    );
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mockPush).toHaveBeenCalledWith("/?q=grace");
  });
});

// ─── Clear ─────────────────────────────────────────────────────────────────────

describe("SearchBar — clear", () => {
  it("resets all state and navigates to / on clear", async () => {
    setup({
      initialQuery: "grace",
      initialWhen: "today",
      initialCategory: "BIBLE_STUDY",
    });
    await userEvent.click(
      screen.getByRole("button", { name: /clear search/i })
    );
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("hides the clear button after clearing", async () => {
    setup({ initialQuery: "grace" });
    await userEvent.click(
      screen.getByRole("button", { name: /clear search/i })
    );
    expect(
      screen.queryByRole("button", { name: /clear search/i })
    ).not.toBeInTheDocument();
  });
});

// ─── When filter ───────────────────────────────────────────────────────────────

describe("SearchBar — when filter", () => {
  it('selects "today" and navigates', async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    await userEvent.click(screen.getByRole("radio", { name: "Today" }));
    expect(mockPush).toHaveBeenCalledWith("/?when=today");
  });

  it('selects "tomorrow" and navigates', async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    await userEvent.click(screen.getByRole("radio", { name: "Tomorrow" }));
    expect(mockPush).toHaveBeenCalledWith("/?when=tomorrow");
  });

  it('selects "weekend" and navigates', async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    await userEvent.click(screen.getByRole("radio", { name: "This Weekend" }));
    expect(mockPush).toHaveBeenCalledWith("/?when=weekend");
  });

  it("deselects the active when filter when clicking it again", async () => {
    setup({ initialWhen: "today" });
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    await userEvent.click(screen.getByRole("radio", { name: "Today" }));
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("marks the selected when chip as on", async () => {
    setup({ initialWhen: "tomorrow" });
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    const chip = screen.getByRole("radio", { name: "Tomorrow" });
    expect(chip).toHaveAttribute("data-state", "on");
  });
});

// ─── Category filter ───────────────────────────────────────────────────────────

describe("SearchBar — category filter", () => {
  it("selects a category and navigates", async () => {
    setup();
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    await userEvent.click(screen.getByRole("radio", { name: "Youth Meeting" }));
    expect(mockPush).toHaveBeenCalledWith("/?category=YOUTH_MEETING");
  });

  it("deselects the active category when clicking it again", async () => {
    setup({ initialCategory: "SERVANTS_MEETING" });
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    await userEvent.click(
      screen.getByRole("radio", { name: "Servants Meeting" })
    );
    expect(mockPush).toHaveBeenCalledWith("/");
  });

  it("marks the selected category chip as on, in its Category colour", async () => {
    setup({ initialCategory: "YOUTH_MEETING" });
    await userEvent.click(screen.getByPlaceholderText(/search events/i));
    const chip = screen.getByRole("radio", { name: "Youth Meeting" });
    expect(chip).toHaveAttribute("data-state", "on");
    expect(chip).toHaveClass("tone-blue");
  });
});

// ─── Combined filters ──────────────────────────────────────────────────────────

describe("SearchBar — combined filters", () => {
  it("builds URL with query + when + category", async () => {
    setup({
      initialQuery: "grace",
      initialWhen: "today",
      initialCategory: "CAMP",
    });
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mockPush).toHaveBeenCalledWith("/?q=grace&category=CAMP&when=today");
  });

  it("builds URL with query + type", async () => {
    setup({ initialQuery: "grace", initialType: "events" });
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mockPush).toHaveBeenCalledWith("/?q=grace&type=events");
  });

  it("omits type=all from URL", async () => {
    setup({ initialQuery: "test", initialType: "all" });
    await userEvent.click(screen.getByRole("button", { name: /^search$/i }));
    expect(mockPush).toHaveBeenCalledWith("/?q=test");
  });
});

// ─── After a search ────────────────────────────────────────────────────────────

describe("SearchBar — after a search", () => {
  it("shows the filters again when the search box, still focused, is tapped", async () => {
    setup();
    const input = screen.getByPlaceholderText(/search events & churches/i);
    await userEvent.type(input, "grace{Enter}");
    await waitFor(() =>
      expect(screen.queryByText("When")).not.toBeInTheDocument()
    );
    expect(input).toHaveFocus();
    await userEvent.click(input);
    expect(await screen.findByText("When")).toBeInTheDocument();
  });
});
