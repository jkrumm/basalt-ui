/// <reference types="bun" />
/**
 * Three computed checks on every built reading page of basalt-ui.com, reported and never judged: a fence of the
 * source with no code block on the page, a column whose left edge is not the header's, and a header whose
 * items differ from the ones on /docs/introduction. It is guidance for a reviewer, not a gate (L1).
 *
 *   bun apps/marketing/scripts/reading.ts            # one line per finding, exit 0
 *   bun apps/marketing/scripts/reading.ts --strict   # exit 1 when it printed a line
 *
 * Line format: `<route> <fence|edge|header> <what differs>`; under GitHub Actions each line is also a
 * `::warning title=reading::` annotation. Run `bun run build` in apps/marketing first. One viewport, 1440x900.
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const APP = join(import.meta.dir, "..");
const DIST = join(APP, "dist");
const SECTIONS = ["docs", "guides", "articles", "changelog"] as const;
/** The header every page is compared with: it carries every item a reading page's header may. */
const BASELINE = "/docs/introduction/";
/** Pixels two left edges may differ by before they count as two edges. */
const TOLERANCE = 1;

export type Finding = { route: string; kind: "fence" | "edge" | "header"; what: string };

/**
 * The code blocks a source file writes: a fence opens on a line of three or more backticks (indented or not,
 * as inside a tab) and closes on a line of at least as many with nothing after them; a fence left open runs
 * to the end of the file and still renders one block.
 */
export function fenceCount(source: string): number {
  let blocks = 0;
  let open = 0;
  for (const line of source.split("\n")) {
    const run = /^\s*(`{3,})(.*)$/.exec(line);
    if (run === null) continue;
    const ticks = run[1]?.length ?? 0;
    if (open === 0) {
      open = ticks;
      blocks += 1;
    } else if (ticks >= open && (run[2] ?? "").trim() === "") open = 0;
  }
  return blocks;
}

/** What one list has that the other lacks, each item once. */
export function listDifference(
  list: readonly string[],
  baseline: readonly string[],
): { missing: string[]; extra: string[] } {
  const have = new Set(list);
  const want = new Set(baseline);
  return {
    missing: [...want].filter((item) => !have.has(item)),
    extra: [...have].filter((item) => !want.has(item)),
  };
}

/** A tab panel whose only child is a bare `code`: the pill of an inline span where a code block belongs. */
export function bareCodePanel(childTags: readonly string[]): boolean {
  return childTags.length === 1 && childTags[0]?.toLowerCase() === "code";
}

/** The edge finding text, or undefined when the two edges are one within the tolerance. */
export function edgeDifference(header: number, column: number): string | undefined {
  const gap = Math.round(column - header);
  if (Math.abs(gap) <= TOLERANCE) return undefined;
  return `header brand starts at x ${Math.round(header)}, the column at x ${Math.round(column)} (${gap > 0 ? "+" : ""}${gap} px)`;
}

/** A page that only forwards (`/docs/` to its first page) is no reading page. */
const isRedirect = (file: string): boolean =>
  /http-equiv=["']?refresh/i.test(readFileSync(file, "utf8"));

function htmlFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) htmlFiles(path, out);
    else if (name === "index.html" && !isRedirect(path)) out.push(path);
  }
  return out;
}

const routeOf = (file: string): string => `/${relative(DIST, file).replace(/index\.html$/, "")}`;

/** Every reading route of the built site; of the 300 generated part pages only the first. */
export function readingRoutes(all: readonly string[]): string[] {
  const routes = all.filter((r) => SECTIONS.some((s) => r.startsWith(`/${s}/`)));
  const parts = routes.filter((r) => r.startsWith("/docs/parts/") && r !== "/docs/parts/");
  return routes.filter((r) => !parts.includes(r) || r === parts[0]);
}

/** The MDX file a route is written in, or undefined for a page that has none (an index, the changelog, a part). */
export function sourceOf(route: string): string | undefined {
  const [, section, slug, ...rest] = route.split("/");
  if (slug === undefined || slug === "" || rest.some((s) => s !== "")) return undefined;
  if (section === "guides") return join(APP, "src/guides", `${slug}.mdx`);
  if (section === "articles") return join(APP, "src/articles", `${slug}.mdx`);
  if (section !== "docs") return undefined;
  const dir = join(APP, "src/content/docs/docs");
  const own = join(dir, `${slug}.mdx`);
  if (existsSync(own)) return own;
  // A docs page may override its address with a `slug` in its front matter, written with or without the `docs/` the route adds.
  return readdirSync(dir)
    .filter((f) => f.endsWith(".mdx"))
    .map((f) => join(dir, f))
    .find((f) =>
      new RegExp(`^slug:\\s*["']?(?:docs/)?${slug}["']?\\s*$`, "m").test(readFileSync(f, "utf8")),
    );
}

type Reading = {
  codeBlocks: number;
  barePanels: number;
  brandLeft: number | undefined;
  columnLeft: number | undefined;
  items: string[];
};

/** Runs in the page: the numbers the three checks read. */
function readPage(): Reading {
  const visible = (rect: DOMRect): boolean => rect.width > 0 && rect.height > 0 && rect.right > 0;
  const header = document.querySelector('header[data-slot="site-header"]');
  const brand = header?.firstElementChild?.firstElementChild;
  const brandLeft = brand?.getBoundingClientRect().left;

  const lefts: number[] = [];
  const main = document.querySelector("main");
  const skip = ".sr-only, [hidden], [aria-hidden='true']";
  if (main !== null) {
    const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      if ((node.textContent ?? "").trim() === "") continue;
      if (node.parentElement?.closest(skip)) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      for (const rect of range.getClientRects()) if (visible(rect)) lefts.push(rect.left);
    }
    for (const el of main.querySelectorAll(
      'img, picture, svg, canvas, video, figure[data-slot="code-block"]',
    )) {
      if (el.closest(skip) !== null) continue;
      const rect = el.getBoundingClientRect();
      if (visible(rect)) lefts.push(rect.left);
    }
  }

  const items: string[] = [];
  for (const el of header?.querySelectorAll("a, button") ?? []) {
    if (!visible(el.getBoundingClientRect())) continue;
    const label =
      el.getAttribute("data-slot") ??
      ((el.textContent ?? "").trim() || el.getAttribute("aria-label")) ??
      "";
    items.push(`${el.tagName.toLowerCase()} ${label}`);
  }

  const barePanels = [...document.querySelectorAll('[role="tabpanel"]')].filter((panel) => {
    const tags = [...panel.children].map((c) => c.tagName);
    return tags.length === 1 && tags[0] === "CODE";
  }).length;
  return {
    codeBlocks: document.querySelectorAll('figure[data-slot="code-block"]').length,
    barePanels,
    brandLeft,
    columnLeft: lefts.length === 0 ? undefined : Math.min(...lefts),
    items,
  };
}

async function read(routes: readonly string[]): Promise<Map<string, Reading>> {
  const { chromium } = await import("playwright-core");
  const server = Bun.serve({
    port: 0,
    fetch(req) {
      const path = decodeURIComponent(new URL(req.url).pathname);
      const file = [join(DIST, path), join(DIST, path, "index.html")].find(
        (f) => existsSync(f) && statSync(f).isFile(),
      );
      return file === undefined
        ? new Response("not found", { status: 404 })
        : new Response(Bun.file(file));
    },
  });
  const browser = await chromium.launch();
  const out = new Map<string, Reading>();
  try {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 900 },
      colorScheme: "light",
    });
    for (const route of routes) {
      await page.goto(`http://localhost:${server.port}${route}`, { waitUntil: "load" });
      await page.evaluate(() => document.fonts.ready);
      out.set(route, await page.evaluate(readPage));
    }
  } finally {
    await browser.close();
    server.stop(true);
  }
  return out;
}

