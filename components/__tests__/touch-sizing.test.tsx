import { render, screen } from "@testing-library/react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { toggleVariants } from "@/components/ui/toggle";
import { skeletonVariants } from "@/components/ui/skeleton";
import { InputGroupButton } from "@/components/ui/input-group";
import { TextLink } from "@/components/ui/text-link";
import { BackHeader } from "@/components/back-header";
import { BodyText } from "@/components/body-text";
import { Item, ItemTitle } from "@/components/ui/item";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

// ADR 0004: every tappable control is at least 44px to tap.
describe("touch sizing", () => {
  it.each([
    "default",
    "sm",
    "lg",
    "icon",
    "icon-sm",
    "icon-lg",
    "icon-xl",
  ] as const)("Button size %s has the touch hitbox", (size) => {
    expect(buttonVariants({ size })).toContain("touch-hitbox");
  });

  it("Button and Toggle default to the touch height", () => {
    expect(buttonVariants()).toContain("h-touch");
    expect(toggleVariants()).toContain("h-touch");
  });

  it("Button shape round is a circle, at any size", () => {
    expect(buttonVariants({ size: "icon-xl", shape: "round" })).toContain(
      "rounded-full"
    );
    expect(buttonVariants({ size: "icon" })).not.toContain("rounded-full");
  });

  it("InputGroupButton shape round beats its size's radius", () => {
    render(
      <InputGroupButton size="icon-xs" shape="round" aria-label="Clear" />
    );
    const button = screen.getByRole("button", { name: "Clear" });
    expect(button).toHaveClass("rounded-full", "touch-hitbox");
    expect(button.className).not.toContain("rounded-[calc");
  });

  it("Button field looks like an Input: 16px text and its padding", () => {
    // Button merges with cn(), as here.
    const classes = cn(buttonVariants({ variant: "field" })).split(" ");
    expect(classes).toEqual(
      expect.arrayContaining(["h-touch", "text-base", "border-input", "px-3"])
    );
    expect(classes).not.toContain("px-4");
    expect(classes).not.toContain("text-sm");
  });

  it("Tabs triggers are at least 44px in either variant", () => {
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
        </TabsList>
      </Tabs>
    );
    expect(screen.getByRole("tab", { name: "A" })).toHaveClass("min-h-touch");
  });

  it("Switch has one size, with the touch hitbox", () => {
    render(<Switch aria-label="Notify" />);
    const control = screen.getByRole("switch", { name: "Notify" });
    expect(control).toHaveClass("h-8", "w-13", "touch-hitbox");
    expect(control).not.toHaveAttribute("data-size");
  });

  it("a tappable Item row is at least 48px; its title is 16px", () => {
    render(
      <Item asChild>
        <a href="/profile/edit">
          <ItemTitle>Edit profile</ItemTitle>
        </a>
      </Item>
    );
    expect(screen.getByRole("link")).toHaveClass("[a]:min-h-12");
    expect(screen.getByText("Edit profile")).toHaveClass("text-base");
  });

  it("BodyText is 16px and keeps line breaks", () => {
    render(<BodyText tone="muted">Line one</BodyText>);
    expect(screen.getByText("Line one")).toHaveClass(
      "text-base",
      "whitespace-pre-line",
      "text-muted-foreground"
    );
  });

  it("a control Skeleton is as tall as the control it stands in for", () => {
    expect(skeletonVariants({ variant: "control" })).toContain("h-touch");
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

  it("BackHeader shows the title and a touch-sized back button", () => {
    render(
      <BackHeader backHref="/churches/1" backLabel="Back to church">
        St Mark
      </BackHeader>
    );
    expect(
      screen.getByRole("heading", { name: "St Mark" })
    ).toBeInTheDocument();
    const back = screen.getByRole("link", { name: "Back to church" });
    expect(back).toHaveAttribute("href", "/churches/1");
    expect(back).toHaveClass("touch-hitbox", "size-touch");
  });
});
