import { render, screen } from "@testing-library/react";
import { Card, CardContent } from "@/components/ui/card";
import { toggleVariants } from "@/components/ui/toggle";
import { StickyBar } from "@/components/sticky-bar";
import { BottomBar } from "@/components/bottom-bar";

// ADR 0005: screens compose shadcn components; spacing and looks come from
// their variants, not from classes on the screen.
describe("design system", () => {
  it.each([
    ["default", "py-5"],
    ["sm", "py-4"],
    ["flush", "py-0"],
  ] as const)("Card size %s sets the card's padding", (size, padding) => {
    render(
      <Card size={size} data-testid="card">
        <CardContent>Body</CardContent>
      </Card>
    );
    const card = screen.getByTestId("card");
    expect(card).toHaveClass(padding);
    expect(card).toHaveAttribute("data-size", size);
  });

  it("CardContent pads to match its card's size", () => {
    render(<CardContent>Body</CardContent>);
    expect(screen.getByText("Body")).toHaveClass(
      "px-5",
      "group-data-[size=sm]/card:px-4",
      "group-data-[size=flush]/card:p-4"
    );
  });

  it.each([
    ["outline", "border"],
    ["accent", "border-primary/20"],
    ["tinted", "bg-primary/5"],
  ] as const)("Card variant %s", (variant, cls) => {
    render(<Card variant={variant} data-testid="card" />);
    expect(screen.getByTestId("card")).toHaveClass(cls);
  });

  it("Toggle segment is filled with the primary colour when on", () => {
    expect(toggleVariants({ variant: "segment" })).toContain(
      "data-[state=on]:bg-primary"
    );
  });

  it("StickyBar sticks to the top", () => {
    render(<StickyBar>Filters</StickyBar>);
    expect(screen.getByText("Filters")).toHaveClass("sticky", "top-0");
  });

  it("BottomBar sits above the home indicator, and can be a nav", () => {
    render(
      <BottomBar asChild>
        <nav aria-label="Tabs" />
      </BottomBar>
    );
    expect(screen.getByRole("navigation", { name: "Tabs" })).toHaveClass(
      "pb-safe",
      "shadow-bar",
      "fixed"
    );
  });
});
