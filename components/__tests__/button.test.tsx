import type React from "react";
import { renderToString } from "react-dom/server";
import { render, screen } from "@testing-library/react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// A child a server component passes to a client one arrives, while the page
// is rendered to HTML, as a lazy reference to an element rather than the
// element itself, until its module has loaded. React's flight client makes it
// like this; this one has already loaded.
function lazyNode(element: React.ReactElement) {
  const payload = Object.assign(Promise.resolve(element), {
    status: "fulfilled",
    value: element,
  });
  return {
    $$typeof: Symbol.for("react.lazy"),
    _payload: payload,
    _init: () => element,
  } as unknown as React.ReactNode;
}

describe("Button asChild", () => {
  it("renders its child in the server's HTML when it arrives lazily", () => {
    const html = renderToString(
      <Button asChild variant="outline">
        {lazyNode(<Link href="/events/e1/edit">Edit</Link>)}
      </Button>
    );

    expect(html).toMatch(/<a[^>]*href="\/events\/e1\/edit"[^>]*>Edit<\/a>/);
    expect(html).toContain('data-variant="outline"');
  });

  it("renders a plain child as itself, with the Button's styling", () => {
    render(
      <Button asChild size="sm">
        <Link href="/home">Go home</Link>
      </Button>
    );

    const link = screen.getByRole("link", { name: "Go home" });
    expect(link).toHaveAttribute("href", "/home");
    expect(link).toHaveAttribute("data-size", "sm");
  });

  it("is a button without asChild", () => {
    render(<Button>Save</Button>);

    expect(screen.getByRole("button", { name: "Save" })).toHaveAttribute(
      "data-slot",
      "button"
    );
  });
});
