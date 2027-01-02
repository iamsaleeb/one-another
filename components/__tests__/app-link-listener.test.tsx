import { render } from "@testing-library/react";
import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { AppLinkListener } from "../app-link-listener";

const push = jest.fn();
const remove = jest.fn();
let open: (event: { url: string }) => void;

jest.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: jest.fn() },
}));
jest.mock("@capacitor/app", () => ({ App: { addListener: jest.fn() } }));

beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
  jest.mocked(App.addListener).mockImplementation(((
    _event: string,
    listener: typeof open
  ) => {
    open = listener;
    return Promise.resolve({ remove });
  }) as unknown as typeof App.addListener);
});

it("opens a link to the site on its page", () => {
  render(<AppLinkListener />);
  expect(App.addListener).toHaveBeenCalledWith(
    "appUrlOpen",
    expect.any(Function)
  );
  open({ url: "http://localhost/events/e1?a=1#b" });
  expect(push).toHaveBeenCalledWith("/events/e1?a=1#b");
});

it.each([
  "https://evil.com/events/e1",
  "http://localhost.evil.com/events/e1",
  "oneanother://events/e1",
  "http://localhost//evil.com",
  "nonsense",
])("ignores %s", (url) => {
  render(<AppLinkListener />);
  open({ url });
  expect(push).not.toHaveBeenCalled();
});

it("listens only in the app", () => {
  jest.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  render(<AppLinkListener />);
  expect(App.addListener).not.toHaveBeenCalled();
});

it("stops listening on unmount", async () => {
  const { unmount } = render(<AppLinkListener />);
  unmount();
  await Promise.resolve();
  expect(remove).toHaveBeenCalled();
});
