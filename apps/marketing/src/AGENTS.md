# apps/marketing/src: rules for a page

The root `apps/marketing/AGENTS.md` points here. Read this before changing a page, component, island, layout or guide under `src/`.

- Render a basalt part with no `client:` directive. A part that needs one is the `DataTable` or `Chart` tag
  (their directive is the tag's `interactive` and `load` props), or belongs in `src/islands/`:
  `client:visible` below the fold, `client:idle` above it when not urgent, `client:load` only for
  the first tap, `client:only="react"` only for a part that measures its box (a chart) or whose first
  render depends on the width (the landing table's page size), with a fallback of the same height.
- One `BasaltProvider` per island, never around the page; parts that share state share an island.
- A node passed to a part is a named slot (`<Fragment slot="meta">`), never JSX inside an object
  prop: Astro hands that over as an Astro template and the build fails.
- Keep every URL: the site is linked from npm, GitHub and search results.
- `prefetch` stays off: Astro's own prefetch puts a module script on every page. Link prefetch is the speculation rules: `basaltAstro({ speculation: 'prefetch' })` writes the file, and `nginx.conf` sends the `Speculation-Rules` header on `location /`.

## How it is wired

- `astro.config.mjs`: `integrations: [react(), basaltAstro(...), basaltSearch(), sitemap(...), mdx()]`. `basaltAstro()` from
  `basalt-ui/astro` adds `@tailwindcss/vite`, injects its generated `.basalt/sources.css` (`basalt-ui/static.css`
  and the `@source` lines of what the site's basalt imports reach) on every page, registers the three faces
  with the Astro Fonts API, inlines the scheme script and the parts' listeners in the head, and fails the
  build on a part that needs JavaScript rendered outside an island.
  Never add `tailwindcss()` to `vite.plugins` by hand: the integration adds it once.
- `basaltAstro({ crawl })` writes `robots.txt`, `llms.txt` and the Markdown twins at build time, and `basaltAstro()` copies `@astrojs/sitemap`'s index to `sitemap.xml`: never add one to
  `public/` (the build refuses to overwrite it). A new content folder gets its own `twins` row.
- `src/layouts/Layout.astro` is the one layout for every page, docs included: `<SiteHead>` and `<BasaltFonts />` in the head,
  `SiteHeader`, `SiteFooter`, `ThemeSwitch`. The links and the parts' labels live in `src/lib/site.ts`, a page's own words in its `words.ts` or the page;
  a part takes its words as props, never from basalt.
- Under `/docs/`, `/guides/` and `/articles/` the layout puts `SiteSearch.astro` (`basalt-ui/astro`: a static button, React only once it is used) first in the header's actions, over the index `basaltSearch()` writes (an article with no island of its own turns it off, below). Every other page stays without it and at zero module JavaScript.
- Route bullets (`/docs`, `/guides`, `/articles`, `/`, `/components`, `/charts`, `/lab`) live in `src/route-rules.md`: before changing a page under `src/pages/`, Read it.
- `Layout.astro` writes the head with `SiteHead` (canonical, Open Graph, icons, theme color; `SITE` as structured data on `/`; article and breadcrumb JSON-LD for a guide).
- Umami events on `/` are `data-umami-event` attributes on the page's own links and buttons, with `data-umami-event-section` (`hero`, `close`, `header`) naming where each sits; no script of ours. The main rate is `copy_agent_prompt` per visit. Live on `/`: `copy_agent_prompt` and `open_demo` (sections `hero` and `close`), `github_click` and `docs_open` (section `header`: the header's links; `SiteLink` passes `data-*` through). `scripts/events.test.ts` checks the built page.
- MDX pages take `Tabs`, `Tab`, `Form`, `Field` and `SubmitButton` from `siteMdxComponents(...)`, which render
  with no JavaScript; `DataTable` and `Chart` are the package's `basalt-ui/astro/mdx/*.astro` tags, added to
  `components` by the page. A guide's own body ships no module
  script (`/guides/islands-in-mdx` carries the two islands); the header's search script is the one of the others (`scripts/head.test.ts` holds it: the measure script's zero-JS row skips these sections). `/guides/what-needs-no-script` shows the parts that
  ship none (stat cards, a static table, tabs, a note), each marked `ModeTag` static, enhanced or island. Every
  guide is held at a layout shift of 0 (`guideCls`): a `Chart` waits behind its own card loading, never a box.
- A part page (`/docs/parts/<stem>/`) opens on the part working: the `PartPreview` island (`islands/wall/preview.tsx`, names in `lib/previews.ts`; a chart `client:only`, others `client:visible`, a static part `StaticPreview.astro`) above the lead block, "## Example" before the other sections (`remarkPartDocs`), the kind's recipes after the doc (`lib/recipes.ts`), and "Copy page" with its Markdown twin in the title row. `PartPreview` is the only island a part page carries, and no budget covers it.
- A fence in any MDX page is highlighted at build time by `basaltShiki` and drawn by `SiteCodeBlock`.
