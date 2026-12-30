// Temporary: how often text typed while the first auto-save is answered is lost.
import {
  fillBasics,
  fillEnd,
  fillStart,
  goToStep,
  textbox,
} from "./event-form";
import { test } from "./fixtures";
import { newTitle, startNew } from "./steps";

for (const how of ["fill", "keys"])
  test(`typing while a save is answered: ${how}`, async ({ openAs }) => {
    test.setTimeout(150_000);
    const page = await openAs("churchTeam");
    await page.addInitScript(() => {
      const log: unknown[] = [];
      Object.assign(window, { log });
      const add = (...x: unknown[]) =>
        log.push([Math.round(performance.now() * 10) / 10, ...x]);
      for (const type of ["focusin", "focusout", "beforeinput", "input"])
        document.addEventListener(
          type,
          (e) => {
            const el = e.target as HTMLInputElement;
            add(type, el.id || el.tagName, el.value);
          },
          true
        );
      document.addEventListener("DOMContentLoaded", () =>
        new MutationObserver((all) => {
          for (const m of all) {
            const text = m.target.textContent ?? "";
            if (/Progress saved/.test(text) && text.length < 40) add("saved");
            for (const n of m.addedNodes)
              if (n instanceof Element && n.querySelector("#location"))
                add("location added");
          }
        }).observe(document.body, { subtree: true, childList: true })
      );
    });
    let tries = 0;
    let lost = 0;
    const end = Date.now() + 60_000;
    while (Date.now() < end) {
      let answer = () => {};
      let first = true;
      let held = () => {};
      const asked = new Promise<void>((done) => (held = done));
      await page.unroute("**/events/create");
      const saved = new Promise<void>((done) => {
        void page.route("**/events/create", async (route) => {
          if (route.request().method() !== "POST" || !first)
            return route.fallback();
          first = false;
          const response = await route.fetch();
          await new Promise<void>((go) => {
            answer = go;
            held();
          });
          await route.fulfill({ response });
          done();
        });
      });
      await startNew(page, "Event");
      await fillBasics(page, { title: newTitle("Typing") });
      await asked;
      await goToStep(page, "When & Where");
      await fillStart(page, { inDays: 30, at: "18:00" });
      await fillEnd(page, { inDays: 30, at: "20:00" });
      const location = textbox(page, "Location");
      const wait = Math.random() * 60;
      setTimeout(() => answer(), wait);
      if (how === "fill") await location.fill("Parish hall");
      else await location.pressSequentially("Parish hall", { delay: 10 });
      await saved;
      await page.waitForTimeout(400);
      tries++;
      const value = await location.inputValue();
      if (value !== "Parish hall") {
        lost++;
        const log = await page.evaluate(() =>
          (window as unknown as { log: unknown[] }).log.slice(-25)
        );
        console.log("LOST", how, JSON.stringify({ value, wait, log }));
      }
    }
    console.log(`TYPING ${how}: lost ${lost} of ${tries}`);
  });
