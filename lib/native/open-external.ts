import { Browser } from "@capacitor/browser";
import { isNativeApp } from "./platform";

// Opens a page outside the app. In the app that is an in-app browser
// (SFSafariViewController / Chrome Custom Tab) the user closes to come back;
// on the web, a new tab.
export async function openExternal(url: string): Promise<void> {
  if (isNativeApp()) {
    await Browser.open({ url });
    return;
  }
  window.open(url, "_blank", "noopener,noreferrer");
}
