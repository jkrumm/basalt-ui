// Recorded evidence for the landing rubric's Motion axis (docs/landing/round-2.md): serves a built dist, seeks every CSS
// animation of the home page at fixed times and shoots the hero's lint window, then once more under reduced motion.
// Run it after `bun run build`: `bun scripts/motion-strip.mjs dist .basalt/shots-N/motion`.
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { serveDist } from "../../../scripts/evidence/serve";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright-core");
const [dist, out] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const server = serveDist(dist);
const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  colorScheme: "light",
});
await page.goto(server.origin + "/", { waitUntil: "networkidle" });
await page.evaluate(() => document.getAnimations().forEach((a) => a.pause()));
const times = [0, 120, 240, 360, 480, 640, 800];
const win = page.locator('[data-slot="site-transcript"]').first();
for (const t of times) {
  await page.evaluate(
    (t) =>
      document.getAnimations().forEach((a) => {
        a.currentTime = t;
      }),
    t,
  );
  await page.screenshot({
    path: join(out, "hero-window__" + String(t).padStart(4, "0") + "ms.png"),
    clip: await win
      .boundingBox()
      .then((b) => ({ x: b.x, y: b.y, width: b.width, height: b.height })),
    fullPage: true,
  });
}
const info = await page.evaluate(() =>
  document.getAnimations().map((a) => {
    const t = a.effect.getComputedTiming();
    return [a.animationName, t.delay, t.duration];
  }),
);
console.log(JSON.stringify(info));
const calm = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  reducedMotion: "reduce",
});
await calm.goto(server.origin + "/", { waitUntil: "networkidle" });
const box = await calm.locator('[data-slot="site-transcript"]').first().boundingBox();
await calm.screenshot({
  path: join(out, "hero-window__reduced-motion.png"),
  clip: box,
  fullPage: true,
});
console.log(
  "reduced-motion animations",
  await calm.evaluate(() => document.getAnimations().length),
);
await browser.close();
server.stop();
