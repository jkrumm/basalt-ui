# A content site on Astro 7: the `site` profile

An Astro page renders a React component with no `client:` directive to HTML at build time and sends
nothing else. `basalt-ui/static` holds parts made for that: no provider, no context, no hook, no
router, every word a prop. The same parts render unchanged in a TanStack Start or Vite app.
`basalt-ui/astro` wires them into Astro in one line.

## Set it up

These are the commands run against basalt-ui.com (`apps/marketing`) and a fresh Astro 7 project.

```sh
bun add basalt-ui
./node_modules/.bin/basalt-ui init --profile site --root src
```

`init` installs the site's peers (`astro`, `@astrojs/react`, `@astrojs/mdx`, `react`, `react-dom`, `tailwindcss`, `@tailwindcss/vite`, and `typescript` with `@astrojs/check`) and wires a stock project with no hand edit but one, the `site` URL (`init` prints it as a to-do, `doctor` names it): it puts `basaltAstro()` after `react()` in
`astro.config.*` (adding `react()` to a config that has no integrations yet), writes
`src/layouts/Layout.astro` when the site has none (`<BasaltFonts />`, `<SiteHead />`, `lang`, `dir`, a title and a
description), moves create-astro's untouched `src/pages/index.astro` onto that layout (the stock favicon links go through the layout's `head` slot into `SiteHead`), ignores `.basalt/sources.css`, makes `check` run `lint`, `astro check` and `build` (a wrong prop on a part or on the layout fails there), and places the site's agent set: the `basalt-tokens` and
`basalt-site` rules and the `basalt-site` skill. A config it cannot read as stock is printed as a
to-do; `doctor` fails until `basaltAstro()` follows `react()`.

```js
// astro.config.mjs, as init leaves it
// @ts-check
import react from '@astrojs/react'
import { basaltAstro } from 'basalt-ui/astro'
import { defineConfig } from 'astro/config'

export default defineConfig({ integrations: [react(), basaltAstro()] })
```

`basaltAstro()` does these things in `astro:config:setup`: it adds `@tailwindcss/vite` (never add it to
`vite.plugins` as well; its one transform appends `import 'basalt-ui/table.css'`, the table tiers, to a site module that imports `basalt-ui/table`, as `basalt()` does for an app), writes `.basalt/sources.css` and injects it on every page, registers the three
faces with the Astro Fonts API from the installed `@fontsource-variable` packages (a build needs no network for them), inlines `themeScript()`, the scheme boot, in every head, and registers the `client:interaction` directive (the hydration ladder below names when to use it).
At `astro:build:done` it runs the island check (below), then does two things to the built pages:

- **The listeners ride on the pages that need them.** A page that renders `ThemeSwitch`, `AccentSwitch`, `SiteMotionToggle`, `SiteCodeBlock`,
  `SiteTabs`, `SiteHeader`, a `SiteBento` (its following light is the default), a `SiteDiagram`, a `SiteIndex`, a `SiteDayBarsGroup` or an eager `SitePicture` gets `siteScript()` in its head after the boot, with only the duties its markup
  asks for (scheme switch, accent switch, motion pause, copy, tabs, menu keys, eager pictures, the following light, a diagram's scenes, an index's previews, a day charts group's cursor); a page with none ships the boot alone, 0.8 kB (0.5 kB
  gzip). A page with a `client:only` island gets every duty, since that island leaves no markup to read, except the diagram's: it reads its picture once the page is parsed, so a `SiteDiagram` belongs outside such an island.
  The dev server and a site with an adapter (pages rendered on demand, which no build pass sees) inline
  all of them in every head.
- **No unused bundle.** Astro writes its client runtime (`_astro/client.*.js`, the React runtime, about
  200 kB) into every build, island or not. The integration deletes each `_astro` script that no page,
  stylesheet or other bundle names, so a site with no island ships no JavaScript file at all.

What a page ships:

| Page | Inline | Files |
|-|-|-|
| prose, no part from the list above | the boot, 0.8 kB | none |
| `ThemeSwitch` only | the boot, the scheme switch (0.9 kB) | none |
| header with menus, a theme switch, code blocks, tabs, an eager picture | the boot, their duties (5.9 kB, 2.3 kB gzip with the boot) | none |
| an island | as above | React and Astro's runtime (71.5 kB gzip), then the island |

The sheet is `basalt-ui/static.css`, then the token sheets `.basalt/manifest.json` records (a css row with `"scope": "page"` is left out: a sheet for one page, such as the accents of a campaign page, which that page imports itself, `import '../accents.css'` in its frontmatter, so its rules ship in that page's css only. In a monorepo, a row in another package is left out too: that sheet is that app's. A sheet in the site's own package, in no package below the manifest (a shared one) or in a workspace library the site depends on stays), then the
`@source` lines of what the site's own imports reach (`basalt-ui/charts`, `basalt-ui/ui/dialog`, the MDX
tags), so a dialog island brings the button it draws. A build lists the package files the named imports run, one
line each, so an unused part of a subpath adds no CSS. The build also writes an `@source not` line for each part that `static.css` sources and no import runs, so an unused static part adds no CSS either. A static part imported from outside `src` and the workspace libraries gets no styling. The dev server lists the folders of the closure `basalt()`
computes for a Vite app instead, with an `@source not` line for each primitive nothing reaches (never `alert` or
`table`, which `static.css` sources), so a part added from a subpath already in use is styled without a restart.
Both write `@source not` lines for the placed preset files (`.stylelintrc.basalt.json`, `.oxlintrc.basalt.json`).
The paths resolve from the installed package, so a hoisted workspace install works the same and no `@source` line
is written by hand. It is rewritten on every build and dev start; a new import is picked up on the next one.
`basaltAstro({ sources: false })` injects `basalt-ui/static.css` instead, for a site that
lists its own sources.

`<BasaltFonts />` emits the faces and preloads none of them: text paints with the stylesheet in a fallback of matched metrics, and each face swaps in when it arrives. Its `html:root` mapping of the `--basalt-font-*` variables wins over a token sheet's `:root`; a site changes a face with the `fonts` key of the series file. The faces load the `latin` and
`latin-ext` subsets; `basaltAstro({ fonts: { subsets: ['latin', 'cyrillic'] } })` names others, and
`fonts: false` leaves fonts to the site, which then sets `--basalt-font-sans`, `--basalt-font-head` and
`--basalt-font-mono`. Your own files are found by Tailwind's automatic source detection.

