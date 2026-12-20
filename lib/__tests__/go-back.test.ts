/** @jest-environment jsdom */
import { announcePageShown, goBack } from "@/lib/go-back";

const root = document.documentElement;
const skipTransition = jest.fn();
let update: Promise<void>;

function supportViewTransitions() {
  document.startViewTransition = jest.fn((callback: () => Promise<void>) => {
    update = callback();
    return {
      ready: update,
      finished: update,
      updateCallbackDone: update,
      skipTransition,
    };
  }) as unknown as typeof document.startViewTransition;
}

beforeEach(() => {
  jest.clearAllMocks();
  supportViewTransitions();
});

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  Reflect.deleteProperty(document, "startViewTransition");
});

it("holds the old screen until the previous one appears", async () => {
  const back = jest.fn();
  goBack(back);

  expect(back).toHaveBeenCalledTimes(1);
  expect(root).toHaveAttribute("data-history-back", "leaving");

  announcePageShown();
  await update;
  expect(root).toHaveAttribute("data-history-back", "arriving");
  await new Promise((resolve) => setTimeout(resolve));

  expect(skipTransition).not.toHaveBeenCalled();
  expect(root).not.toHaveAttribute("data-history-back");
});

it("drops the animation when the previous screen is slow to appear", async () => {
  jest.useFakeTimers();
  goBack(jest.fn());
  await jest.advanceTimersByTimeAsync(400);
  expect(skipTransition).toHaveBeenCalledTimes(1);
});

it("goes back without an animation where the browser has none", () => {
  Reflect.deleteProperty(document, "startViewTransition");
  const back = jest.fn();
  goBack(back);
  expect(back).toHaveBeenCalledTimes(1);
  expect(root).not.toHaveAttribute("data-history-back");
});

it("goes back without an animation when motion is reduced", () => {
  jest
    .spyOn(window, "matchMedia")
    .mockReturnValue({ matches: true } as MediaQueryList);
  const back = jest.fn();
  goBack(back);
  expect(back).toHaveBeenCalledTimes(1);
  expect(document.startViewTransition).not.toHaveBeenCalled();
});
