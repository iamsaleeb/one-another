// Draws the app icon and splash sources into assets/. Then
// `node scripts/apply-app-assets.mjs` writes them into the native projects.
import sharp from "sharp";
// Run from the repo root: node scripts/make-app-assets.mjs
const out = "assets";
const ORANGE = "#c61200"; // globals.css --primary
const LIGHT = "#fafafa"; // globals.css --background

// "1A" drawn as shapes (no font needed), centred in a 1024 box.
const mark = (fill) => `
  <g fill="${fill}" fill-rule="evenodd">
    <polygon points="282,392 392,312 452,312 452,712 362,712 362,436 282,480"/>
    <path d="M548,712 L660,312 L764,312 L876,712 L782,712 L760,630 L664,630 L642,712 Z M684,552 L740,552 L712,444 Z"/>
  </g>`;
const svg = (size, bg, fill, scale) =>
  Buffer.from(`
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  ${bg ? `<rect width="100%" height="100%" fill="${bg}"/>` : ""}
  <g transform="translate(${size / 2} ${size / 2}) scale(${scale}) translate(-579 -512)">${mark(fill)}</g>
</svg>`);

const write = (name, buf) => sharp(buf).png().toFile(`${out}/${name}`);
await write("icon-only.png", svg(1024, ORANGE, "#ffffff", 1));
// Adaptive icon foreground: the mark within the 66% safe zone.
await write("icon-foreground.png", svg(1024, null, "#ffffff", 0.62));
await write("icon-background.png", svg(1024, ORANGE, ORANGE, 0));
await write("splash.png", svg(2732, LIGHT, ORANGE, 0.55));
await write("splash-dark.png", svg(2732, LIGHT, ORANGE, 0.55));
console.log("ok");
