let native = false;
jest.mock("@capacitor/core", () => ({
  Capacitor: { isNativePlatform: () => native },
}));
jest.mock("@capacitor/haptics", () => ({
  Haptics: {
    impact: jest.fn(() => Promise.resolve()),
    notification: jest.fn(() => Promise.resolve()),
  },
  ImpactStyle: { Light: "LIGHT" },
  NotificationType: {
    Success: "SUCCESS",
    Warning: "WARNING",
    Error: "ERROR",
  },
}));
jest.mock("@capacitor/browser", () => ({
  Browser: { open: jest.fn(() => Promise.resolve()) },
}));
jest.mock("@capacitor/filesystem", () => ({
  Filesystem: {
    writeFile: jest.fn(() => Promise.resolve({ uri: "file:///cache/a.csv" })),
  },
  Directory: { Cache: "CACHE" },
  Encoding: { UTF8: "utf8" },
}));
jest.mock("@capacitor/share", () => ({
  Share: { share: jest.fn(() => Promise.resolve()) },
}));

import { Haptics } from "@capacitor/haptics";
import { Browser } from "@capacitor/browser";
import { Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { haptic, hapticForResult } from "../haptics";
import { openExternal } from "../open-external";
import { shareTextFile } from "../share-file";
import { isNativeApp } from "../platform";

beforeEach(() => {
  jest.clearAllMocks();
  native = false;
});

describe("isNativeApp", () => {
  it("follows Capacitor", () => {
    expect(isNativeApp()).toBe(false);
    native = true;
    expect(isNativeApp()).toBe(true);
  });
});

describe("haptic", () => {
  it("does nothing on the web", () => {
    haptic("success");
    expect(Haptics.impact).not.toHaveBeenCalled();
    expect(Haptics.notification).not.toHaveBeenCalled();
  });

  it("taps lightly by default", () => {
    native = true;
    haptic();
    expect(Haptics.impact).toHaveBeenCalledWith({ style: "LIGHT" });
  });

  it.each([
    ["success", "SUCCESS"],
    ["warning", "WARNING"],
    ["error", "ERROR"],
  ] as const)("buzzes a %s notification", (kind, type) => {
    native = true;
    haptic(kind);
    expect(Haptics.notification).toHaveBeenCalledWith({ type });
  });

  it("swallows a failing haptics engine", async () => {
    native = true;
    (Haptics.impact as jest.Mock).mockReturnValueOnce(
      Promise.reject(new Error("no engine"))
    );
    expect(() => haptic("tap")).not.toThrow();
    await Promise.resolve();
  });
});

describe("hapticForResult", () => {
  beforeEach(() => {
    native = true;
  });

  it("buzzes an error for a failed result and hands it back", () => {
    const result = { error: "nope" };
    expect(hapticForResult(result)).toBe(result);
    expect(Haptics.notification).toHaveBeenCalledWith({ type: "ERROR" });
  });

  it("buzzes success by default", () => {
    hapticForResult({});
    expect(Haptics.notification).toHaveBeenCalledWith({ type: "SUCCESS" });
  });

  it("stays quiet on success when asked to", () => {
    hapticForResult({ error: null }, null);
    expect(Haptics.notification).not.toHaveBeenCalled();
    expect(Haptics.impact).not.toHaveBeenCalled();
  });
});

describe("openExternal", () => {
  it("opens a new tab on the web", async () => {
    const open = jest.spyOn(window, "open").mockImplementation(() => null);
    await openExternal("https://example.org");
    expect(open).toHaveBeenCalledWith(
      "https://example.org",
      "_blank",
      "noopener,noreferrer"
    );
    expect(Browser.open).not.toHaveBeenCalled();
    open.mockRestore();
  });

  it("opens the in-app browser in the app", async () => {
    native = true;
    await openExternal("https://example.org");
    expect(Browser.open).toHaveBeenCalledWith({ url: "https://example.org" });
  });
});

describe("shareTextFile", () => {
  const file = { filename: "a.csv", contents: "x,y", mimeType: "text/csv" };

  it("writes the file to the cache and shares it in the app", async () => {
    native = true;
    await expect(shareTextFile(file)).resolves.toBe(true);
    expect(Filesystem.writeFile).toHaveBeenCalledWith({
      path: "a.csv",
      data: "x,y",
      directory: "CACHE",
      encoding: "utf8",
    });
    expect(Share.share).toHaveBeenCalledWith({
      title: "a.csv",
      files: ["file:///cache/a.csv"],
    });
  });

  it("resolves false when the user closes the share sheet", async () => {
    native = true;
    (Share.share as jest.Mock).mockRejectedValueOnce(
      new Error("Share canceled")
    );
    await expect(shareTextFile(file)).resolves.toBe(false);
  });

  it("passes any other share failure on", async () => {
    native = true;
    (Share.share as jest.Mock).mockRejectedValueOnce(
      new Error("No activity found to handle a cancelled intent")
    );
    await expect(shareTextFile(file)).rejects.toThrow("No activity found");
  });

  it("downloads it on the web", async () => {
    const createObjectURL = jest.fn(() => "blob:x");
    const revokeObjectURL = jest.fn();
    Object.assign(URL, { createObjectURL, revokeObjectURL });
    const click = jest
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {});
    jest.useFakeTimers();

    await expect(shareTextFile(file)).resolves.toBe(true);

    expect(click).toHaveBeenCalled();
    jest.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:x");
    expect(Filesystem.writeFile).not.toHaveBeenCalled();
    jest.useRealTimers();
    click.mockRestore();
  });
});
