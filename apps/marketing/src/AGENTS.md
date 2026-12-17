# apps/marketing/src: rules for a page

The root `apps/marketing/AGENTS.md` points here. Read this before changing a page, component, island, layout or guide under `src/`.

- Render a basalt part with no `client:` directive. A part that needs one is the `DataTable` or `Chart` tag
  (their directive is the tag's `interactive` and `load` props), or belongs in `src/islands/`:
  `client:visible` below the fold, `client:idle` above it when not urgent, `client:load` only for
  the first tap, `client:only="react"` only for a part that measures its box (a chart), with a
  fallback of the same height.
- One `BasaltProvider` per island, never around the page; parts that share state share an island.
- A node passed to a part is a named slot (`<Fragment slot="meta">`), never JSX inside an object
  prop: Astro hands that over as an Astro template and the build fails.
- Keep every URL: the site is linked from npm, GitHub and search results.
- `prefetch` stays off: Astro's own prefetch puts a module script on every page. Link prefetch is the speculation rules: `basaltAstro({ speculation: 'prefetch' })` writes the file, and `nginx.conf` sends the `Speculation-Rules` header on `location /`.

## How it is wired

- `astro.config.mjs`: `integrations: [react(), basaltAstro(), sitemap(...), mdx()]`. `basaltAstro()` from
  `basalt-ui/astro` adds `@tailwindcss/vite`, injects its generated `.basalt/sources.css` (`basalt-ui/static.css`
  and the `@source` lines of what the site's basalt imports reach) on every page, registers the three faces
  with the Astro Fonts API, inlines the scheme script and the parts' listeners in the head, and fails the
  build on a part that needs JavaScript rendered outside an island.
  Never add `tailwindcss()` to `vite.plugins` by hand: the integration adds it once.
- `basaltAstro({ crawl })` writes `robots.txt`, `llms.txt` and the Markdown twins at build time, and `basaltAstro()` copies `@astrojs/sitemap`'s index to `sitemap.xml`: never add one to
  `public/` (the build refuses to overwrite it). A new content folder gets its own `twins` row.
- `src/layouts/Layout.astro` is the one layout for every page, docs included: `<SiteHead>` and `<BasaltFonts />` in the head,
  `SiteHeader`, `SiteFooter`, `ThemeSwitch`. Links and every visible word live in `src/lib/site.ts`;
  a part takes its words as props, never from basalt.
- Under `/docs/`, `/guides/` and `/articles/` the layout puts `SiteSearch.astro` (`basalt-ui/astro`: a static button, React only once it is used) first in the header's actions, over the index `basaltSearch()` writes (an article with no island of its own turns it off, below). Every other page stays without it and at zero module JavaScript.
- `/docs/*` are the `docs` collection (`src/content/docs/docs/*.mdx`: `title`, `description`, `group`, `order`). `pages/docs/[...slug].astro` renders one in `SiteArticle` with `siteDocsNav` groups; `/docs` redirects.
- `/docs/parts/*` is the part reference: the `parts` collection (`src/content.config.ts`) is a glob over `packages/basalt-ui/docs/*.md`, so a part's doc is its page with no copy here (one page per file, plus the index by area and a Guides section for the docs that hold no part). `remarkPartDocs` in `astro.config.mjs` drops each file's first `#` heading and points a `x.md` link at `/docs/parts/x`; the package docs stay untouched. `partHref` and `docHref` in `src/lib/areas.ts` are the one place a part's page address is made (the remark rewrite spells the same prefix), `/components`, the docs and the header link to these pages, and the words are `PART_LABELS` in `src/lib/site.ts`. The pages join the search index and the sitemap; a live example is not built (a docs page allows one island, `scripts/head.test.ts`).
- `/guides/*` are the `guides` collection (`src/content.config.ts`: a glob over `src/guides/*.mdx`, front matter
  `title`, `description`, `date`, `order`). Adding a guide is adding one MDX file: `pages/guides/[...slug].astro` renders it
  in `SiteArticle` with `SiteNav` as the sidebar, the headings as the TOC, the reading time and the pager from the
  collection, and `siteMdxComponents(...)`, `Chart` and `DataTable` as its components. `/guides` lists them with
  `SitePostList`; `/changelog` is `SiteChangelog` over `src/lib/changelog.ts`, which reads the package's CHANGELOG.md.
  Raw Markdown is styled by element through `.basalt-prose`, and `<SiteCallout>`, `<Steps>` and `<Figure>` need no import.
- `Layout.astro` writes the head with `SiteHead` (canonical, Open Graph, icons, theme color; `SITE` as structured data on `/`; article and breadcrumb JSON-LD for a guide).
- `/` is the design session's page (`docs/landing/round-3.md`): words and data in `src/components/hand/`, islands in `src/islands/hand/`, the stylesheet `hand.css` inlined by the page (`?raw`). The hero, the table, the chart wall and the parts wall are live islands over the made-up company in `hand/data.ts`; four of them are tagged `data-shot-picture`, so the shot word gates do not count their live text as prose. It is in `SCRIPTED` with its own `landingIslandsGzip` ceiling (the page's island closure). The generated mark (`public/hand/`) is the brand picture of every page (`Layout.astro`) and the source of `public/favicon.ico` and `public/apple-touch-icon.png`: `bun apps/marketing/scripts/brand-icons.ts` rewrites both. Its waivers each name the design session.
  The page before it is `/lab/r2` (landing variant B, `src/components/landing-b/`; zero JavaScript, `docs/landing/round-2.md`), and before that `/lab/before` (`src/lib/landing.ts`, `src/components/HeroConsole.tsx`): two `client:visible` islands, `LiveTable` and `LinkedData`, so it is in `SCRIPTED`.
- `/components` is the showcase of every part with an import path, by area: the areas are `src/lib/areas.ts`, their words and
  pictures `src/components/components-lab/words.ts`, the parts come from `basalt-ui parts --json` at build time
  (`src/lib/parts.ts`), so no count is typed (the `AREA_FEATURED` names are typed and `components.test.ts` fails on one that is not a part). An overview map, then a band per area with two captures
  (`AREA_SHOTS`: a main and a side one, the side hidden under 40rem; Static and Base have none, the live parts wall is Base's), its
  key parts as chips (`AREA_FEATURED`, a test fails when a name is not a part of the area) and the full list closed, each part a
  link to its reference page (`/docs/parts/<stem>`, `docHref`) with its `useWhen` line;
  the counts are `data-count` and `data-count-others` attributes the head test reads. A
  picture there or on a landing page is `<ProofShot id>` over `src/data/proof.json`; it draws `SitePicture`, which follows
  the theme switch (`viewport` pins the phone or desktop capture, for a narrow tile). `scripts/head.test.ts` (CI, on
  the built site) fails on any dead link, anchor or `/demo/` route.
- Umami events on `/` are `data-umami-event` attributes on the page's own links and buttons, with `data-umami-event-section` (`hero`, `close`, `header`) naming where each sits; no script of ours. The main rate is `copy_agent_prompt` per visit. Live on `/`: `copy_agent_prompt` and `open_demo` (sections `hero` and `close`), `github_click` and `docs_open` (section `header`: the header's links; `SiteLink` passes `data-*` through). `scripts/events.test.ts` checks the built page.
- `/lab/` lists the versions that are not live (`/lab/before`, `/lab/r2`, `/lab/a`, `/lab/c`, `/lab/identity-a`, `-b`, `-c`, `/lab/palette`): every page under it is noindex, outside
  the sitemap and the navigation.
- `/lab/identity-a`, `-b`, `-c` are the three identity directions (`src/components/identity/`, verdict `docs/landing/identity.md`): one record each in
  `directions.ts` drawn by `IdentityPage.astro`; the page inlines `identity.css` (`?raw`), so no page but these three pays for it. Every accent is a
  `color-mix` of palette tokens and basalt-black is the ink multiplied over the canvas: the site's stylesheet law admits no authored colour and no scheme fork.
- `/lab/palette` (rounds two and three of the design session) puts series palette candidates side by side for the owner to pick:
  the candidates are data (`src/components/palette/candidates.json`: each source's hues fitted to 3:1 in light, muted to one
  lightness band in dark), the charts get them as `{ light, dark }` series pairs, beside the neutral single-series default.
  The input border is the shipped token, so its card shows it as it is.
  It is in `SCRIPTED`.
- `/lab/c` is landing variant C (`src/components/landing-c/`, its record `docs/design/landing-lab-c.md`): noindex, outside
  the sitemap and the navigation, one seed-switch island (`src/islands/SeedSwitch.tsx`). Its pictures are
  `landing-c/Shot.astro`: a crop, and either a fixed scheme or `SitePicture` for one that follows the switch.
- `/charts` shows the chart kinds: the sparkline strip and the ranked list render with no directive (`src/components/ChartsStatic.tsx`), the lines, bars, heat grid and waterfall are the site's one hand-written island (`src/islands/ChartGallery.tsx`, one `client:only` island so React ships once). A chart card in a content column is the flat card (`flat`), as the `Chart` tag draws it. Its chart, card and table
  classes reach the sheet through `basaltAstro()`'s generated sources, never a hand-written `@source` line.
- MDX pages take `Tabs`, `Tab`, `Form`, `Field` and `SubmitButton` from `siteMdxComponents(...)`, which render
  with no JavaScript; `DataTable` and `Chart` are the package's `basalt-ui/astro/mdx/*.astro` tags, added to
  `components` by the page. A guide's own body ships no module
  script (`/guides/islands-in-mdx` carries the two islands); the header's search script is the one of the others (`scripts/head.test.ts` holds it: the measure script's zero-JS row skips these sections). `/guides/what-needs-no-script` shows the parts that
  ship none (stat cards, a static table, tabs, a note), each marked `ModeTag` static, enhanced or island. Every
  guide is held at a layout shift of 0 (`guideCls`): a `Chart` waits behind its own card loading, never a box.
