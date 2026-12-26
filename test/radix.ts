import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

// What opening the app's Select calls that jsdom doesn't implement: Radix
// scrolls and captures the pointer, and Animate UI looks for running animations
// and drawn shapes.
export function mockSelectSupport(): void {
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
// the rest of the page is hidden from roles.
export async function choose(field: string, option: string): Promise<void> {
  await userEvent.click(screen.getByRole("combobox", { name: field }));
  await userEvent.click(await screen.findByRole("option", { name: option }));
  await waitFor(() =>
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  );
}