## A site in a repo with more than one language

Two or more `locales` in the manifest turn on the literal-text guards (`basalt/label-literal`,
`react/jsx-no-literals`) for every root, a `site` root included. A site has no message catalogue: it keeps a
language's words in a module of its own. Name those modules in `.basalt/manifest.json`, then run
`basalt-ui sync`:

```json
{ "wordModules": ["apps/site/src/strings.*.ts", "apps/site/src/data/**/*.ts"] }
```

Both guards are off in the named files and nowhere else. Each glob is relative to the install root, ends in
`.ts` (so no markup is waived: pages and parts still refuse a literal) and starts inside a root declared
`site`. An `app` root keeps its words in its catalogue, and a glob that reaches one is refused.

## Islands: the check

`ASTRO_PARTS` from `basalt-ui/astro` is the part table the Astro matrix measures: for each part, its
`interaction` with no JavaScript (`none`, `enhance` or `required`) and its best render mode. A
`required` part (a dialog, sheet, menu, popover, select, combobox, picker) renders dead without an island,
so `basaltAstro()` fails the build when its markup sits outside an `<astro-island>`:

```text
basalt-ui: 1 part(s) that need JavaScript render outside an island, so they would ship dead:
  Dialog (data-slot="dialog-trigger") on /about/index.html
Fix: render the part inside a React component of your own (src/islands/<Name>.tsx) and place that
with a client directive, <Name client:visible /> (client:idle above the fold, client:load for a first tap).
```

A part is found by the `data-slot` it renders on the server. A closed `Tooltip` renders none, so the check
cannot see one placed without an island. `doctor` reads the same table: a `site` root may import every `ui`
part in it, for its islands.

## The parts

| Part | What it is | Interactive through |
|-|-|-|
| `Prose` | the article typography; styles raw Markdown and MDX output by element | nothing |
| `SiteArticle` | title block, body, a table of contents and an optional docs nav | `<details>` below 64rem |
| `SitePager` | previous and next links | nothing |
| `SiteNav` | a section navigation: titled groups of links, nested, the current page marked; the `nav` of `SiteArticle` | nothing |
| `siteDocsNav(pages, currentHref)` | a docs collection as `SiteNav` groups with the previous and next links | nothing |
| `SitePostList` | posts or guides as rows: a day, a linked title, a description, a byline, tags (each a link to its tag page when you pass `tagHref`) | nothing |
| `SiteChangelog` | releases, newest first: an anchored version, its day and changes grouped under your words | nothing |
| `SiteCallout` | a tinted note with a tone | nothing |
| `SiteCodeBlock` | wraps your toolchain's `<pre>` with a copy button | the integration's head script |
| `SiteHeader` | brand, links and menus (panels of link rows and tiles, with a featured entry), actions, one primary action, an announcement strip; a full-height sheet of disclosures below the `wide` size | the `popover` attribute and `interestfor`; the head script adds hover where `interestfor` is missing and the arrow keys |
| `SiteFooter` | brand, link columns, fine print, licence and source links | nothing |
| `ThemeSwitch` | light, dark, system | the integration's head script |
| `AccentSwitch` | the accents the site ships as toggle buttons; sets `data-accent` and stores it as `setAppearance` does | the integration's head script, and a `tokens` output with `--accents` |
| `SiteMotionToggle` | one icon button that pauses the page's motion (`data-motion="reduced"` on `main`), in the corner of the moving picture, never in a hero's text column | the integration's head script |
| `SiteTabs`, `SiteTab` | tabs as platform markup; panels named by `label` | the integration's head script |
| `SiteForm`, `SiteField`, `SiteSubmit` | a native form that posts to `action` | the browser: `required`, `type`, `:user-invalid` |
| `SiteDataTable` | a table of plain columns and rows, numbers and dates formatted | nothing |
| `siteMdxComponents(labels)` | the MDX map: anchored headings, safe links, scrolling tables, colored code blocks, `SiteCallout`, `Steps`, `Figure`, `Lead`, `Pull`, `Tabs`, `Tab`, `Form`, `Field`, `SubmitButton` | the head script, for copy and tabs |

### Landing blocks

