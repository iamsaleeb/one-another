import type { CapacitorConfig } from "@capacitor/cli";

const isDev = process.env.NODE_ENV !== "production";

// The server the app loads. CAP_SERVER_URL overrides it for a one-off build,
// e.g. a test APK against a Vercel preview:
//   CAP_SERVER_URL="https://<preview>.vercel.app?_vercel_share=…" npx cap sync android
// Keep share links out of this file: the token grants access to the preview.
// Otherwise dev builds use the local dev server. 10.0.2.2 maps to the host's
// localhost in the Android emulator; 192.168.0.3 is the host's LAN IP for
// physical devices.
const serverUrl =
  process.env.CAP_SERVER_URL ?? (isDev ? "http://192.168.0.3:3000" : undefined);

// Without one, the app would be built to open an empty page.
if (!serverUrl) {
  throw new Error(
    "Set CAP_SERVER_URL: a production app needs the address of its server"
  );
}

// Shown by the native shell when the server can't be reached. A file in
// `webDir`, so it's bundled with the app and works with no connection.
const errorPath = "offline.html";

// Android only gives the native bridge to pages matching `server.url` exactly,
// so a query (a Vercel share token) would leave every plugin unavailable.
// Allowing the host itself restores it.
const { host, search } = new URL(serverUrl);

const config: CapacitorConfig = {
  appId: "com.oneanother.mobile",
  appName: "1Another",
  webDir: "public",
  server: {
    url: serverUrl,
    // Plain HTTP is only for a local dev server; use https otherwise.
    cleartext: serverUrl.startsWith("http://"),
    errorPath,
    ...(search && { allowNavigation: [host] }),
  },
  plugins: {
    SystemBars: {
      // app/layout.tsx sets `viewport-fit=cover`; saying so up front saves
      // Android a layout jump on launch, before it has read the page.
      initialViewportFitValueHint: "cover",
      // Dark text and icons for the app's light bars, whatever the phone's
      // own theme.
      style: "LIGHT",
    },
  },
};

export default config;
