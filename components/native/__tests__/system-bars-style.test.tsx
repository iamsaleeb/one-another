import { render } from "@testing-library/react";

let native = true;

jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => native },
  SystemBars: { setStyle: jest.fn(() => Promise.resolve()) },
  SystemBarsStyle: { Dark: "DARK", Light: "LIGHT" },
  SystemBarType: { StatusBar: "StatusBar", NavigationBar: "NavigationBar" },
}));

import { SystemBars } from "@capacitor/core";
import { SystemBarsStyleSetter } from "../system-bars-style";

beforeEach(() => {
  jest.clearAllMocks();
  native = true;
});

it("uses light status bar text over the orange header", () => {
  render(<SystemBarsStyleSetter statusBar="primary" />);
  expect(SystemBars.setStyle).toHaveBeenCalledWith({
    style: "DARK",
    bar: "StatusBar",
  });
});

it("uses dark status bar text over the page background", () => {
  render(<SystemBarsStyleSetter statusBar="background" />);
  expect(SystemBars.setStyle).toHaveBeenCalledWith({
    style: "LIGHT",
    bar: "StatusBar",
  });
});

it("keeps dark icons in the navigation bar", () => {
  render(<SystemBarsStyleSetter statusBar="primary" />);
  expect(SystemBars.setStyle).toHaveBeenCalledWith({
    style: "LIGHT",
    bar: "NavigationBar",
  });
});

it("does nothing in a browser", () => {
  native = false;
  render(<SystemBarsStyleSetter statusBar="primary" />);
  expect(SystemBars.setStyle).not.toHaveBeenCalled();
});