| Block | What it is | Interactive through |
|-|-|-|
| `SiteHero` | pill, `h1`, standfirst, actions, note; `media` beside the text from 64rem (`split`) or under it (`stacked`, `centered`); one effect, `accent` (`beam`, `mesh`) or a decorative `video` behind the content | nothing |
| `SiteBento`, `SiteFeature` | a grid of tiles, one to three columns by its container, `joined` into one frame; `recipe="asymmetric"` is twelve columns from 64rem (4, or 8 for `wide` and `large`); a tile's body is a slot for the real part (`body="bleed"` to its edges, `body="part"` as the tile's picture), or a `figure`; `href` makes it one link; hover light (`light`) and enter stagger (`stagger`) are on by default and are that section's effect; the light is a calm edge that follows the pointer, `light` turns it into a turning ring or off | nothing (the following light: the integration's head script) |
| `SiteFacts` | three to eight checkable facts, each a value, a label and an optional source link; two columns on a phone; `density="dense"` for a row inside a section | nothing |
| `SiteTimeline` | lanes of spans and dated pins on one axis, pin labels placed so none overlap; a list in a narrow container | nothing |
| `SiteDayBars`, `SiteDayBarsGroup` | one stacked bar per day at any width; grouped charts read the same day under the pointer | nothing (the group's cursor: the integration's head script) |
| `SiteComparison` | a versus table: options as columns, traits as rows, a `footnote` slot for the dated sources | nothing |
| `SiteQuestionList` | questions as data, rendered as `<details>` | the `<details>` element |
| `SiteCallToAction` | the closing band: heading, line, actions | nothing |
| `SiteBand` | a section's surface, pattern and padding: `backdrop` `grid`, `dots`, `field` or `mesh`, `tone` `raised`, `inverted`, `night` or `brand` | nothing |
| `SitePhoneFrame` | a flat phone around a product shot or an island: a 390px screen, as tall as its content; `flush` leaves the screen to a child with its own edge | nothing |
| `SiteSplit` | one claim (title, text, points, an action) beside a `media` slot in the wider column; `side`, `bleed` | nothing |
| `SiteStory`, `SiteStoryStep` | three to five steps; from 64rem the text scrolls and a sticky stage shows the step in view | CSS scroll timelines; without them or under reduced motion the steps stack |
| `SiteDiagram` | one picture that changes from scene to scene while its steps scroll past; `basalt-ui diagram` writes the scenes as SVG files | the integration's head script; without it the first scene and every step show |
| `SiteIndex`, `SiteIndexGroup`, `SiteIndexRow` | a dense list whose rows open a preview beside them, or under them by a button on a phone | the integration's head script; without it the first preview shows |
| `SiteSection` | a section of your own: the shared `h2` and standfirst, then any body at the frame's full width; `id` anchors it | nothing |
| `SitePlanCard` | an agent's plan as a card: a title and status chip, then the steps joined by a line, each marked done, running, queued or failed with an optional note | nothing |
| `SiteAgentRun` | the transcript of an agent run: user bubbles, agent messages and a row per tool call with its input, state chip, duration and output; set it in a `SiteWindow` | nothing |
| `SiteTrace` | the waterfall of an agent run: a ruler, then a row per step (nested ones indented) with a bar on the run's time axis and its duration, failed steps in the bad tone | nothing |
| `SiteTranscript` | the body of a terminal window: commands, the lines they printed (plain or a finding with rule, caught value and fix) and an exit chip; set it in a `SiteWindow` | nothing |
| `SiteWindow` | a flat browser or app window around a product shot or an island, with an optional bar and a faded bottom edge | nothing |
| `SitePicture` | a screenshot in a light and a dark file (and a narrow pair, and a pair per accent); the page's scheme and accent pick, and only that file is fetched; `loading="eager"` loads it ahead of the scroll | nothing (`loading="eager"`: `siteScript()`) |

## Diagrams that change with the scroll

`SiteDiagram` draws one picture that changes scene by scene as the page scrolls. You hand-write its `story`: the nodes and, per scene, each node's position on a 480-wide canvas and the arrows joining them. A node present in two scenes travels between its positions; under reduced motion, the picture cuts. The example, `docs/examples/factory-diagram.ts` in the package, follows one change through a software factory. Two of its parts follow.

```ts
import type { DiagramStory } from 'basalt-ui/static'

export const factory: DiagramStory = {
  id: 'factory',
  title: 'From a sentence to a checked deploy',
  height: 440,
  nodes: {
    you: { label: 'You', sub: 'what should be built', tone: 'accent' },
    plan: { label: 'Plan', sub: 'one row per change' },
  },
  scenes: [
    {
      title: 'Planning',
      text: 'It starts with a conversation.',
      at: { you: [165, 40, 150, 58], plan: [165, 160, 150, 58] },
      edges: ['you>plan'],
    },
  ],
}
```

```astro
---
import { SiteDiagram } from 'basalt-ui/static'
import { factory } from '../diagrams/factory'
---
<SiteDiagram story={factory} />
```

The same module writes the README pictures, two files per scene, standing still:

```bash
basalt-ui diagram src/diagrams/factory.ts --out public/diagrams          # factory-1.light.svg, factory-1.dark.svg, …
basalt-ui diagram src/diagrams/factory.ts --out public/diagrams --check  # exit 1 when a file differs
```

The files hold the stock colors. A spec that names a missing node or leaves the canvas fails with the
scene's number and the node.

Actions are data, `{ href, label, primary? }`, at most one `primary` in a row. A slot takes an island
too: an island inside a static block's slot hydrates on its own. No part and no `SiteHead` prop writes an
`FAQPage` (Google ended the FAQ rich result in 2026); for another reader, the question list's array is the source for your own:

```astro
---
const questions = [{ question: 'Is it free?', answer: 'Yes, and open source.' }]
const faq = {
  '@context': 'https://schema.org',
  '@type': 'FAQPage',
  mainEntity: questions.map((q) => ({
    '@type': 'Question',
    name: q.question,
    acceptedAnswer: { '@type': 'Answer', text: [q.answer].flat().join('\n\n') },
  })),
}
---
<SiteQuestionList title="Questions" questions={questions} />
<script type="application/ld+json" set:html={JSON.stringify(faq)} />
```

Pass a node to a part as a named slot (`<Fragment slot="meta">…</Fragment>`), never as JSX inside an
object prop: Astro hands that over as an Astro template and the build fails. Labels are plain strings.

## Performance contract

1. **Static by default.** Every `basalt-ui/static` part renders with no directive. A test calls each
   one outside a React render, where any hook throws, and checks its markup carries no script.
2. **The hydration ladder** for your own islands, one rule each:
   - `client:visible` for an island below the fold;
   - `client:idle` for one above the fold that the reader does not need at once;
   - `client:load` only for one that must answer the first tap;
   - `client:interaction` for a server-rendered picture (a demo, a product shot) that a visitor may reach for: it hydrates on the first pointer, focus or touch that reaches it, and a button pressed while it loads is pressed again once it is awake;
   - `client:only="react"` only for a part that measures its box, such as a chart, with a fallback
     of the same height so nothing shifts. For a chart card the fallback is the same card in its
     `loading` phase (`ChartCard` with `phase="loading"`, which the `Chart` tag draws itself): every
     phase of a card draws in one box, so it is as tall as the ready card at any width.
3. **One `BasaltProvider` per island**, never around the page: islands run isolated from each other,
   so a context cannot span two. Parts that share state live in one island.
4. **Fonts** through the Astro Fonts API from the integration; no face is preloaded, each swaps in over its fallback.
5. **View transitions**: `static.css` switches on the browser's native cross-document transitions
   (`@view-transition`), with no JavaScript: a same-origin navigation cross-fades the page body, and
   `SiteHeader` and `SiteFooter` change in one frame. Keep one of each on a page: two elements with
   one transition name skip the transition. Reduced motion and a browser without support navigate as
   before. `<ClientRouter />` stays off: it ships a router, turns on prefetch for every link and
   needs scripts re-initialised after each navigation.
