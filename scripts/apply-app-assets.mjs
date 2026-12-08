// Writes the app's icon and splash over Capacitor's placeholders, at each
// file's existing size, from the sources in assets/. Run from the repo root.
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
const res = "android/app/src/main/res";
const jobs = [];
for (const d of fs.readdirSync(res)) {
  const dir = path.join(res, d);
  for (const f of fs.existsSync(dir) && fs.statSync(dir).isDirectory()
    ? fs.readdirSync(dir)
    : []) {
    const p = path.join(dir, f);
    if (!p.endsWith(".png")) continue;
    jobs.push(
      (async () => {
        const { width: w, height: h } = await sharp(p).metadata();
        let img;
        if (f === "splash.png")
          img = sharp("assets/splash.png").resize(w, h, { fit: "cover" });
        else if (f === "ic_launcher_foreground.png")
          img = sharp("assets/icon-foreground.png").resize(w, h);
        else if (f === "ic_launcher_round.png") {
          const circle = Buffer.from(
            `<svg width="${w}" height="${h}"><circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}"/></svg>`
          );
          img = sharp(
            await sharp("assets/icon-only.png").resize(w, h).png().toBuffer()
          ).composite([{ input: circle, blend: "dest-in" }]);
        } else if (f === "ic_launcher.png")
          img = sharp("assets/icon-only.png").resize(w, h);
        else return;
        fs.writeFileSync(p, await img.png().toBuffer());
      })()
    );
  }
}
jobs.push(
  (async () => {
    fs.writeFileSync(
      "ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png",
      await sharp("assets/icon-only.png")
        .flatten({ background: "#c61200" })
        .png()
        .toBuffer()
    );
    for (const n of [
      "splash-2732x2732.png",
      "splash-2732x2732-1.png",
      "splash-2732x2732-2.png",
    ])
      fs.copyFileSync(
        "assets/splash.png",
        `ios/App/App/Assets.xcassets/Splash.imageset/${n}`
      );
  })()
);
await Promise.all(jobs);
console.log("done", jobs.length);
