import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { isNativeApp } from "./platform";

// Hands a text file to the user. The app's WebView ignores `<a download>`,
// so there the file is written to the cache and offered through the share
// sheet (Save to Files, Drive, Mail…); the web downloads it.
export async function shareTextFile({
  filename,
  contents,
  mimeType,
}: {
  filename: string;
  contents: string;
  mimeType: string;
}): Promise<void> {
  if (isNativeApp()) {
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: contents,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: filename, files: [uri] });
    return;
  }

  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 100);
}
