import { fireEvent, render, screen } from "@testing-library/react";

let native = false;
jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => native },
}));
jest.mock("@capacitor/browser", () => ({
  Browser: { open: jest.fn(() => Promise.resolve()) },
}));

import { Browser } from "@capacitor/browser";
import { ExternalLink } from "../external-link";

beforeEach(() => jest.clearAllMocks());

it("opens a new tab on the web", () => {
  native = false;
  render(<ExternalLink href="https://example.org">Site</ExternalLink>);
  const link = screen.getByRole("link", { name: "Site" });
  expect(link).toHaveAttribute("target", "_blank");
  expect(link).toHaveAttribute("rel", "noopener noreferrer");
  fireEvent.click(link);
  expect(Browser.open).not.toHaveBeenCalled();
});

it("opens the in-app browser in the app", () => {
  native = true;
  render(<ExternalLink href="https://example.org">Site</ExternalLink>);
  const clicked = fireEvent.click(screen.getByRole("link", { name: "Site" }));
  expect(clicked).toBe(false); // default navigation prevented
  expect(Browser.open).toHaveBeenCalledWith({ url: "https://example.org/" });
});

it("opens one of our own pages in the in-app browser by its full URL", () => {
  native = true;
  render(<ExternalLink href="/terms">Terms</ExternalLink>);
  fireEvent.click(screen.getByRole("link", { name: "Terms" }));
  expect(Browser.open).toHaveBeenCalledWith({
    url: `${window.location.origin}/terms`,
  });
});

it("leaves a click its own handler prevented alone", () => {
  native = true;
  render(
    <ExternalLink
      href="https://example.org"
      onClick={(e) => e.preventDefault()}
    >
      Site
    </ExternalLink>
  );
  fireEvent.click(screen.getByRole("link", { name: "Site" }));
  expect(Browser.open).not.toHaveBeenCalled();
});
