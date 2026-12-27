import { expect, test } from "bun:test";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

import { group } from "../src/lib/areas";
import { CHART_PREVIEWS, RECIPES } from "../src/lib/previews";
import { demoRoute, repoFile, sourceParts } from "./package-parts";

const dist = join(import.meta.dir, "..", "dist");
// The unit lane runs without a site build; CI's site job builds first and sets SITE_BUILT, so a
// missing dist fails there instead of skipping.
const unbuilt = !existsSync(dist) && !process.env.SITE_BUILT;

const pages = (): string[] =>
  readdirSync(dist, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".html"))
    .map((name) => join(dist, name));

const iconHrefs = (html: string): string[] =>
  [...html.matchAll(/<link\b[^>]*>/g)]
    .map((match) => match[0])
    .filter((tag) => /\brel="([^"]*icon[^"]*|manifest)"/.test(tag))
    .map((tag) => /\bhref="([^"]*)"/.exec(tag)?.[1] ?? "");

test.skipIf(unbuilt)("every icon and manifest a built page links exists in dist", () => {
  const missing: string[] = [];
  let linked = 0;
  for (const page of pages()) {
    for (const href of iconHrefs(readFileSync(page, "utf8"))) {
      linked += 1;
      if (!existsSync(join(dist, href))) missing.push(`${relative(dist, page)}: ${href}`);
    }
  }
  expect(linked).toBeGreaterThan(0);
  expect(missing).toEqual([]);
});

test.skipIf(unbuilt)("every indexable page names a share image of its own that exists", () => {
  const images: string[] = [];
  const bytes = new Set<string>();
  const missing: string[] = [];
  for (const page of pages()) {
    const html = readFileSync(page, "utf8");
    if (/<meta name="robots" content="[^"]*noindex/.test(html)) continue;
    const url = /<meta property="og:image" content="([^"]*)"/.exec(html)?.[1];
    const file = url === undefined ? undefined : join(dist, new URL(url).pathname);
    if (file === undefined || !existsSync(file)) {
      missing.push(`${relative(dist, page)}: ${url ?? "no og:image"}`);
      continue;
    }
    images.push(file);
    bytes.add(readFileSync(file).toString("base64"));
  }
  expect(missing).toEqual([]);
  expect(images.length).toBeGreaterThan(0);
  expect(new Set(images).size).toBe(images.length);
  expect(bytes.size).toBe(images.length);
});

test.skipIf(unbuilt)("every page's tracker counts basalt-ui.com alone", () => {
  const wrong: string[] = [];
  for (const page of pages()) {
    const html = readFileSync(page, "utf8");
    // a redirect (/docs) is no page of its own
    if (/http-equiv="refresh"/.test(html)) continue;
    const tags = html.match(/<script\b[^>]*\bdata-website-id=[^>]*>/g) ?? [];
    if (tags.length !== 1 || !tags[0]?.includes('data-domains="basalt-ui.com"'))
      wrong.push(relative(dist, page));
  }
  expect(wrong).toEqual([]);
});

// Needs lastmod.ts run before the build, in a clone with history (CI's site job). A plain local build has
// no lastmod.json and skips; with SITE_BUILT a missing one fails.
const undatedBuild = !existsSync(join(dist, "../lastmod.json")) && !process.env.SITE_BUILT;

test.skipIf(unbuilt || undatedBuild)("the sitemap dates its entries by their sources", () => {
  const xml = readFileSync(join(dist, "sitemap-0.xml"), "utf8");
  const days = [...xml.matchAll(/<lastmod>([^<]+)<\/lastmod>/g)].map((m) => m[1]?.slice(0, 10));
  expect(days.length).toBeGreaterThan(300);
  expect(new Set(days).size).toBeGreaterThan(1);
  const undated = [...xml.matchAll(/<url>(?:(?!<\/url>).)*<\/url>/g)]
    .map((m) => m[0])
    .filter((url) => !url.includes("<lastmod>"));
  expect(undated).toEqual([]);
});

