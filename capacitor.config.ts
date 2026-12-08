import type { CapacitorConfig } from "@capacitor/cli";
import type { KeyboardResize, KeyboardStyle } from "@capacitor/keyboard";

// The app is a shell around a deployed site: it loads `server.url` rather
// than bundled files (`webDir` holds only a placeholder page). Every build
// names its site explicitly in CAP_SERVER_URL; there is no default, so a
// release can't quietly ship pointing at a developer's machine or at the
// blank placeholder. For example:
//   production   CAP_SERVER_URL=https://<production domain>
//   preview      CAP_SERVER_URL=https://<preview>.vercel.app?_vercel_share=…
//                (the app reloads the share link on every launch, so the
//                preview's access cookie stays fresh)
//   local dev    CAP_SERVER_URL=http://<this machine's LAN IP>:3000
//                (10.0.2.2 reaches the host from the Android emulator)
const serverUrl = process.env.CAP_SERVER_URL;

// Only the commands that write the config into the native projects need the
// URL; `cap open`, `cap doctor` and the like run without it.
const WRITES_CONFIG = ["sync", "copy", "update", "run", "build"];
if (!serverUrl && WRITES_CONFIG.some((cmd) => process.argv.includes(cmd))) {
  throw new Error(
    "capacitor.config.ts: set CAP_SERVER_URL to the site the app should load (see the comment at the top of the file)"
  );
}

// Capacitor treats server.url as the app's origin: Android allows its native
// bridge only for that exact string, so a path or query there (a preview's
// ?_vercel_share=…) leaves the page with no bridge, running as plain web, and
// the splash screen is never hidden. The origin goes in url; the rest is
// where the app starts.
const server = serverUrl ? new URL(serverUrl) : undefined;
const startPath = server ? `${server.pathname}${server.search}` : "/";

const config: CapacitorConfig = {
  appId: "com.oneanother.app",
  appName: "1Another",
  webDir: "public",
  server: server
    ? {
        url: server.origin,
        ...(startPath !== "/" && { appStartPath: startPath }),
        // Plain http only for a local dev server; deployed sites are https.
        cleartext: server.protocol === "http:",
      }
    : undefined,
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
    // Shown until the first page has rendered: NativeShell hides it as soon
    // as the app's JS runs. The time limit is the backstop for when it never
    // does (offline at launch, a server error), so the splash can't strand
    // anyone.
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 6000,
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