export function findings(readings: ReadonlyMap<string, Reading>): Finding[] {
  const out: Finding[] = [];
  const baseline = readings.get(BASELINE);
  if (baseline === undefined) throw new Error(`${BASELINE} is not in the built site`);
  for (const [route, page] of readings) {
    const source = sourceOf(route);
    if (source !== undefined) {
      const want = fenceCount(readFileSync(source, "utf8"));
      if (want !== page.codeBlocks) {
        out.push({
          route,
          kind: "fence",
          what: `${relative(APP, source)} writes ${want} fenced blocks, the page has ${page.codeBlocks} code blocks`,
        });
      }
    }
    if (page.barePanels > 0) {
      out.push({
        route,
        kind: "fence",
        what: `${page.barePanels} tab panel(s) hold a bare code, not a code block`,
      });
    }
    if (page.brandLeft === undefined) {
      out.push({ route, kind: "edge", what: "the page has no site header brand" });
    } else if (page.columnLeft !== undefined) {
      const gap = edgeDifference(page.brandLeft, page.columnLeft);
      if (gap !== undefined) out.push({ route, kind: "edge", what: gap });
    }
    const { missing, extra } = listDifference(page.items, baseline.items);
    if (missing.length + extra.length > 0) {
      const parts = [
        ...(missing.length > 0 ? [`lacks ${missing.join(", ")}`] : []),
        ...(extra.length > 0 ? [`adds ${extra.join(", ")}`] : []),
      ];
      out.push({ route, kind: "header", what: `${parts.join("; ")} against ${BASELINE}` });
    }
  }
  return out;
}

async function run(): Promise<void> {
  if (!existsSync(DIST))
    throw new Error("apps/marketing/dist is missing: run `bun run build` first");
  const routes = readingRoutes(htmlFiles(DIST).map(routeOf));
  const readings = await read(routes);
  const lines = findings(readings).map((f) => `${f.route} ${f.kind} ${f.what}`);
  const annotate = process.env.GITHUB_ACTIONS === "true";
  for (const line of lines) {
    console.log(line);
    if (annotate) console.log(`::warning title=reading::${line}`);
  }
  console.log(`reading: ${routes.length} pages, ${lines.length} findings`);
  if (lines.length > 0 && process.argv.includes("--strict")) process.exit(1);
}

/** A setup failure (no dist, no browser, no baseline page) is a warning like a finding: the step reports and never fails, unless `--strict`. */
async function main(): Promise<void> {
  try {
    await run();
  } catch (error) {
    const line = `reading: ${error instanceof Error ? error.message : String(error)}`;
    console.log(process.env.GITHUB_ACTIONS === "true" ? `::warning title=reading::${line}` : line);
    if (process.argv.includes("--strict")) process.exit(1);
  }
}

if (import.meta.main) await main();
