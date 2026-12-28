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
    // Deprecated, but the type still asks for them.
    // eslint-disable-next-line @typescript-eslint/no-deprecated
    addListener() {},
    // eslint-disable-next-line @typescript-eslint/no-deprecated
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
      pause() {},
      finished: Promise.resolve(),
      cancel() {},
      finish() {},
    }) as unknown as Animation;
  HTMLElement.prototype.getAnimations = () => [];
}

// Nor DOMMatrix, which its Drawer reads its own position with. Nothing moves.
if (typeof DOMMatrix === "undefined")
  Object.assign(globalThis, {
    DOMMatrix: class DOMMatrix {
      m41 = 0;
      m42 = 0;
    },
  });

// Animate UI's icons (components/animate-ui/icons) keep updating their state
// after a test has ended, which React warns about. None is drawn.
jest.mock("@animate-ui/react/icons", () => ({ IconWrapper: () => null }));