6. **Prefetch** is the site's call. basalt never turns it on. Where an integration does, for every
   page, set `prefetch: false` in `astro.config` to keep pages without islands at zero JavaScript.
7. **Measured, not claimed.** basalt-ui.com is held in CI (`apps/marketing/scripts/measure.ts --check
   --browser`) to the base ceilings in `apps/marketing/site-budgets.json` plus the per-Issue deltas
   in `apps/marketing/site-budget-raises/`. The check covers gzip bytes for inline scripts, the
   React runtime, islands and CSS, plus LCP and CLS on the landing, article and docs pages at 390 px.
   Pages without islands ship zero module JavaScript, and guides and `/charts` allow no layout shift
   from late islands at 1440 or 390 px. `bun run measure` in `apps/marketing` prints the measured values.
   Separate unit tests cap the gzipped theme boot at 600 B and the combined head scripts at 2,120 B.

## Motion

Static pages move in CSS alone. Four motion classes of `static.css`; a class's rules reach the sheet when a
page uses it, and the keyframes they share are in every sheet:

| Class | What it does | What it takes |
|-|-|-|
| `reveal` | the element fades and rises in as it scrolls into view, done 35% of the way in | nothing |
| `stagger` | delays an enter preset by the element's place among its siblings, 30 ms a step, never past 400 ms | `animate-enter-item` beside it; `--i` sets the index by hand, and is needed where the browser lacks `sibling-index()` |
| `count-up` | the number counts up once, on load, over 1.2 s, with its thousands separator in every frame | a whole number under a billion: `<span class="count-up" style="--count: 1250">1,250</span>`; a unit goes outside the span |
| `marquee` | the group scrolls in a loop; it pauses on hover and focus, and wraps while the keyboard is on something inside | a group and its copy: `<div class="marquee"><ul>…</ul><ul aria-hidden="true">…</ul></div>`; `--marquee-duration` sets the loop, 32 s by default |

- Every start state sits inside `prefers-reduced-motion: no-preference` and an `@supports`, so a reader
  who asks for less motion, a browser without the feature and `data-motion="reduced"` all get the
  finished page. A `marquee` without motion wraps its one group; the copy is gone.
- `reveal` follows the scroll, so it is for what starts below the fold: an element in view at load is
  already there. Do not add `stagger` to it.
- `count-up` plays on load, so it is for figures in view then. The real number stays in the text for
  screen readers and search. The running count groups by three digits from the final figure, so a count to 1,250 reads 0,000 at the start and a count to 148 reads 0. Its separator is a comma; a site that writes another locale redefines `@counter-style basalt-count-separator` in full: `system: cyclic`, its own `symbols`, `range: 1 infinite` and `fallback: basalt-count-blank`, since a redefinition replaces the whole rule and without the range a figure with no thousands draws a stray separator.
- A link in a `marquee` copy takes `tabindex="-1"`, so the keyboard meets each link once. A copy with
  nothing to click may take `inert` instead.

### Effects

Eleven more classes of `static.css`, for a page that sells. Use them on landing, product, feature and
campaign pages only; one effect per section; never on docs, guides, articles or legal pages. The app
sheet (`tailwind.css`) carries none of them.

| Class | What it does | What it takes |
|-|-|-|
| `border-beam` | a 1 px ring of light turns round the element, once every 8 s | a rounded, positioned-or-static element; `--basalt-beam-ink` sets the light's color, the brand ink by default |
| `border-beam-hover` | the same ring, shown and turning only while the element is hovered or holds focus; the hover light of a bento tile | the same |
| `border-beam-run` | the same ring, shown and turning only while the element is `aria-busy="true"` and out where it is when the attribute goes; the beam of a running thing | the same, plus `aria-busy` set by the code that does the work |
| `border-light` | a 1 px edge and a faint glow of ink, not the brand color, shown while the element is hovered or holds focus and centered on the pointer; the glow only lightens the face, so in the light scheme the edge alone shows; nothing moves | a rounded, positioned-or-static element with a background of its own (the glow blends with it); the site script's follow duty sets the center, on its children of `[data-basalt-follow]` (without it the light rests at the top center) |
| `cta-shine` | a band of light sweeps across the fill and a soft glow of the brand color comes up round the edge, on hover and keyboard focus; the call to action of a page that sells, on a primary `Button` or a link drawn like one | a rounded element with a fill, one per screen; `--basalt-glow-ink` sets the glow's color (the brand ink by default) and `--basalt-shine-ink` the band's (the brand fill by default; `--basalt-on-brand` for a white band on a brand fill), so a dark or brand band keeps both |
| `mesh-field` | three soft lights drift behind the content over 60 s and fade to the surface at the bottom | a block with no background image of its own; text on it takes `text-foreground` or `text-muted-foreground` |
| `spotlight` | very faint beams of the brand ink hang from the two top corners, turned 45 degrees toward the middle; they fade in over 5 s and sway sideways 170 px over 9 s in opposite phase, in fixed px for a page-wide hero (a night `SiteBand`) | a block with no background image and no `::before`/`::after` of its own: a `SiteBand` with `backdrop="none"`, or a decorative `absolute inset-0 -z-10` layer behind the content (it paints inside its own box and makes its own stacking context); no mask of your own |
| `scroll-stagger` | each child rises in as it scrolls into view, later siblings later | a container; no class on the children. It takes a browser with `sibling-index()` and scroll timelines |
| `mark-fade` | the mark fades out toward its bottom | an HTML bar or SVG shape already filled with its series color |
| `mark-hatch` | the mark is cut into diagonal stripes | the same |
| `mark-dots` | the mark is cut into dots | the same |
| `chart-draw` | a chart's plot is drawn in from the left once on load, after a short pause | the element wrapping the chart; for a chart in view at load, not one below the fold |

- A beam marks something running and goes out when it ends: use `border-beam-run` with `aria-busy`; `border-beam` and `border-beam-hover` are for a pointer or a page with no running thing and are the decoration the owner turned down.
- What moves or waits sits inside the same two guards as the classes above: without motion the
  `border-beam` ring stands still, `mesh-field` and `spotlight` do not drift and every `scroll-stagger` child is
  there, and a `chart-draw` plot is whole. `border-beam-hover` still shows its ring on hover and focus, without fade or turn, `border-beam-run` shows a still ring while busy and nothing when not, and
  `border-light` still follows the pointer, without fade. `cta-shine` slides and fades only with a motion preference; without one the glow shows on hover and focus and the band stays out.