/** Where a link leads inside the site: the file nginx serves and the anchor, or null for another host. */
function broken(page: string, href: string): string | null {
  if (/^(mailto:|data:|https?:)/.test(href)) {
    return repoFile(href) ? null : "no such file in the repository";
  }
  const url = new URL(href, `https://site/${relative(dist, page).replace(/index\.html$/, "")}`);
  // the demo is the playground, copied beside the site in the image only
  if (url.pathname.startsWith("/demo/")) {
    return demoRoute(url.pathname.slice("/demo".length).replace(/(.)\/$/, "$1"))
      ? null
      : "no such demo route";
  }
  const file = [url.pathname, `${url.pathname}/index.html`]
    .map((path) => join(dist, path))
    .find((path) => existsSync(path) && statSync(path).isFile());
  if (file === undefined) return "no such page or file";
  const anchor = decodeURIComponent(url.hash.slice(1));
  if (anchor === "" || !file.endsWith(".html")) return null;
  return readFileSync(file, "utf8").includes(`id="${anchor}"`) ? null : "no such anchor";
}

test.skipIf(unbuilt)("every link and picture of a built page resolves", () => {
  const dead: string[] = [];
  for (const page of pages()) {
    const html = readFileSync(page, "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    const links = [
      ...[...html.matchAll(/<(?:a|img)\b[^>]*?\s(?:href|src)="([^"]*)"/g)].map((m) => m[1] ?? ""),
      ...[...html.matchAll(/\ssrcset="([^"]*)"/g)].flatMap((m) =>
        (m[1] ?? "").split(",").map((entry) => entry.trim().split(" ")[0] ?? ""),
      ),
    ];
    for (const href of links) {
      const why = broken(page, href.replaceAll("&amp;", "&"));
      if (why !== null) dead.push(`${relative(dist, page)}: ${href} (${why})`);
    }
  }
  expect(dead).toEqual([]);
});

/** A link into the site ends in a slash: a file (a feed, a Markdown twin) and another host are left alone. */
const slashless = (page: string, href: string): boolean => {
  const url = new URL(href, `https://site/${relative(dist, page).replace(/index\.html$/, "")}`);
  if (url.host !== "site" && url.host !== "basalt-ui.com") return false;
  if (url.pathname.startsWith("/demo/")) return false;
  if (/\.[a-z0-9]+$/i.test(url.pathname)) return false;
  return !url.pathname.endsWith("/");
};

test.skipIf(unbuilt)("every link of a built page to a page of the site ends in a slash", () => {
  const bare: string[] = [];
  for (const page of pages()) {
    const html = readFileSync(page, "utf8").replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
    for (const match of html.matchAll(/<a\b[^>]*?\shref="([^"]*)"/g)) {
      const href = (match[1] ?? "").replaceAll("&amp;", "&");
      if (slashless(page, href)) bare.push(`${relative(dist, page)}: ${href}`);
    }
  }
  expect(bare).toEqual([]);
});

test.skipIf(unbuilt)("the components page counts what the package holds", async () => {
  const html = readFileSync(join(dist, "components/index.html"), "utf8");
  const shown = html
    .split("data-area=")
    .slice(1)
    .map((section) => ({
      id: /^"([a-z]+)"/.exec(section)?.[1],
      components: Number(/data-count(?:="[^"]*")?>(\d+)</.exec(section)?.[1]),
      others: Number(/data-count-others(?:="[^"]*")?>(\d+)</.exec(section)?.[1]),
    }));
  expect(shown).toEqual(
    group(await sourceParts()).map((area) => ({
      id: area.id,
      components: area.components.length,
      others: area.others.length,
    })),
  );
});

test.skipIf(unbuilt)(
  "llms.txt lists every docs, guide and article page, and each twin it names exists",
  () => {
    const llms = readFileSync(join(dist, "llms.txt"), "utf8");
    const listed = new Set(
      [...llms.matchAll(/\]\(https:\/\/basalt-ui\.com\/([^)]*)\)/g)].map((m) => m[1] ?? ""),
    );
    const sources = (folder: string): string[] =>
      readdirSync(join(import.meta.dir, "..", folder)).filter((name) => /\.mdx?$/.test(name));
    // coding-agents.mdx is served as /docs/agents (its frontmatter slug)
    const docs = sources("src/content/docs/docs").map(
      (name) => `docs/${name === "coding-agents.mdx" ? "agents" : name.replace(/\.mdx?$/, "")}.md`,
    );
    const guides = sources("src/guides").map((name) => `guides/${name.replace(/\.mdx?$/, "")}.md`);
    const articles = sources("src/articles").map(
      (name) => `articles/${name.replace(/\.mdx?$/, "")}.md`,
    );
    expect([...docs, ...guides, ...articles].filter((twin) => !listed.has(twin))).toEqual([]);
    expect(
      [...listed].filter((path) => path.endsWith(".md") && !existsSync(join(dist, path))),
    ).toEqual([]);
    expect(readFileSync(join(dist, "robots.txt"), "utf8")).toContain(
      "Sitemap: https://basalt-ui.com/sitemap-index.xml",
    );
  },
);

