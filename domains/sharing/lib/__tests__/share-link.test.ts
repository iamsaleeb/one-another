import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";
import { shareLink } from "../share-link";

jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: jest.fn(), isPluginAvailable: jest.fn() },
}));
jest.mock("@capacitor/share", () => ({ Share: { share: jest.fn() } }));

const link = { title: "Youth Camp", url: "https://app.test/events/e1" };
const nativeShare = jest.mocked(Share.share);
const browserShare = jest.fn<Promise<void>, [ShareData]>();
const writeText = jest.fn<Promise<void>, [string]>();

function setNavigator(key: "share" | "clipboard", value: unknown) {
  Object.defineProperty(navigator, key, { value, configurable: true });
}

function onPhone(isPhone: boolean) {
  jest.spyOn(window, "matchMedia").mockImplementation(
    (query) =>
      ({
        matches: isPhone && query === "(pointer: coarse)",
      }) as MediaQueryList
  );
}

beforeEach(() => {
  jest.resetAllMocks();
  jest.mocked(Capacitor.isNativePlatform).mockReturnValue(false);
  jest.mocked(Capacitor.isPluginAvailable).mockReturnValue(true);
  nativeShare.mockResolvedValue({});
  browserShare.mockResolvedValue();
  writeText.mockResolvedValue();
  setNavigator("share", browserShare);
  setNavigator("clipboard", { writeText });
  onPhone(false);
});

describe("in the app", () => {
  beforeEach(() => {
    jest.mocked(Capacitor.isNativePlatform).mockReturnValue(true);
    onPhone(true);
  });

  it("opens the phone's share sheet", async () => {
    await expect(shareLink(link)).resolves.toBe("shared");
    expect(nativeShare).toHaveBeenCalledWith(link);
    expect(browserShare).not.toHaveBeenCalled();
  });

  it.each(["Share canceled", "Can't share while sharing is in progress"])(
    "does nothing more on %p",
    async (message) => {
      nativeShare.mockRejectedValue(new Error(message));
      await expect(shareLink(link)).resolves.toBe("closed");
      expect(writeText).not.toHaveBeenCalled();
    }
  );

  it("copies the link when sharing fails", async () => {
    nativeShare.mockRejectedValue(new Error("No activity found"));
    await expect(shareLink(link)).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith(link.url);
  });

  it("copies the link in a build from before the plugin", async () => {
    jest.mocked(Capacitor.isPluginAvailable).mockReturnValue(false);
    await expect(shareLink(link)).resolves.toBe("copied");
    expect(nativeShare).not.toHaveBeenCalled();
  });
});

describe("in a phone's browser", () => {
  beforeEach(() => onPhone(true));

  it("opens the browser's share sheet", async () => {
    await expect(shareLink(link)).resolves.toBe("shared");
    expect(browserShare).toHaveBeenCalledWith(link);
  });

  it("does nothing more when it is closed", async () => {
    browserShare.mockRejectedValue(new DOMException("closed", "AbortError"));
    await expect(shareLink(link)).resolves.toBe("closed");
    expect(writeText).not.toHaveBeenCalled();
  });

  it("copies the link when sharing fails", async () => {
    browserShare.mockRejectedValue(new DOMException("no", "NotAllowedError"));
    await expect(shareLink(link)).resolves.toBe("copied");
  });

  it("copies the link when it can't share", async () => {
    setNavigator("share", undefined);
    await expect(shareLink(link)).resolves.toBe("copied");
  });
});

describe("on a desktop", () => {
  it("copies the link, even where the browser could share", async () => {
    await expect(shareLink(link)).resolves.toBe("copied");
    expect(writeText).toHaveBeenCalledWith(link.url);
    expect(browserShare).not.toHaveBeenCalled();
  });

  it("says when copying is refused", async () => {
    writeText.mockRejectedValue(new DOMException("no", "NotAllowedError"));
    await expect(shareLink(link)).resolves.toBe("failed");
  });

  // As on a page without https.
  it("says when there is no clipboard", async () => {
    setNavigator("clipboard", undefined);
    await expect(shareLink(link)).resolves.toBe("failed");
  });
});