- `mark-fade`, `mark-hatch` and `mark-dots` are masks, not motion, and add no color.

### Wordmark

`ink-fall` is a class in `basalt-ui/static` for one marketing wordmark whose ink falls from `--basalt-ink`
to the faint ink. Use one per page, on the name alone, never on a headline or running text.

Apply it to a block or inline-block element, where it keeps room for descenders at line height 1. Forced
colors and print show the plain ink. The `basalt/gradient-text` lint skips stylesheets, so a hand-written
clip in a CSS module goes unreported.

## Interactive parts in MDX

An MDX page asks for more than headings and code: tabs, a table of figures, a chart, a form. Four tags
cover them, each with one hydration rule. The tags that need no React are in `siteMdxComponents(labels)`;
the two that do are `.astro` files, because Astro puts a `client:` directive only on a component written
in a template, never on one an MDX `components` map names.

```astro
---
import { siteMdxComponents } from 'basalt-ui/static'
import Chart from 'basalt-ui/astro/mdx/Chart.astro'
import DataTable from 'basalt-ui/astro/mdx/DataTable.astro'
import { Content } from '../guides/post.mdx'
const components = { ...siteMdxComponents(labels), Chart, DataTable }
---
<Content components={components} />
```

```mdx
<Tabs label="Install with" tabs={['bun', 'npm']}>
  <Tab label="bun">`bun add basalt-ui`</Tab>
  <Tab label="npm">`npm i basalt-ui`</Tab>
</Tabs>

<DataTable label="Releases" columns={[{ key: 'v', label: 'Version' }]} rows={[{ v: '3.0' }]} />
<DataTable interactive label="Runs" columns={cols} rows={rows} />
<Chart title="Deploys" x="week" series={[{ key: 'deploys', label: 'Deploys' }]} data={weeks} />
```

<!-- mdx-island-cost:begin -->

| Tag | Picture | Island | Directive | Matrix part | Further cost, gzip, budget |
|-|-|-|-|-|-|
| `Tabs`, `Tab` | ARIA tab list and panels | none | none | none | 0.4 kB inline, in the head script |
| `Form`, `Field`, `SubmitButton` | a native form | none | none | none | 0 |
| `DataTable` | a static table | none | none | none | 0 |
| `DataTable interactive` | the same table | sortable, pageable `DataTable` | `client:visible` (`load="idle"` above the fold) | `data-table` | 385.2 kB |
| `Chart` | the card loading, as tall as the finished one | `ChartCard` over `Lines` or `Bars` | `client:only="react"` (`load="visible"` or `"idle"` once its server picture is right) | `chart-card` | 166.9 kB |

<!-- mdx-island-cost:end -->

The first island on a page also brings React, react-dom and Astro's island runtime (71.5 kB), once, however
many islands follow. The cost column is the part's further-island budget in `docs/v3/verdicts/astro-matrix.md`. CI fails
a build that measures more than 2 kB past it, and a test holds the two together.

**What a `Chart` costs.** One bar chart with six categories, built in a site with no other island, is
218.6 kB gzip (kB of 1024) over five files: the island `chart-island` 138.2, Astro's `client` runtime 63.3, and the
chunks it shares, `canvas` 7.2, `mark-state-transition` 5.7 and `react-dom` 4.2. The matrix figure above (71.5 kB)
is the runtime a first island brings by its own count, so the two differ by what each file holds. The island is
the chart card over the chart engine: scales and marks, the tooltip, readout and legend, and the card's loading,
empty and failed phases, drawn in one box so the page never shifts. Both kinds' marks ship in it because `kind`
is a prop; the island is not split by kind. The cost buys hover and keyboard focus on the data. A figure that
needs neither is a `DataTable` (0 B); a chart below the fold takes `load="visible"`, so the bytes load when it
scrolls near.

- **Names are data.** A `Tab` is told apart from its siblings by its `label`, which names one entry of the
  `tabs` list, because an MDX compiler hands a part its children as finished HTML. Without the head
  script every panel shows under its name and the tab row is hidden.
- **Columns, rows and series are plain data** (strings, numbers, dates): a function cannot cross an island
  boundary. A chart with custom marks, zones or linked readouts is your own island in `src/islands/`.
- **A chart's server picture is right only at the width the server assumes** (640 px, a card less its
  edges) and differs on a phone (3% to 18% of the pixels at 390 px, `docs/v3/verdicts/astro-matrix.md`),
  which is why the default is `client:only`. A table's does not differ: `interactive` server-renders it,
  then hydrates.
- **No provider.** Neither island needs `BasaltProvider`; an island you write that does wraps its own.
- **Classes.** The two islands use chart and table classes; importing a tag adds its directories to
  `.basalt/sources.css`.
- **Words.** Both tags take `locale` (numbers and dates) and `messages`, the string entries of the
  message catalog (`IslandMessages` from `basalt-ui/astro`): a function entry cannot cross into an island.

## Notes in plain Markdown

`siteMdxComponents(labels)` reaches only `.mdx`: a `.md` file has no component map. Give notes the same parts with
one option:

```js
basaltAstro({ markdown: { copyLabel: 'Copy code', copiedLabel: 'Copied' } })
```

It adds one plugin to Astro's Markdown processor, `satteri` (the default) or `unified`: a copy button on every code
block (the markup of `SiteCodeBlock`, so the head script that copies needs no change; with `basaltShiki` as
`shikiConfig`, a fence with a title draws the file tab, a shell fence the terminal bar and a diff its marked
lines, as in an `.mdx` article), an anchored `h2`-`h4` and an
id on every heading (repeated headings are numbered `-1`, `-2`, as GitHub does), and a sideways scroller around
every table.

Two plain Markdown forms draw the article type of the MDX `Lead` and `Pull`, and both stay readable unrendered. A
first paragraph that is bold and nothing else is the lead. A blockquote that starts with `[!pull]` is the pull quote;
a last paragraph in it that starts with an em dash says who said it (it needs the `>` line before it):

