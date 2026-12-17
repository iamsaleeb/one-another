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

// Shown by the native shell when the server can't be reached. A file in
// `webDir`, so it's bundled with the app and works with no connection.
const errorPath = "offline.html";

const config: CapacitorConfig = {
  appId: "com.oneanother.app",
  appName: "1Another",
  webDir: "public",
  server: serverUrl
    ? {
        url: serverUrl,
        // Plain HTTP is only allowed for the local dev server.
        cleartext: serverUrl.startsWith("http://"),
        errorPath,
      }
    : undefined,
  plugins: {
    // The app hides the splash once its first screen has mounted
    // (NativeShell). The auto-hide is only a safety net in case it never does.
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 10000,
      launchFadeOutDuration: 200,
      backgroundColor: "#fafafa",
    },
    // Capacitor's built-in status and navigation bar API. Its default
    // `insetsHandling: "native"` keeps the WebView edge to edge on Android,
    // so `env(safe-area-inset-*)` (the `pt-safe`/`pb-safe` utilities) holds
    // the real insets.
    SystemBars: {
      initialViewportFitValueHint: "cover",
      // Dark text over the light splash; each layout sets its own style
      // once mounted (SystemBarsStyleSetter).
      style: "LIGHT",
    },
    // Keyboard: left on its default `resize: "native"`, which shrinks the iOS
    // WebView above the keyboard so focused inputs and fixed action bars stay
    // visible. Android resizes through SystemBars. Don't set
    // `resizeOnFullScreen`: SystemBars warns it conflicts with its insets.
  },
};

export default config;
