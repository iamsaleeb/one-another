import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { isNativeApp } from "./platform";

// What @capacitor/share rejects with, on iOS and Android alike, when the user
// closes the share sheet without picking anything. The plugin gives no error
// code for it, so the exact message is the only signal.
const SHARE_CANCELED = "Share canceled";

// Hands a text file to the user. The app's WebView ignores `<a download>`,
// so there the file is written to the cache and offered through the share
// sheet (Save to Files, Drive, Mail…); the web downloads it. Resolves false
// when the user closed the share sheet without sharing.
export async function shareTextFile({
  filename,
  contents,
  mimeType,
}: {
  filename: string;
  contents: string;
  mimeType: string;
}): Promise<boolean> {
  if (isNativeApp()) {
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: contents,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    try {
      await Share.share({ title: filename, files: [uri] });
    } catch (error) {
      if (error instanceof Error && error.message === SHARE_CANCELED)
        return false;
      throw error;
    }
    return true;
  }

  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 100);
  return true;
}
