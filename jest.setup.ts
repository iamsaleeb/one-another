import "@testing-library/jest-dom";
import { TextDecoder, TextEncoder } from "util";

Object.assign(global, { TextDecoder, TextEncoder });

// input-otp uses ResizeObserver which jsdom doesn't implement
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Nor matchMedia, which Animate UI reads for reduced motion. Nothing matches.
if (typeof window !== "undefined") {
  window.matchMedia = (query) => ({
    matches: false,
    media: query,
    onchange: null,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {},
    dispatchEvent: () => false,
  });
}

// Nor Element.animate, which its menu rows call. An animation here is over as
// soon as it starts. It goes on HTMLElement because Motion looks for it on
// Element, and without it falls back to animating in JavaScript.
if (typeof HTMLElement !== "undefined") {
  HTMLElement.prototype.animate = () =>
    ({
      playState: "finished",
      finished: Promise.resolve(),
      cancel() {},
      finish() {},
    }) as unknown as Animation;
  // Nor getAnimations, which a menu reads to see its rows' highlight. None run.
  HTMLElement.prototype.getAnimations = () => [];
}

// Animate UI's icons (components/animate-ui/icons) keep updating their state
// after a test has ended, which React warns about. None is drawn.
jest.mock("@animate-ui/react/icons", () => ({ IconWrapper: () => null }));

// Nor SVGGeometryElement, which Animate UI's selection indicators (a toggle
// group item turning on) test elements against.
if (typeof window !== "undefined" && !("SVGGeometryElement" in window)) {
  Object.assign(window, { SVGGeometryElement: window.SVGElement });
}