```md
**The answer, before the article.**

> [!pull]
> Nothing is shown until everyone has voted.
>
> — Ada
```

The words are yours, as for the MDX map. An `.mdx` file is left to its map, so a site with both gets each
part once. The option is off by default: a site keeps the Markdown it renders. Another processor throws at
startup, naming it. Render the notes in `Prose` and the Shiki colors follow `basaltShiki` as in an article.

A tag filter is a page per tag, rendered at build time, not script: `getStaticPaths` over the collection's tags, a
`SitePostList` on each, and `<SitePostList tagHref="/tags/{tag}" … />` on the index to link each tag to its page
(`{tag}` is filled with the tag, URL-encoded).

An image in plain Markdown is an `<img>`, and an `<img>` SVG reads none of the page's `--basalt-*` variables and
ignores the scheme switch. A diagram that must follow the theme is inline SVG in an `.astro` or `.mdx` file, where
`fill="var(--basalt-line)"` and the other tokens resolve.

## Navigation prefetch

`basaltAstro({ speculation: 'prefetch' })` writes `speculationrules.json` into the built site. Same-origin document links prefetch at moderate eagerness (a hover, or a touch on a phone), so a click lands on a page the browser already has. It never prerenders: a prerender runs a page the visitor did not open and counts it. The browser reads the rules from a response header the host sends on each document; the build logs it:

```
Speculation-Rules: "/speculationrules.json"
```

The file must be served as `application/speculationrules+json`, or Chrome ignores it. `/demo*` and links to files (a path with a dot) are not prefetched. Other apps behind the same origin stay out with `speculation: { prefetch: { exclude: ['/room*', '/api/*'] } }`: each pattern becomes a further `not href_matches` clause beside `/demo*`. Off by default; browsers without the header ignore it, and the rules add no script, so a static page keeps zero module JavaScript.

## Crawlers and coding agents

```js
basaltAstro({
  crawl: {
    disallow: ['/room'],
    llms: true,
    twins: { 'src/content/docs': '/', 'src/guides': '/guides/' },
  },
})
```

`crawl` needs `site` in `astro.config` and writes into the built site:

| File | Holds |
|-|-|
| `robots.txt` | a named group for each known search, user-triggered and training crawler (OpenAI, Anthropic, Perplexity, Google, Apple, Bing) and `*`, all allowed but the `disallow` paths, then the `Sitemap` line when the site runs `@astrojs/sitemap` |
| `llms.txt` | with `llms`: every page's title, address and description, one section per top-level folder (named after it); the heading and summary are the home page's site name and description, or `llms: { title, summary }` |
| `<address>.md` | with `twins`: each content page's Markdown under its title, address and date |

**`llms.txt` and the twins are for coding agents, not for ranking.** A person's agent reads them to learn your
product without parsing HTML. Google Search does not use them, and they move no position there.

Everything is allowed by default; `disallow` is the only restriction, and it also keeps a page out of `llms.txt`.
Titles, descriptions and addresses come from the built pages, so `noindex` pages, redirects and the 404 are left
out. `twins` names each content folder (from the project root) and the path its pages are served under; a file's
page is found by its name, or its frontmatter `slug`, and a file with no built page (a draft) gets no twin. The
date is the content's own (the first of `lastUpdated`, `updated`, `modified`, `date` and `published`, else the page's article date), else the day of the build, labeled
`Built`. An `.mdx` file loses its `import` and `export` lines.
A `{…}` expression in its prose reads as the built page shows it, found by the surrounding words. The build fails
when the page shows no single value there. A JSX tag leaves only the words of its `title`, `label`, `description`,
`alt`, `caption` and `cite`, around its children, and an `<a href="…">` with a quoted address stays a Markdown link; other attributes are left out.
Two things a part draws by itself are taken from the built page. A self-closing tag with `rows` (`StaticTable`,
`DataTable`) becomes its table as a Markdown table, found by its `label` or `caption`, else its `head`, else its
order; a self-closing part inside a sentence or heading (a badge) leaves the word the page shows there. Anything
else a component renders is left out. A word or table the page shows no single value for is left out with a warning
in the build log. Code stays as written.

The build fails rather than overwrite a file the site has itself (`public/robots.txt`, `public/sitemap.xml`, an `llms.txt` endpoint),
and on a `twins` folder that matches no page. Serve `.md` as `text/markdown; charset=utf-8`: nginx's
`mime.types` does not know the extension.

### Titles and descriptions

The crawl build reports bad page titles and descriptions, and `headIssues` decides what happens. `'warn'`, the default, prints them in the build log. `'error'` fails the build with all of them and writes no crawl file.

It checks for a title two pages share (compared without the site name), a shared or missing description, and a description over 160 characters, one line each with the paths. It never names `noindex` pages, redirects, the 404 or `disallow` paths, and does not check title length, headings, structured data or canonical addresses.

```js
basaltAstro({ crawl: { headIssues: 'error' } })
```

## Page types

Each page type is a recipe on shipped parts. The working copy of each is `apps/playground-astro/site/`
(built by `bun run build:site`, checked by `scripts/site-pages.ts`: no module script on the static types, axe, both schemes at 1440
and 390 px, and a layout shift of 0 on every guide and the showcase page), and `apps/marketing` runs the same recipes. Copy a recipe and change its words.

| Page | Built from | Where |
|-|-|-|
| Guide | one `guides` collection (a glob over `*.mdx`, `title`, `description`, `date`, `order`) and one `[...slug].astro`: `SiteArticle` with `SiteNav` as its `nav`, the headings as `toc`, `SitePager` from the neighbours in `order` | `pages/guides/[...slug].astro` |
| Article | a `posts` collection (`author`, `tags`, `updated`) in `SiteArticle` with the article head | `pages/posts/[...slug].astro` |
| Post list | `SitePostList` over the collection, sorted | `pages/posts/index.astro` |
| Changelog | `SiteChangelog` over release rows from your data or a parsed CHANGELOG | `pages/changelog.astro` |
| Projects | a `projects` collection (title, description, link, tags, status) as `SitePostList` rows with the link as `href` and the status as `meta`, or `SiteBento` features when each has a picture | `pages/projects.astro` |
| About | one `.mdx` or `.md` page in `SiteArticle` with no `toc`: it centers itself at the reading measure | `pages/about.astro` |
| Landing with its own look | `SiteHeader`, your own sections as `SiteSection` (the blocks' heading, then a body at the frame's width; a section with no heading sits inside `BLOCK_FRAME`), page titles at `text-headline` (40 px) below `@wide:`, `text-hero` (52 px) or `text-masthead` (72 px) from `@wide:` up | `pages/index.astro` |

