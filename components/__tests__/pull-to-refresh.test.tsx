import { act, fireEvent, render, screen } from "@testing-library/react";

const refresh = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ refresh }),
}));
jest.mock("@/lib/native/haptics", () => ({ haptic: jest.fn() }));

import { haptic } from "@/lib/native/haptics";
import { PullToRefresh } from "../pull-to-refresh";

function touch(
  type: string,
  y: number,
  target: EventTarget = document.body,
  x = 0
) {
  const event = new Event(type, { bubbles: true });
  Object.assign(event, {
    touches: type === "touchend" ? [] : [{ clientX: x, clientY: y }],
  });
  act(() => {
    target.dispatchEvent(event);
  });
}

function pull(distance: number, target?: EventTarget) {
  touch("touchstart", 0, target);
  touch("touchmove", distance, target);
  touch("touchend", distance, target);
}

beforeEach(() => {
  jest.clearAllMocks();
  window.scrollY = 0;
});

it("refreshes after a long enough pull from the top", () => {
  render(<PullToRefresh>content</PullToRefresh>);
  pull(200);
  expect(haptic).toHaveBeenCalledWith("tap");
  expect(refresh).toHaveBeenCalled();
});

it("ignores a short pull", () => {
  render(<PullToRefresh>content</PullToRefresh>);
  pull(60);
  expect(refresh).not.toHaveBeenCalled();
});

it("ignores a pull when the page is scrolled", () => {
  render(<PullToRefresh>content</PullToRefresh>);
  window.scrollY = 100;
  pull(200);
  expect(refresh).not.toHaveBeenCalled();
});

it("ignores a pull inside a dialog", () => {
  render(
    <PullToRefresh>
      <div role="dialog">
        <span>sheet</span>
      </div>
    </PullToRefresh>
  );
  pull(200, screen.getByText("sheet"));
  expect(refresh).not.toHaveBeenCalled();
});

it("ignores a sideways swipe", () => {
  render(<PullToRefresh>content</PullToRefresh>);
  touch("touchstart", 0);
  touch("touchmove", 120, document.body, 200);
  touch("touchmove", 200);
  touch("touchend", 200);
  expect(refresh).not.toHaveBeenCalled();
});

it("ignores a pull inside a menu or popover", () => {
  render(
    <PullToRefresh>
      <div data-radix-popper-content-wrapper="">
        <span>popover</span>
      </div>
      <div role="menu">
        <span>menu</span>
      </div>
    </PullToRefresh>
  );
  pull(200, screen.getByText("popover"));
  pull(200, screen.getByText("menu"));
  expect(refresh).not.toHaveBeenCalled();
});

it("backs off when the finger moves up again", () => {
  render(<PullToRefresh>content</PullToRefresh>);
  touch("touchstart", 0);
  touch("touchmove", 200);
  touch("touchmove", 100);
  touch("touchmove", -10);
  touch("touchend", -10);
  expect(refresh).not.toHaveBeenCalled();
});

it("shows its children", () => {
  render(<PullToRefresh>content</PullToRefresh>);
  expect(screen.getByText("content")).toBeInTheDocument();
  fireEvent.touchCancel(window);
});