test.skipIf(unbuilt)("the search index holds every docs, guide and article page", () => {
  const sections = ["docs", "guides", "articles"];
  const expected = sections.flatMap((section) =>
    readdirSync(join(dist, section), { recursive: true, encoding: "utf8" }).filter(
      (name) => name.endsWith("index.html") && name !== "index.html",
    ),
  );
  const entry = JSON.parse(readFileSync(join(dist, "pagefind/pagefind-entry.json"), "utf8")) as {
    languages: Record<string, { page_count: number }>;
  };
  expect(Object.values(entry.languages).map((language) => language.page_count)).toEqual([
    expected.length,
  ]);
});

// The guides whose bodies carry islands on purpose; no other content page has one. The search is a
// static button with its own script, and an article with no island of its own leaves it out.
const MDX_ISLANDS = [
  "guides/islands-in-mdx/index.html",
  "articles/what-a-static-page-costs/index.html",
];

const SCRIPT_FREE_ARTICLE = /^articles\/(?!what-a-static-page-costs\/)[^/]+\/index\.html$/;

test.skipIf(unbuilt)(
  "search is no island, and only the indexed docs, guide and article pages carry its button",
  () => {
    const wrong: string[] = [];
    for (const page of pages()) {
      const name = relative(dist, page);
      const html = readFileSync(page, "utf8");
      const islands = new Set(
        [...html.matchAll(/<astro-island\b[^>]*?\scomponent-export="([^"]*)"/g)].map((m) => m[1]),
      );
      // /docs/ is a redirect, no page of its own
      const content = /^(docs|guides|articles)\//.test(name) && name !== "docs/index.html";
      const search = html.includes("data-basalt-search=");
      // a button whose script the bundler dropped would be dead
      if (search && !/<script type="module"/.test(html)) wrong.push(`${name}: no search script`);
      const ok =
        search === (content && !SCRIPT_FREE_ARTICLE.test(name)) &&
        (MDX_ISLANDS.includes(name) ||
          !content ||
          islands.size === 0 ||
          ((name.startsWith("docs/parts/") || name === "changelog/index.html") &&
            [...islands].every((i) => i === "PartPreview")));
      if (!ok) wrong.push(`${name}: ${[...islands].join(", ") || "no island"}`);
    }
    expect(wrong).toEqual([]);
  },
);

const partPage = (stem: string): string =>
  readFileSync(join(dist, "docs/parts", stem, "index.html"), "utf8");

const islandsIn = (html: string): string[] =>
  [...html.matchAll(/<astro-island\b[^>]*?\scomponent-export="PartPreview"/g)].map((m) => m[0]);

test.skipIf(unbuilt)("every chart kind's page opens on the part working", () => {
  const stems = [...CHART_PREVIEWS, "Sparkline"].map((name) =>
    name.replace(/(?<=[a-z])(?=[A-Z])/g, "-").toLowerCase(),
  );
  const bare = stems.filter((stem) => {
    const html = partPage(stem);
    return islandsIn(html.slice(0, html.indexOf("<h2 id="))).length !== 1;
  });
  expect(bare).toEqual([]);
});

test.skipIf(unbuilt)("a chart kind's page shows the recipes composed from it", () => {
  for (const [stem, recipes] of Object.entries(RECIPES))
    expect({ stem, islands: islandsIn(partPage(stem)).length }).toEqual({
      stem,
      islands: recipes.length + 1,
    });
});

test.skipIf(unbuilt)("every part page copies and links its Markdown twin", () => {
  const stems = readdirSync(join(dist, "docs/parts"), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name);
  const without = stems.filter((stem) => {
    const html = partPage(stem);
    const twin = `/docs/parts/${stem}.md`;
    return !(
      html.includes(`data-copy-page="${twin}"`) &&
      html.includes(`href="${twin}"`) &&
      existsSync(join(dist, twin))
    );
  });
  expect(stems.length).toBeGreaterThan(300);
  expect(without).toEqual([]);
  expect(
    readFileSync(join(dist, "docs/parts/sankey.md"), "utf8").match(/^## Signature/gm),
  ).toHaveLength(1);
});