Adding a guide is adding one MDX file: its date, reading time, sidebar entry and pager follow from the
collection. Reading time is `words / 200` of `entry.body`; the day is formatted in UTC so the build host's
zone never moves it. A node a part takes (the `meta` line, `nav`, `footer`) is a named slot, as above.

### Feed, sitemap and share image

`basaltAstro()` draws the share images when asked (below); the feed and the sitemap the site adds each at one
place:

| What | Package | Where |
|-|-|-|
| Sitemap | `@astrojs/sitemap` | the `integrations` array, with `site` set in `astro.config`; `basaltAstro()` copies the package's `sitemap-index.xml` to `/sitemap.xml` |
| Feed | `@astrojs/rss` | `src/pages/rss.xml.ts`: `rss({ title, description, site, items })` over the same collections |

`@astrojs/mdx` is the site's own dependency: `init` does not install it.

#### Share images

```sh
bun add -d satori @resvg/resvg-js
```

```js
export default defineConfig({
  site: 'https://example.com',
  integrations: [react(), basaltAstro({ shareImages: true })],
})
```

At the end of a static build every page with an `og:title` gets one 1200x630 PNG under `og/` (`/docs/colors/` is
`/og/docs/colors.png`), drawn from its `og:title` (without the site name) and `og:description`: the site name
beside the mark, the title, the description. A long title takes a smaller size and wraps; it is never cut. Nothing
runs at request time. The option needs `site` in `astro.config` and refuses a site with an adapter; the dev server
draws nothing.

- **Who names the file.** `SiteHead` writes `og:image` for a page with no `image`; a page with another head gets
  the tags from the build. A page that names its own `og:image` keeps it.
- **Colors** are the light scheme of basalt's tokens with the `--accent`, `--neutral` and `--vibrancy` that
  `.basalt/manifest.json` records for a token output.
- **Faces and mark.** basalt's heading face (latin and latin-ext) and `public/favicon.svg` by default.
  `shareImages: { fonts: [{ regular, bold }], mark }` names a site's own: static `.woff`, `.ttf` or `.otf` files
  (satori reads no `.woff2` and no variable face), as paths or package specifiers. A script beyond Latin needs
  its face named here, such as `@fontsource/noto-sans-sc/files/…woff`.
- **Your own picture.** `shareImages: { template }` takes `(page) => tree`, where `page` carries the title,
  description, colors, mark and font family and the tree is satori's element shape.

### The head

`SiteHead.astro` is the document head: charset, viewport, `color-scheme`, title, description, canonical, Open
Graph, the Twitter card, the icon links, the `theme-color` pair, the Dark Reader lock and JSON-LD. Every value is a prop.

```astro
---
import SiteHead from 'basalt-ui/astro/SiteHead.astro'
import BasaltFonts from 'basalt-ui/astro/BasaltFonts.astro'
---
<head>
  <SiteHead title="Setup | Docs" headline="Setup" description="Install it." type="article"
    published={date} authors={['Ada']} tags={['astro']} siteName="Docs" image="/og.png" />
  <BasaltFonts />
</head>
```

The canonical URL is the page's path on `site` in `astro.config` (none without one); `canonical` overrides it.

An author is a name or `{ name, url, type }`. The article's JSON-LD writes each one as a schema.org `Person`,
unless it sets `type: 'Organization'` for an article signed by a company or a product:
`authors={[{ name: 'RollHook', url: 'https://rollhook.com', type: 'Organization' }]}`.

A page in several languages passes `alternates`, one entry per language and an `x-default`; each becomes a
`<link rel="alternate" hreflang>` (a path resolves against `site`, none without one). List the page's own language
too. Set the layout's `<html lang>` to the page's language: it picks the Han faces of a Chinese page and German
hyphenation (the `init` layout takes it as the `lang` prop).

```astro
<SiteHead title="Setup | Docs" description="Install it."
  alternates={{ en: '/setup/', de: '/de/setup/', 'x-default': '/setup/' }} />
```
| Prop | Writes |
|-|-|
| `icons={{ ico, svg, appleTouch, manifest }}` | one `<link>` per path you pass; the files are yours, in `public/` |
| `themeColor` | `theme-color` for each system scheme: basalt's canvas, your `{ light, dark }` (a sheet with another `--neutral`), or `false`. A scheme picked in the page colors the browser bar too |
| `type` | `og:type`: `website` (default), `article` (article tags and `Article` JSON-LD) or `profile`, which adds neither |
| `viewportFit={false}` | the viewport without `viewport-fit=cover`, for a site that pads no safe area |
| `darkReaderLock` | `<meta name="darkreader-lock">`, on unless `false`: the page has its own dark scheme |
| `image={{ src, alt, width, height, type }}` | `og:image` with its size and type; the type follows the extension, and an imported image brings its size |
| `alternates` | the `hreflang` links and an `og:locale:alternate` for each other language |
| `breadcrumbs={[{ label, href }]}` | a JSON-LD `BreadcrumbList`, root first, the page itself last |
| `site={{ name, type, … }}` | JSON-LD `WebSite` plus `Organization` (default, with `logo`) or `SoftwareApplication`; pass it on the home page |

With `shareImages` a page needs no `image`. A page that search engines may index, built without one, or an article without an author `url` or a
`modified` date, prints one warning in the build, naming what it lacks. An article with `articleJsonLd={false}` writes no `Article` block, so its
warning names no author `url` or `modified` date.

A `<slot />` takes tags of your own (an analytics script). Fonts and analytics stay with the layout.

### Code colors

