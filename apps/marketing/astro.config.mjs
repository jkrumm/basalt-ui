import { existsSync, readdirSync, readFileSync } from "node:fs";
import mdx from "@astrojs/mdx";
import react from "@astrojs/react";
import sitemap from "@astrojs/sitemap";
import { basaltAstro, basaltSearch, basaltShiki } from "basalt-ui/astro";
import { defineConfig } from "astro/config";
import { unified } from "@astrojs/markdown-remark";

/** The day each article last changed (`updated`, else `date`), by slug: the lastmod of its sitemap entry. */
function articleDays() {
  const dir = new URL("./src/articles/", import.meta.url);
  return Object.fromEntries(
    readdirSync(dir)
      .filter((name) => name.endsWith(".mdx"))
      .map((name) => {
        const front = readFileSync(new URL(name, dir), "utf8").split("---")[1] ?? "";
        const read = (key) =>
          new RegExp(`^${key}:\\s*["']?(\\d{4}-\\d{2}-\\d{2})`, "m").exec(front)?.[1];
        return [name.replace(/\.mdx$/, ""), read("updated") ?? read("date")];
      }),
  );
}

/**
 * The day of the last commit of each source file, from scripts/lastmod.ts. Empty when the file is not
 * there (a shallow clone, a local build): an entry then has no lastmod, never a wrong one.
 */
function commitDays() {
  const file = new URL("./lastmod.json", import.meta.url);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
}

/** The docs pages by their address: a front matter `slug` overrides the file name. */
function docSources() {
  const dir = new URL("./src/content/docs/docs/", import.meta.url);
  return Object.fromEntries(
    readdirSync(dir)
      .filter((name) => name.endsWith(".mdx"))
      .map((name) => {
        const front = readFileSync(new URL(name, dir), "utf8").split("---")[1] ?? "";
        const slug = /^slug:\s*["']?docs\/([\w-]+)/m.exec(front)?.[1] ?? name.replace(/\.mdx$/, "");
        return [`/docs/${slug}`, `apps/marketing/src/content/docs/docs/${name}`];
      }),
  );
}

/** The repository files a page may be made from, the first that has a day wins. */
function sourcesOf(path, docs) {
  const page = path.replace(/\/$/, "");
  const part = /^\/docs\/parts\/([\w-]+)$/.exec(page)?.[1];
  if (part !== undefined) return [`packages/basalt-ui/docs/${part}.md`];
  if (page === "/changelog") return ["packages/basalt-ui/CHANGELOG.md"];
  const guide = /^\/guides\/([\w-]+)$/.exec(page)?.[1];
  if (guide !== undefined) return [`apps/marketing/src/guides/${guide}.mdx`];
  if (docs[page] !== undefined) return [docs[page]];
  const pages = `apps/marketing/src/pages${page}`;
  return [`${pages}.astro`, `${pages}/index.astro`];
}

/** Adds `lastmod`: an article's from its front matter, every other page's from its source file's last commit. */
function withLastmod(articles, commits, docs) {
  const newest = Object.values(articles).toSorted().at(-1);
  return (item) => {
    const path = new URL(item.url).pathname;
    const day = path.startsWith("/articles/")
      ? path === "/articles/"
        ? newest
        : articles[path.replace(/^\/articles\/|\/$/g, "")]
      : sourcesOf(path, docs)
          .map((source) => commits[source])
          .find((found) => found !== undefined);
    if (day !== undefined) item.lastmod = new Date(day).toISOString();
    return item;
  };
}

/**
 * Serves the package's part docs as pages: drops the first depth-1 heading (the page prints the title itself), puts
 * "## Example" before the other sections and points a link to a sibling doc (`stat-card.md#slots`) at its page. Acts on those files only.
 */
function remarkPartDocs() {
  const sibling = /^([a-z0-9-]+)\.md(#.*)?$/;
  return (tree, file) => {
    if (!file.path?.includes("/packages/basalt-ui/docs/")) return;
    const first = tree.children.findIndex((node) => node.type === "heading" && node.depth === 1);
    if (first !== -1) tree.children.splice(first, 1);
    const section = (node) => node.type === "heading" && node.depth === 2;
    const top = tree.children.findIndex(section);
    const from = tree.children.findIndex(
      (node) => section(node) && node.children.map((child) => child.value).join("") === "Example",
    );
    if (from > top) {
      let to = from + 1;
      while (
        to < tree.children.length &&
        !(tree.children[to].type === "heading" && tree.children[to].depth <= 2)
      )
        to += 1;
      tree.children.splice(top, 0, ...tree.children.splice(from, to - from));
    }
    const walk = (node) => {
      if (node.type === "link" || node.type === "definition") {
        const match = sibling.exec(node.url);
        if (match) node.url = `/docs/parts/${match[1]}/${match[2] ?? ""}`;
      }
      for (const child of node.children ?? []) walk(child);
    };
    walk(tree);
  };
}

export default defineConfig({
  site: "https://basalt-ui.com",
  server: { port: 7711, host: false },
  // Astro's own prefetch puts a module script on every page. The site keeps its static pages at zero
  // client JavaScript (site-budgets.json).
  prefetch: false,
  // Every fence of an MDX page: highlighted at build time, drawn by SiteCodeBlock (siteMdxComponents).
  markdown: { shikiConfig: basaltShiki, processor: unified({ remarkPlugins: [remarkPartDocs] }) },
  integrations: [
    react(),
    // Tailwind 4, basalt-ui/static.css, the three faces (Astro Fonts API), the head scripts and a
    // share image per page. `crawl` writes robots.txt, llms.txt and a Markdown twin of each docs and
    // guide page.
    basaltAstro({
      speculation: "prefetch",
      shareImages: { mark: "public/apple-touch-icon.png" },
      crawl: {
        disallow: [],
        headIssues: "error",
        llms: {
          title: "Basalt UI",
          summary:
            "React UI framework for agents. Live demo: https://basalt-ui.com/demo/. Every component: https://basalt-ui.com/components/. Blocks install with basalt-ui add.",
        },
        twins: {
          "src/content/docs": "/",
          "src/guides": "/guides/",
          "src/articles": "/articles/",
          "../../packages/basalt-ui/docs": "/docs/parts/",
        },
      },
    }),
    // The Pagefind index of the docs, guides and articles, which the header's search reads.
    basaltSearch(),
    // The lab pages (/lab), the demo app (/demo) and the /docs redirect are not for search engines.
    sitemap({
      filter: (page) => !/^\/(lab|demo)(\/|$)|^\/docs\/$/.test(new URL(page).pathname),
      serialize: withLastmod(articleDays(), commitDays(), docSources()),
    }),
    mdx(),
  ],
  vite: {
    // Both doors: the local *.test vhost and the mini's clean tailnet door.
    // Caddy passes the original Host through, so an unlisted name is a 403,
    // not a fallback — see dotfiles/scripts/caddy-tailnet.sh.
    server: {
      allowedHosts: ["basalt.test", "basalt.mini.jkrumm.com"],
      // Dev only: the factory's marks listener. The path is unchanged.
      proxy: { "/marks": "http://127.0.0.1:7796" },
    },
  },
});
