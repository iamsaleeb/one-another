import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { SearchFilters } from "@/components/search-filters";
import type { SearchParams } from "@/lib/validations/search";

const push = jest.fn();
jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

// Radix's menus need these, which jsdom doesn't have.
Element.prototype.scrollIntoView = jest.fn();
Element.prototype.hasPointerCapture = jest.fn(() => false);

const none: SearchParams = { type: "all", following: false };
const setup = (params: Partial<SearchParams> = {}, isAuthenticated = true) =>
  render(
    <SearchFilters
      params={{ ...none, ...params }}
      isAuthenticated={isAuthenticated}
    />
  );

beforeEach(() => jest.clearAllMocks());

it("offers a day, a Category and Following, with nothing chosen", () => {
  setup();
  expect(screen.getByRole("button", { name: "Any day" })).toHaveAttribute(
    "data-active",
    "false"
  );
  expect(screen.getByRole("button", { name: "Category" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Following" })).toHaveAttribute(
    "aria-pressed",
    "false"
  );
  // What to list only matters once there are words to search for.
  expect(
    screen.queryByRole("button", { name: "Events & churches" })
  ).not.toBeInTheDocument();
});

it("picks a day from its menu, keeping the other filters", async () => {
  setup({ q: "grace" });
  await userEvent.click(screen.getByRole("button", { name: "Any day" }));
  await userEvent.click(
    await screen.findByRole("menuitemradio", { name: "Tomorrow" })
  );
  expect(push).toHaveBeenCalledWith("/?q=grace&when=tomorrow");
});

it("shows the day chosen, filled, and can take it off", async () => {
  setup({ when: "weekend" });
  const chip = screen.getByRole("button", { name: "This Weekend" });
  expect(chip).toHaveAttribute("data-active", "true");
  await userEvent.click(chip);
  await userEvent.click(
    await screen.findByRole("menuitemradio", { name: "Any day" })
  );
  expect(push).toHaveBeenCalledWith("/");
});

it("picks a Category", async () => {
  setup();
  await userEvent.click(screen.getByRole("button", { name: "Category" }));
  await userEvent.click(
    await screen.findByRole("menuitemradio", { name: "Bible Study" })
  );
  expect(push).toHaveBeenCalledWith("/?category=BIBLE_STUDY");
});

it("picks events or churches only when searching for words", async () => {
  setup({ q: "mark" });
  await userEvent.click(
    screen.getByRole("button", { name: "Events & churches" })
  );
  await userEvent.click(
    await screen.findByRole("menuitemradio", { name: "Churches" })
  );
  expect(push).toHaveBeenCalledWith("/?q=mark&type=churches");
});

it("turns Following on and off", async () => {
  setup({ following: true, when: "today" });
  const chip = screen.getByRole("button", { name: "Following" });
  expect(chip).toHaveAttribute("aria-pressed", "true");
  await userEvent.click(chip);
  expect(push).toHaveBeenCalledWith("/?when=today");
});

it("offers guests no Following chip", () => {
  setup({}, false);
  expect(
    screen.queryByRole("button", { name: "Following" })
  ).not.toBeInTheDocument();
});
