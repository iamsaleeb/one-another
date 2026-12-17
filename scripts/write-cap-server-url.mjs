// Capacitor `capacitor:copy:before` hook. Writes public/cap-server.js with the
// server URL from capacitor.config.ts, so the bundled offline page
// (public/offline.html) knows where Retry should go. The page is served from
// the app's local origin, and on iOS nothing there says what the server is.
import { writeFileSync } from "node:fs";
import { join } from "node:path";

const config = JSON.parse(process.env.CAPACITOR_CONFIG ?? "{}");
const webDir = process.env.CAPACITOR_WEB_DIR ?? join(process.cwd(), "public");
const url = config.server?.url ?? null;

writeFileSync(
  join(webDir, "cap-server.js"),
  `window.CAP_SERVER_URL = ${JSON.stringify(url)};\n`
);
