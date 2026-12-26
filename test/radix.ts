import { screen, waitFor, within } from "@testing-library/react";
import { MotionGlobalConfig } from "motion/react";
import userEvent from "@testing-library/user-event";

// What opening the app's Select calls that jsdom doesn't implement: Radix
// scrolls and captures the pointer, and Animate UI looks for running animations
// and drawn shapes.
// Animations are skipped, as waiting for each to play makes tests slow.
export function mockSelectSupport(): void {
  MotionGlobalConfig.skipAnimations = true;
  Object.assign(HTMLElement.prototype, {
    hasPointerCapture: () => false,
    releasePointerCapture: () => {},
    scrollIntoView: () => {},
    getAnimations: () => [],
  });
  Object.assign(globalThis, {
    SVGGeometryElement: class SVGGeometryElement {},
  });
}

// Picks an option of the app's Select, and waits for it to close: until then
// the rest of the page is hidden from roles. Looks options up by text, as roles
// are slow to work out in a long list.
export async function choose(field: string, option: string): Promise<void> {
  const user = userEvent.setup({ pointerEventsCheck: 0 });
  await user.click(screen.getByRole("combobox", { name: field }));
  const list = await screen.findByRole("listbox");
  await user.click(within(list).getByText(option));
  await waitFor(() => expect(list).not.toBeInTheDocument());
}
