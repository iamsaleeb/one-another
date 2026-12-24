import { render, screen } from "@testing-library/react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { InputGroupButton } from "@/components/ui/input-group";
import { NativeSelect } from "@/components/ui/native-select";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { Toggle } from "@/components/ui/toggle";
import { TextLink } from "@/components/text-link";
import { cn } from "@/lib/utils";

// Every control is 44px to tap (ADR 0006), by its size or its tap area. jsdom
// lays nothing out, so this reads the classes that do it.
describe("touch sizing", () => {
  it("lets a Button of any size be tapped at 44px", () => {
    expect(buttonVariants()).toMatch(/\bh-touch\b/);
    expect(buttonVariants({ size: "icon" })).toMatch(/\bsize-touch\b/);
    for (const size of ["default", "sm", "lg", "icon", "icon-sm"] as const) {
      expect(buttonVariants({ size })).toMatch(/\btouch-hitbox\b/);
    }
  });

  it.each([
    ["checkbox", <Checkbox key="c" />],
    ["switch", <Switch key="s" />],
    [
      "radio",
      <RadioGroup key="r">
        <RadioGroupItem value="a" />
      </RadioGroup>,
    ],
    ["button", <Toggle key="t" size="sm" />],
    ["button", <InputGroupButton key="i">Go</InputGroupButton>],
    [
      "link",
      <TextLink key="l" href="/a">
        A
      </TextLink>,
    ],
  ] as const)("grows the tap area of a small %s", (role, control) => {
    render(control);
    expect(screen.getByRole(role)).toHaveClass("touch-hitbox");
  });

  it("makes fields 44px tall with text iOS won't zoom in on", () => {
    render(
      <>
        <Input />
        <NativeSelect />
        <Textarea />
      </>
    );
    expect(screen.getAllByRole("textbox")[0]).toHaveClass("h-touch");
    expect(screen.getByRole("combobox")).toHaveClass("h-touch");
    for (const field of [
      ...screen.getAllByRole("textbox"),
      screen.getByRole("combobox"),
    ]) {
      expect(field).toHaveClass("text-base");
      expect(field).not.toHaveClass("md:text-sm");
    }
  });

  it("makes tabs 44px tall", () => {
    render(
      <Tabs defaultValue="a">
        <TabsList>
          <TabsTrigger value="a">A</TabsTrigger>
        </TabsList>
      </Tabs>
    );
    expect(screen.getByRole("tab")).toHaveClass("h-touch");
  });

  it("merges the token like any other size", () => {
    expect(cn("h-touch", "h-9")).toBe("h-9");
    expect(cn("size-9", "size-touch")).toBe("size-touch");
  });

  it("gives an asChild Button's link the same size", () => {
    render(
      <Button asChild>
        <a href="/a">A</a>
      </Button>
    );
    expect(screen.getByRole("link")).toHaveClass("h-touch", "touch-hitbox");
  });
});
