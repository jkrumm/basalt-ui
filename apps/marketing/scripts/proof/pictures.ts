/**
 * The pictures: built pages (sources.ts) in headless Chromium, at a desktop and a phone width, 2x, both schemes, each as
 * AVIF and WebP under MAX_BYTES. Playwright is loaded on capture alone, so the check needs no browser.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Browser, Page } from "playwright-core";

import { type DistServer, serveDist } from "../../../../scripts/evidence/serve";
import { type Source, type SourceName, resolveSource } from "./sources";
import { watchHash } from "./stale";

const ROOT = join(import.meta.dir, "../../../..");
/** The tokens every playground picture is drawn from. */
const TOKENS = [
  "packages/basalt-ui/src/css/tokens.css",
  "apps/playground/src/basalt.tokens.css",
] as const;

export const MAX_BYTES = 250_000;

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  phone: { width: 390, height: 844 },
} as const;
const SCHEMES = ["light", "dark"] as const;
const FORMATS = ["avif", "webp"] as const;
const QUALITIES = [70, 60, 50, 40, 32];
const SCALE = 2;

type Viewport = keyof typeof VIEWPORTS;

export type Shot = {
  id: string;
  /** Where the route is served from; the playground without one. */
  source?: SourceName;
  route: string;
  alt: string;
  accent?: "violet" | "orange";
  /**
   * What the picture shows changes with these files or folders, relative to the repo the source lives in. A playground
   * picture records their hash (`watch`); another repo's is compared with its recorded commit (proof/stale.ts).
   */
  watch: readonly string[];
  /** Brings the page to the state worth showing. */
  prepare?: (page: Page, viewport: Viewport) => Promise<unknown>;
};

export const SHOTS: readonly Shot[] = [
  {
    id: "dashboard",
    route: "/kit/dashboard",
    watch: ["apps/playground/src/routes/kit/dashboard.tsx", ...TOKENS],
    alt: "Dashboard with a price chart colored by a score and a table of cycle returns",
  },
  // the accent seeds are shown on the overview: the Dashboard's chart colors barely follow the accent
  {
    id: "overview",
    route: "/",
    watch: ["apps/playground/src/routes/index.tsx", ...TOKENS],
    alt: "Company overview with key figures, a bar chart and lists",
  },
  {
    id: "overview-violet",
    route: "/",
    accent: "violet",
    watch: ["apps/playground/src/routes/index.tsx", "apps/playground/src/accents.css", ...TOKENS],
    alt: "The same overview with a violet accent",
  },
  {
    id: "overview-orange",
    route: "/",
    accent: "orange",
    watch: ["apps/playground/src/routes/index.tsx", "apps/playground/src/accents.css", ...TOKENS],
    alt: "The same overview with an orange accent",
  },
  {
    id: "table",
    route: "/ref/parts",
    watch: ["apps/playground/src/routes/ref/parts.tsx", ...TOKENS],
    alt: "Parts table with saved views, filters and summary figures",
  },
  {
    id: "board",
    route: "/ref/parts",
    watch: ["apps/playground/src/routes/ref/parts.tsx", ...TOKENS],
    alt: "The same parts as a board, one column per replenishment state",
    prepare: (page) => page.getByRole("tab", { name: /^Replenishment/ }).click(),
  },
  {
    id: "charts",
    route: "/charts",
    watch: ["apps/playground/src/routes/charts.tsx", ...TOKENS],
    alt: "Charts page with a price history and training load",
  },
  {
    id: "chat",
    route: "/ref/assistant",
    watch: ["apps/playground/src/routes/ref/assistant.tsx", ...TOKENS],
    alt: "AI chat that answers with a table and asks for approval",
  },
  {
    id: "phone-list",
    route: "/ref/mail",
    watch: ["apps/playground/src/routes/ref/mail.tsx", ...TOKENS],
    alt: "Mail list, with the open conversation beside it on a wide screen",
    prepare: async (page, viewport) => {
      if (viewport === "desktop") await page.locator('[data-mail-open="mail-1"]').click();
    },
  },
  {
    id: "form",
    route: "/kit/forms/whole",
    watch: ["apps/playground/src/routes/kit/forms/whole.tsx", ...TOKENS],
    alt: "A dialog form that creates a record, over the list it adds to",
    prepare: async (page) => {
      await page.getByRole("button", { name: "New service" }).click();
    },
  },
  {
    id: "forms",
    route: "/ref/settings",
    watch: ["apps/playground/src/routes/ref/settings.tsx", ...TOKENS],
    alt: "Settings form with choice cards, a stepper and a select",
    prepare: async (page, viewport) => {
      if (viewport === "phone") await page.getByRole("link", { name: "Reordering" }).click();
    },
  },
  // the room's interface harness on its own fixture, never a live room; the harness mounts by its query
  {
    id: "fpp-room",
    source: "fpp-room",
    route: "/test/ui/index.html?state=round--revealed",
    watch: ["apps/room/src", "apps/room/test/ui"],
    alt: "The Free Planning Poker room after the reveal: every vote, the result and the spread",
    // the ready marker and the layout the harness's own mount waits for
    prepare: async (page, viewport) => {
      const phone = viewport === "phone";
      await page
        .getByTestId(phone ? "phone-outcome" : "result")
        .first()
        .waitFor();
      await page.locator(`[data-testid=room][data-layout=${phone ? "narrow" : "wide"}]`).waitFor();
    },
  },
  {
    id: "console",
    source: "console",
    route: "/",
    watch: ["apps/console/src"],
    alt: "The Software Factory console: the roadmap of each plan, how long the queue lasts and what waits on the owner",
  },
  {
    id: "obsidian",
    source: "obsidian",
    route: "/Garden/Planting%20plan",
    watch: ["apps/demo/src", "packages"],
    alt: "The basalt-ui-obsidian reader with its file tree beside an open note",
  },
  // the workspace seeds made-up sample drawings on a first visit: open one, never a real drawing
  {
    id: "draw",
    source: "draw",
    route: "/",
    watch: ["apps/web/src", "packages/basalt-ui-draw/src/react"],
    alt: "The basalt-ui-draw workspace with a made-up flow diagram open",
    prepare: async (page) => {
      await page.locator('a[href^="/d/"]').first().click();
      await page.locator(".excalidraw canvas").first().waitFor({ state: "visible" });
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
    },
  },
];

