import type { CapacitorConfig } from "@capacitor/cli";
import type { KeyboardResize, KeyboardStyle } from "@capacitor/keyboard";

const isDev = process.env.NODE_ENV !== "production";

// The app is a shell around the deployed site: it loads `server.url` rather
// than bundled files (`webDir` holds only a placeholder page).
//
// CAP_SERVER_URL points a build at a deployed site, e.g. a protected Vercel
// preview through its share link (`?_vercel_share=…`), which the app reloads
// on every launch so the preview's access cookie stays fresh.
// A production build (NODE_ENV=production) falls back to NEXT_PUBLIC_SITE_URL,
// and refuses to build with neither: without a URL the shipped app would open
// on the blank placeholder page.
function serverConfig(): CapacitorConfig["server"] {
  const url = process.env.CAP_SERVER_URL;
  if (url) return { url };
  if (isDev) {
    return {
      // 10.0.2.2 maps to host machine's localhost in the Android emulator.
      // 192.168.0.3 is the host machine's local IP for physical devices.
      url: "http://192.168.0.3:3000",
      cleartext: true,
    };
  }
  const site = process.env.NEXT_PUBLIC_SITE_URL;
  if (!site) {
    throw new Error(
      "capacitor.config.ts: set CAP_SERVER_URL or NEXT_PUBLIC_SITE_URL for a production build"
    );
  }
  return { url: site };
}

const config: CapacitorConfig = {
  appId: "com.oneanother.app",
  appName: "1Another",
  webDir: "public",
  server: serverConfig(),
  // The page background (globals.css --background), shown behind the
  // WebView while it loads and when it overscrolls.
  backgroundColor: "#fafafa",
  plugins: {
    // Android draws edge-to-edge (target SDK 35+). "css" injects
    // --safe-area-inset-* for WebViews that report env() as 0; globals.css
    // reads them first.
    SystemBars: {
      insetsHandling: "css",
      initialViewportFitValueHint: "cover",
    },
    // Shown until the first page has rendered: NativeShell hides it.
    SplashScreen: {
      launchAutoHide: false,
      backgroundColor: "#fafafa",
      showSpinner: false,
    },
    Keyboard: {
      // Shrink the page above the keyboard, so focused fields and form
      // buttons stay in view.
      resize: "native" as KeyboardResize.Native,
      resizeOnFullScreen: true,
      // One light theme (see globals.css).
      style: "LIGHT" as KeyboardStyle.Light,
    },
  },
};

export default config;
