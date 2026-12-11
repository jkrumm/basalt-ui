/**
 * The pictures: built playground pages in headless Chromium, at a desktop and a phone width, 2x, both schemes, each as
 * AVIF and WebP under MAX_BYTES. Playwright is loaded on capture alone, so the check needs no browser.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright-core";

import { serveDist } from "../../../../scripts/evidence/serve";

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

type Shot = {
  id: string;
  route: string;
  alt: string;
  accent?: "violet" | "orange";
  /** Brings the page to the state worth showing. */
  prepare?: (page: Page, viewport: Viewport) => Promise<unknown>;
};

/** With the rail open the saved-view tabs of the parts table run out of room at 1440. */
const collapseRail = async (page: Page, viewport: Viewport): Promise<void> => {
  if (viewport === "desktop") {
    await page
      .getByRole("button", { name: /sidebar/i })
      .first()
      .click();
  }
};

export const SHOTS: readonly Shot[] = [
  {
    id: "dashboard",
    route: "/kit/dashboard",
    alt: "Dashboard with a price chart colored by a score and a table of cycle returns",
  },
  // the accent seeds are shown on the overview: the Dashboard's chart colors barely follow the accent
  { id: "overview", route: "/", alt: "Company overview with key figures, a bar chart and lists" },
  {
    id: "overview-violet",
    route: "/",
    accent: "violet",
    alt: "The same overview with a violet accent",
  },
  {
    id: "overview-orange",
    route: "/",
    accent: "orange",
    alt: "The same overview with an orange accent",
  },
  {
    id: "table",
    route: "/ref/parts",
    alt: "Parts table with saved views, filters and summary figures",
    prepare: collapseRail,
  },
  {
    id: "board",
    route: "/ref/parts",
    alt: "The same parts as a board, one column per replenishment state",
    prepare: async (page, viewport) => {
      await collapseRail(page, viewport);
      await page.getByRole("tab", { name: /^Replenishment/ }).click();
    },
  },
  { id: "charts", route: "/charts", alt: "Charts page with a price history and training load" },
  {
    id: "chat",
    route: "/ref/assistant",
    alt: "AI chat that answers with a table and asks for approval",
  },
  {
    id: "phone-list",
    route: "/ref/mail",
    alt: "Mail list, with the open conversation beside it on a wide screen",
    prepare: async (page, viewport) => {
      if (viewport === "desktop") await page.locator('[data-mail-open="mail-1"]').click();
    },
  },
  {
    id: "forms",
    route: "/ref/settings",
    alt: "Settings form with choice cards, a stepper and a select",
    prepare: async (page, viewport) => {
      if (viewport === "phone") await page.getByRole("link", { name: "Reordering" }).click();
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

/** Replaces every picture in `dir` from the built playground (apps/playground/dist). */
export async function capturePictures(dir: string): Promise<Picture[]> {
  const { chromium } = await import("playwright-core");
  const server = serveDist(join(import.meta.dir, "../../../playground/dist"));
  const browser = await chromium.launch();
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const pictures: Picture[] = [];
  try {
    for (const { id, route, alt, accent, prepare } of SHOTS) {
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
      pictures.push({ id, route, alt, accent: accent ?? "blue", files });
      console.log(`proof: ${id}`);
    }
  } finally {
    await browser.close();
    server.stop();
  }
  return pictures;
}