- `/articles/*` are the `articles` collection (a glob over `src/articles/*.mdx`, front matter `title`, `description` (at most 140 characters), `date`, `cover` (a picture id in `src/data/proof.json`, shown on the card), optional `updated`, `featured`, `tags`). Every article but `what-a-static-page-costs` ships zero module JavaScript: no island in the body and no search in the header, held by `measure --check` (`SCRIPTED`) and `scripts/head.test.ts`: `pages/articles/[...slug].astro` renders it in `SiteArticle` with the breadcrumb, the author's page, both dates and three related entries (other articles, then guides); `/articles` lists them as cards, featured first, each with its `cover` picture and its `description` (the generated share image stays the `og:image`); `/articles/rss.xml` is the feed (`@astrojs/rss`); `astro.config.mjs` gives the list and each article a sitemap `lastmod` from `updated`, else `date`. `what-a-static-page-costs` reads `docs/v3/verdicts/astro-matrix.json` through `src/lib/matrix.ts` (the Dockerfile copies the file); `scripts/articles.test.ts` runs every `jq` command of that article. Its page is in `SCRIPTED`, its islands count toward `mdxIslandsGzip` and its layout shift is held at 0 like a guide's.
- A fence in any MDX page is highlighted at build time by `basaltShiki` and drawn by `SiteCodeBlock`.
