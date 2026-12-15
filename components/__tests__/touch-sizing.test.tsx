import { render, screen } from "@testing-library/react";
import { buttonVariants } from "@/components/ui/button";
import { toggleVariants } from "@/components/ui/toggle";
import { TextLink } from "@/components/ui/text-link";
import { HelpersHeader } from "@/domains/access-requests/components/helpers-header";

// ADR 0004: every tappable control is at least 44px to tap.
describe("touch sizing", () => {
  it.each([
    "default",
    "xs",
    "sm",
    "lg",
    "icon",
    "icon-xs",
    "icon-sm",
    "icon-lg",
    "fab",
  ] as const)("Button size %s has the touch hitbox", (size) => {
    expect(buttonVariants({ size })).toContain("touch-hitbox");
  });

  it("Button and Toggle default to the touch height", () => {
    expect(buttonVariants()).toContain("h-touch");
    expect(toggleVariants()).toContain("h-touch");
  });

  it("TextLink is a link with the touch hitbox", () => {
    render(<TextLink href="/churches/1">St Mark</TextLink>);
    const link = screen.getByRole("link", { name: "St Mark" });
    expect(link).toHaveAttribute("href", "/churches/1");
    expect(link).toHaveClass("touch-hitbox", "text-primary");
  });

  it("TextLink subtle drops the primary colour", () => {
    render(
      <TextLink href="/terms" variant="subtle">
        Terms
      </TextLink>
    );
    expect(screen.getByRole("link", { name: "Terms" })).not.toHaveClass(
      "text-primary"
    );
  });

  it("HelpersHeader shows the title and a touch-sized back button", () => {
    render(
      <HelpersHeader backHref="/churches/1" backLabel="Back to church">
        St Mark
      </HelpersHeader>
    );
    expect(
      screen.getByRole("heading", { name: "St Mark" })
    ).toBeInTheDocument();
    const back = screen.getByRole("link", { name: "Back to church" });
    expect(back).toHaveAttribute("href", "/churches/1");
    expect(back).toHaveClass("touch-hitbox", "size-touch");
  });
});
