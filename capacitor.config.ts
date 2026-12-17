import type { CapacitorConfig } from "@capacitor/cli";

const isDev = process.env.NODE_ENV !== "production";

// Shown by the native shell when the server can't be reached. A file in
// `webDir`, so it's bundled with the app and works with no connection.
const errorPath = "offline.html";

const config: CapacitorConfig = {
  appId: "com.oneanother.app",
  appName: "1Another",
  webDir: "public",
  server: isDev
    ? {
        // 10.0.2.2 maps to host machine's localhost in the Android emulator.
        // 192.168.0.3 is the host machine's local IP for physical devices.
        url: "http://192.168.0.3:3000",
        cleartext: true,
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
      showSpinner: false,
    },
    // Capacitor 8's built-in status and navigation bar API. `native` keeps
    // the WebView edge to edge on Android 15+, so `env(safe-area-inset-*)`
    // (the `pt-safe`/`pb-safe` utilities) holds the real insets.
    SystemBars: {
      insetsHandling: "native",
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