export type PictureFile = {
  viewport: Viewport;
  scheme: (typeof SCHEMES)[number];
  format: (typeof FORMATS)[number];
  file: string;
  /** Pixels; the CSS size is half. */
  width: number;
  height: number;
  bytes: number;
};

export type Picture = {
  id: string;
  /** The short commit of the other repo the page was built from. */
  source?: string;
  /** A playground picture: the hash of its watched files when it was taken (proof/stale.ts). */
  watch?: string;
  route: string;
  alt: string;
  accent: "blue" | "violet" | "orange";
  files: PictureFile[];
};

const fileName = (id: string, viewport: string, scheme: string, format: string): string =>
  `${id}-${viewport}-${scheme}.${format}`;

export const expectedFiles = (): string[] =>
  SHOTS.flatMap((shot) =>
    Object.keys(VIEWPORTS).flatMap((viewport) =>
      SCHEMES.flatMap((scheme) =>
        FORMATS.map((format) => fileName(shot.id, viewport, scheme, format)),
      ),
    ),
  );

async function encode(png: Uint8Array, format: (typeof FORMATS)[number]): Promise<Uint8Array> {
  for (const quality of QUALITIES) {
    const out = await new Bun.Image(png)[format]({ quality }).bytes();
    if (out.length <= MAX_BYTES) return out;
  }
  throw new Error(`proof: a ${format} stays over ${MAX_BYTES} bytes at the lowest quality`);
}

type Served = { source: Source; server: DistServer };

/** Takes the given shots into `dir`. All of SHOTS replaces the folder; a part of them leaves the other files alone. */
export async function capturePictures(
  dir: string,
  shots: readonly Shot[] = SHOTS,
): Promise<Picture[]> {
  const { chromium } = await import("playwright-core");
  const served = new Map<SourceName, Served>();
  const pictures: Picture[] = [];
  let browser: Browser | undefined;
  try {
    // every source first: a build that fails leaves the committed pictures where they are
    for (const { source: name = "playground" } of shots) {
      if (served.has(name)) continue;
      const source = await resolveSource(name);
      served.set(name, { source, server: serveDist(source.dist) });
    }
    browser = await chromium.launch();
    if (shots === SHOTS) rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    for (const { id, source: name = "playground", route, watch, alt, accent, prepare } of shots) {
      const { source, server } = served.get(name)!;
      const files: PictureFile[] = [];
      for (const viewport of Object.keys(VIEWPORTS) as Viewport[]) {
        for (const scheme of SCHEMES) {
          const size = VIEWPORTS[viewport];
          const context = await browser.newContext({
            viewport: size,
            deviceScaleFactor: SCALE,
            isMobile: viewport === "phone",
            hasTouch: viewport === "phone",
            colorScheme: scheme,
            reducedMotion: "reduce",
            timezoneId: "Europe/Berlin",
            // a source's own worker would answer past the mock and cache across runs
            serviceWorkers: "block",
          });
          await context.addInitScript(
            ([theme, appearance]) => {
              localStorage.setItem("basalt:scheme", theme!);
              if (appearance) localStorage.setItem("basalt:appearance", appearance);
            },
            [scheme, accent ? JSON.stringify({ accent }) : ""],
          );
          const page = await context.newPage();
          const errors: string[] = [];
          page.on("pageerror", (error) => errors.push(error.message));
          await source.mock?.(page, errors);
          await page.goto(server.origin + route, { waitUntil: "networkidle" });
          await prepare?.(page, viewport);
          await page.mouse.move(0, 0);
          await page.evaluate(() => document.fonts.ready.then(() => undefined));
          // the chart readouts and the pane that a click opens settle after the network does
          await page.waitForTimeout(900);
          const png = await page.screenshot({ animations: "disabled", caret: "hide" });
          if (errors.length > 0) throw new Error(`proof: ${route} threw ${errors.join("; ")}`);
          for (const format of FORMATS) {
            const bytes = await encode(png, format);
            const file = fileName(id, viewport, scheme, format);
            writeFileSync(join(dir, file), bytes);
            files.push({
              viewport,
              scheme,
              format,
              file,
              width: size.width * SCALE,
              height: size.height * SCALE,
              bytes: bytes.length,
            });
          }
          await context.close();
        }
      }
      const commit =
        source.commit === undefined ? { watch: watchHash(ROOT, watch) } : { source: source.commit };
      pictures.push({ id, ...commit, route, alt, accent: accent ?? "blue", files });
      console.log(`proof: ${id}`);
    }
  } finally {
    await browser?.close();
    for (const { source, server } of served.values()) {
      server.stop();
      await source.remove();
    }
  }
  return pictures;
}
