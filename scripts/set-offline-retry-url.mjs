// Capacitor `capacitor:copy:after` hook. Writes the server URL from
// capacitor.config.ts into the app's bundled copy of public/offline.html, so
// Retry knows where to go. It has to be in the page itself: with a remote
// `server.url`, Android serves only `errorPath` from the app, so a separate
// script file would be requested from the network.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const BUNDLED_WEB_DIR = {
  android: "android/app/src/main/assets/public",
  ios: "ios/App/App/public",
};
const PLACEHOLDER = '"__SERVER_URL__"';

const webDir = BUNDLED_WEB_DIR[process.env.CAPACITOR_PLATFORM_NAME];
if (webDir) {
  const { server } = JSON.parse(process.env.CAPACITOR_CONFIG);
  const page = join(process.env.CAPACITOR_ROOT_DIR, webDir, "offline.html");
  const html = readFileSync(page, "utf8");
  if (!html.includes(PLACEHOLDER)) {
    throw new Error(`${page} has no ${PLACEHOLDER} to replace`);
  }
  writeFileSync(
    page,
    html.replace(PLACEHOLDER, () => JSON.stringify(server?.url ?? null))
  );
}