Astro highlights fences with Shiki. `basaltShiki` from `basalt-ui/astro` is its `markdown.shikiConfig`: a light
and a dark theme written as `--shiki-light` and `--shiki-dark` on every token, no color of its own. `prose.css`
(in `static.css`) picks one: the dark one under `[data-theme='dark']` and under the system scheme when the
attribute is absent. No script, no repaint.

```js
import { basaltShiki } from 'basalt-ui/astro'
export default defineConfig({ markdown: { shikiConfig: basaltShiki } })
```

It also reads these fence forms:

| In the fence | Writes |
|-|-|
| ``ts title="room.ts"`` | `data-title="room.ts"` and `data-variant="file"` on the `pre` |
| ``ts {2,4-6}`` | the class `highlighted` on those lines |
| `// [!code highlight]` at a line's end | the class `highlighted` on the line |
| `// [!code ++]`, `// [!code --]` | the classes `diff add`, `diff remove` on the line |
| `bash`, `sh`, `shell`, `zsh`, `console`, `powershell` | `data-variant="terminal"` |
| `diff` | `data-variant="diff"` |

The notation comment is the language's own (`#`, `<!-- -->`) and leaves the output; line numbers in braces count
the lines that remain. A title wins over `terminal` and `diff`. Any other fence has no `data-variant`. The
classes and attributes are all Shiki writes: basalt's sheets do not style them.

## Docs

A docs page is a guide with sidebar groups: `SiteArticle` on your layout, so it shares the header, frame, footer
and code blocks of the rest of the site. The other recipes are under [Page types](#page-types).

The collection names each page's group and its place in it:

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content'
import { glob } from 'astro/loaders'
import { z } from 'astro/zod'

const docs = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/docs' }),
  schema: z.object({ title: z.string(), description: z.string(), group: z.string(), order: z.number() }),
})

export const collections = { docs }
```

One route renders them all. `siteDocsNav` turns the collection into the `groups` of `SiteNav` and the `prev` and
`next` of `SitePager`. Groups come in the order their pages arrive and `getCollection` promises none, so sort by
`order` first and number the pages across the whole collection, each group's pages in one run:

```astro
---
// src/pages/docs/[...slug].astro
import { getCollection, render } from 'astro:content'
import { SiteArticle, SiteNav, SitePager, siteDocsNav, siteMdxComponents } from 'basalt-ui/static'
import Layout from '../../layouts/Layout.astro'

export async function getStaticPaths() {
  const docs = (await getCollection('docs')).toSorted((a, b) => a.data.order - b.data.order)
  const pages = docs.map((entry) => ({ ...entry.data, href: `/docs/${entry.id}/` }))
  return docs.map((entry) => ({ params: { slug: entry.id }, props: { entry, pages } }))
}

const { entry, pages } = Astro.props
const { Content, headings } = await render(entry)
const { groups, prev, next } = siteDocsNav(pages, `/docs/${entry.id}/`)
const toc = headings.map((h) => ({ id: h.slug, label: h.text, level: h.depth }))
const components = siteMdxComponents({ copyLabel: 'Copy code', copiedLabel: 'Copied' })
---

<Layout title={entry.data.title} description={entry.data.description}>
  <SiteArticle
    title={entry.data.title}
    description={entry.data.description}
    toc={toc}
    tocLabel="On this page"
    navLabel="Docs"
  >
    <SiteNav slot="nav" groups={groups} />
    <Content components={components} />
    <SitePager slot="footer" label="Pages" prevLabel="Previous" nextLabel="Next" prev={prev} next={next} />
  </SiteArticle>
</Layout>
```

## Search

`basaltSearch()` writes the index, `SiteSearch` from `basalt-ui/search` reads it. It needs the optional peer
`pagefind`:

```js
// astro.config.mjs
integrations: [react(), basaltAstro(), basaltSearch()]
```

Put `SiteSearch.astro` in the header's `actions` slot, with no `client:*` directive. The words are the page's own,
and the keys of `typeLabels` are the type names `basaltSearch()` indexes (its `sections`):

```astro
---
import SiteSearch from 'basalt-ui/astro/SiteSearch.astro'
---

<SiteHeader links={links} navLabel="Main" menuLabel="Menu" skipLabel="Skip to content">
  <SiteSearch
    slot="actions"
    label="Search"
    placeholder="Search docs, guides and articles"
    closeLabel="Close search"
    allLabel="All"
    typeLabels={{ docs: 'Docs', guide: 'Guides', article: 'Articles' }}
    emptyLabel="No page matches."
    resultsLabel="Results"
    loadingLabel="Searching"
    errorLabel="Search could not load."
  />
</SiteHeader>
```

The button is static HTML with no island. Its script, under 2 kB gzip, imports React and the palette when the reader
clicks the button or presses Cmd or Ctrl K or `/`; Pagefind's own files follow then. It needs `react()` in the
integrations, and `react` and `react-dom`. The index is written by the build, so `astro dev` has none and the
palette shows `errorLabel`.

A page that hydrates other islands anyway, or a site outside Astro, can render `SiteSearch` from
`basalt-ui/search` instead (`client:idle`; without a directive the button does nothing and the build fails). The
island ships React with the page and loads Pagefind already when the reader reaches for the button.

## Direction

Right-to-left is supported for the static parts: they and `prose.css` use logical properties throughout,
chevrons mirror with `rtl:`, the tab and menu arrow keys follow the computed direction, and the site lint
preset fails a physical property (`basalt/logical-properties`). Set `dir="rtl"` on `<html>` in the layout.
Named gaps: the charts draw left to right, and the app parts behind an island are not checked in RTL.

## In TanStack Start or Vite

The parts are the same imports and render anywhere, server components included: import
`basalt-ui/static.css` from your sheet, then put `themeScript()` and `siteScript()` from `basalt-ui/static`,
with the same scheme options, in an inline script in the head. The menu needs no script; `ThemeSwitch`,
`AccentSwitch`, the copy button, the tabs, `SiteBento`'s default following light and `SitePicture`'s `loading="eager"`, `SiteDiagram`'s scenes, `SiteIndex`'s previews, `SiteMotionToggle` and the cursor of a `SiteDayBarsGroup` need `siteScript()`: every duty by default, or the ones the page renders
(`siteScript(options, ['scheme', 'tabs'])`), as `basaltAstro()` does per page. A page with none needs
`themeScript()` alone.
