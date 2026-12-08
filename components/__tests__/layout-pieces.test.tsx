import { render, screen } from "@testing-library/react";
import { BottomBar } from "../bottom-bar";
import { StickyTabBar } from "../sticky-tab-bar";
import { LockedSelect } from "../locked-select";

describe("BottomBar", () => {
  it("is fixed to the bottom, clear of the home indicator and the keyboard", () => {
    render(<BottomBar data-testid="bar">actions</BottomBar>);
    const bar = screen.getByTestId("bar");
    expect(bar.tagName).toBe("DIV");
    expect(bar).toHaveClass(
      "fixed",
      "bottom-0",
      "pb-safe",
      "hide-with-keyboard"
    );
  });

  it("can be the app's navigation, stacked above other bars", () => {
    render(
      <BottomBar as="nav" className="z-50">
        tabs
      </BottomBar>
    );
    const nav = screen.getByRole("navigation");
    expect(nav).toHaveClass("z-50");
    expect(nav).not.toHaveClass("z-10");
  });
});

describe("StickyTabBar", () => {
  it("pins below the app header", () => {
    render(<StickyTabBar data-testid="tabs" className="px-4" />);
    expect(screen.getByTestId("tabs")).toHaveClass(
      "sticky",
      "top-below-header",
      "px-4"
    );
  });
});

describe("LockedSelect", () => {
  it("shows the fixed choice and can't be changed", () => {
    render(<LockedSelect id="church" label="St Mary's" />);
    const select = screen.getByRole("combobox");
    expect(select).toBeDisabled();
    expect(select).toHaveDisplayValue("St Mary's");
  });
});
