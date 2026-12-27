# apps/marketing/src: the route rules

Paths are from `apps/marketing/src/`, except `scripts/`, `public/` and `astro.config.mjs` (from `apps/marketing/`) and `apps/`, `packages/` and `docs/` (from the repo root). The route bullets of `src/AGENTS.md`, moved here. Not an AGENTS.md, on purpose: Astro builds every file under `src/pages/` as a page, so the notes sit beside that folder. Before adding, moving or deleting a route, Read this file: the route, its collection, its parts and the tests that name it.

## Routes

- `/docs/*` are the `docs` collection (`src/content/docs/docs/*.mdx`: `title`, `description`, `group`, `order`). `pages/docs/[...slug].astro` renders one in `SiteArticle` with `siteDocsNav` groups; `/docs` redirects.
- `/docs/parts/*` is the part reference: the `parts` collection (`src/content.config.ts`) is a glob over `packages/basalt-ui/docs/*.md`, so a part's doc is its page with no copy here (one page per file, plus the index by area and a Guides section for the docs that hold no part). `remarkPartDocs` in `astro.config.mjs` drops each file's first `#` heading and points a `x.md` link at `/docs/parts/x/`; the package docs stay untouched. `partHref` and `docHref` in `src/lib/areas.ts` are the one place a part's page address is made (the remark rewrite spells the same prefix), `/components`, the docs and the header link to these pages, and the words are `PART_LABELS` in `src/lib/site.ts`. The pages join the search index, the sitemap and the Markdown twins. A part with a preview opens on it (`PartPreview`, the one island a part page may carry, `scripts/head.test.ts`; which parts and recipes: `src/lib/previews.ts`).
- `/guides/*` are the `guides` collection (`src/content.config.ts`: a glob over `src/guides/*.mdx`, front matter
  `title`, `description`, `date`, `order`). Adding a guide is adding one MDX file: `pages/guides/[...slug].astro` renders it
  in `SiteArticle` with `SiteNav` as the sidebar, the headings as the TOC, the reading time and the pager from the
  collection, and `siteMdxComponents(...)`, `Chart` and `DataTable` as its components. `/guides` lists them with
  `SitePostList`; `/changelog` is `SiteChangelog` over `src/lib/changelog.ts`, which reads the package's CHANGELOG.md; above it one `PartPreview` island when `featuredPart` finds a drawable part opening an Added, else Changed, entry of the newest release (in `SCRIPTED` for that island).
  Raw Markdown is styled by element through `.basalt-prose`, and `<SiteCallout>`, `<Steps>` and `<Figure>` need no import.
- `/` is the design session's page (`docs/archive/landing/round-3.md`): words and data in `src/components/hand/`, islands in `src/islands/hand/`, the stylesheet `hand.css` inlined by the page (`?raw`). The hero, the guided session, the table, the chart wall and the parts wall are live islands over the made-up company in `hand/data.ts` (the table is `client:only`, so its page size is right on the first render, and `.hand-table-panel` holds its height per width: measure again after changing its rows or columns); four of them are tagged `data-shot-picture`, so the shot word gates do not count their live text as prose. It is in `SCRIPTED` with its own `landingIslandsGzip` ceiling (the page's island closure). The generated mark (`public/hand/`) is the brand picture of every page (`Layout.astro`) and the source of `public/favicon.ico` and `public/apple-touch-icon.png`: `bun apps/marketing/scripts/brand-icons.ts` rewrites both.
- `/components` is the showcase of every part with an import path, by area: the areas are `src/lib/areas.ts`, their words
  `src/components/components-lab/words.ts`, the parts come from `basalt-ui parts --json` at build time
  (`src/lib/parts.ts`), so no count is typed. A list of the areas, then a band per area: its key parts as chips
  (`AREA_FEATURED`), live parts at their real size (`AREA_PREVIEWS`, each tile named and linked to its reference page)
  and the full list closed, each part a link to `/docs/parts/<stem>/` (`docHref`) with its `useWhen` line.
  `components.test.ts` fails on a featured or previewed name that is not a part of its area. The previews are
  `src/islands/wall/data.tsx` (cards, table, charts) and `app.tsx` (page, controls, form, AI), over the data of
  `hand/data.ts`; Static is `components/previews/StaticPreview.astro` (no script), Base is the landing page's parts wall
  and the app shell is one picture linking to `/demo/`, so the demo's script never loads with the page. The chart wall
  is `client:only` behind `ChartsFallback`, which draws the same tiles at the same heights.
  The counts are `data-count` and `data-count-others` attributes the head test reads. A
  picture there or on a landing page is `<ProofShot id>` over `src/data/proof.json`; it draws `SitePicture`, which follows
  the theme switch (`viewport` pins the phone or desktop capture, for a narrow tile). `scripts/head.test.ts` (CI, on
  the built site) fails on any dead link, anchor or `/demo/` route.
- `/lab/` lists the design candidates that are not live (`/lab/palette`): every page under it is noindex, outside
  the sitemap and the navigation.
- `/lab/palette` (rounds two and three of the design session) puts series palette candidates side by side for the owner to pick:
  the candidates are data (`src/components/palette/candidates.json`: each source's hues fitted to 3:1 in light, muted to one
  lightness band in dark), the charts get them as `{ light, dark }` series pairs, beside the neutral single-series default.
  The input border is the shipped token, so its card shows it as it is.
  It is in `SCRIPTED`.
- `/charts` shows the chart kinds: the sparkline strip and the ranked list render with no directive (`src/components/ChartsStatic.tsx`), the lines, bars, heat grid and waterfall are that page's one island (`src/islands/ChartGallery.tsx`, `client:only`, so React ships once). A chart card in a content column is the flat card (`flat`), as the `Chart` tag draws it. Its chart, card and table
  classes reach the sheet through `basaltAstro()`'s generated sources, never a hand-written `@source` line.
- `/articles/*` are the `articles` collection (a glob over `src/articles/*.mdx`, front matter `title`, `description` (at most 140 characters), `date`, `cover` (a picture id in `src/data/proof.json`, shown on the card), optional `updated`, `featured`, `tags`). Every article but `what-a-static-page-costs` ships zero module JavaScript: no island in the body and no search in the header, held by `measure --check` (`SCRIPTED`) and `scripts/head.test.ts`: `pages/articles/[...slug].astro` renders it in `SiteArticle` with the breadcrumb, the author's page, both dates and three related entries (other articles, then guides); `/articles` lists them as cards, featured first, each with its `cover` picture and its `description` (the generated share image stays the `og:image`); `/articles/rss.xml` is the feed (`@astrojs/rss`); `astro.config.mjs` gives the list and each article a sitemap `lastmod` from `updated`, else `date`, and every other page the day of its source file's last commit (`/changelog`: the CHANGELOG's). Those days come from `lastmod.json`, which `scripts/lastmod.ts` writes before the build in a clone with history (deploy and CI); without it an entry has none. A new dynamic route gets its source in `sourcesOf`. `what-a-static-page-costs` reads `docs/v3/verdicts/astro-matrix.json` through `src/lib/matrix.ts` (the Dockerfile copies the file); `scripts/articles.test.ts` runs every `jq` command of that article. Its page is in `SCRIPTED`, its islands count toward `mdxIslandsGzip` and its layout shift is held at 0 like a guide's.
