# Friction: land-site-c (/lab/c)

Where a shipped part was missing or in the way while building variant C (`apps/marketing/src/pages/lab/c.astro`, words and parts in
`apps/marketing/src/components/landing-c/`). Each entry names what the page did instead. Row `land-up-parts` takes these to the package.

## 1. No static accent switch for a content site

- **Need:** the thesis needs the visitor to pick a seed and the whole page to follow.
- **What exists:** `ThemeSwitch` is static markup that `siteScript()` makes work for the scheme. Nothing does the same for `data-accent`;
  `AppearanceSwitcher` (`basalt-ui/controls`) is an app control with scheme, density and frame rows and package-baked labels.
- **Repro:** render `<ThemeSwitch>` in `apps/marketing`; there is no `data-basalt-accent` counterpart, and `siteScript()` has no accent duty.
- **In the page:** a React island, `landing-c/SeedSwitch.tsx`: `SwatchPicker` with the `accent-*` swatches, `setAppearance({ accent })`, and
  `useSyncExternalStore(subscribeAppearance, appearanceSnapshot, serverAppearance)` from `basalt-ui/core/appearance`, because
  `useAppearance` is only exported from the `basalt-ui/controls` barrel.

## 2. `setAppearance` has no `persist: false`

- **Need:** a demo switch on a marketing page should change this page only.
- **Repro:** pick violet on `/lab/c`, then open `/demo/`: the playground restores `basalt:appearance` and opens violet. `setScheme` takes
  `{ persist: false }`; `setAppearance` always stores.
- **In the page:** left as it is; the demo opening in the picked seed is on-thesis, but it was not a choice.

## 3. No picture follows the site's scheme switch

- **Need:** the hero's phones in the scheme the page wears.
- **Repro:** in `apps/marketing/src/components/landing-c/seed.css`, `:root[data-theme='dark'] .c-dark { display: block }` fails
  `stylelint/selector-disallowed-list`, and `@media (prefers-color-scheme: dark)` fails `stylelint/media-feature-name-disallowed-list`. A
  `<picture>` `media` query sees the system scheme only.
- **In the page:** `landing-c/Shot.astro` follows the system scheme, as `ProofShot` does. A reader on a light system who switches the site to
  dark sees light phones on a dark page.

## 4. No part shows one picture per accent

- **Need:** the light and dark windows show the capture of the seed the reader picked.
- **In the page:** `seed.css` keys `display` on `:root[data-accent='…']`, one `.c-seed` per captured seed. It passes the stylelint preset,
  but it is the page's own CSS for something every accent demo needs.

## 5. `color-literal` refuses a hex inside a code sample

- **Need:** the ladder's first step shows `basalt-ui tokens:css --accent '<hex>'`, a documented flag that takes a hex.
- **Repro:** `code: "./node_modules/.bin/basalt-ui tokens:css --accent '#0f766e' --out src/tokens.css"` in `landing-c/words.ts`, then
  `./node_modules/.bin/basalt-ui lint --file src/components/landing-c/words.ts`: `basalt/color-literal: \`#0f766e\``.
- **In the page:** the sample interpolates `ACCENT_FILLS.teal` from `basalt-ui/core/appearance`, a real hex the package derives.

## 6. `BlockHead` is not exported

- **Need:** a section of the page's own (two windows and a swatch row) with the same `h2` and standfirst as the landing blocks.
- **Repro:** `import { BlockHead } from 'basalt-ui/static'` does not resolve; `static/blocks.tsx` exports it, `static/index.ts` does not.
- **In the page:** the `h2` copies BlockHead's classes (`font-head text-title font-semibold text-balance text-foreground @wide:text-display`).

## 7. A call to action cannot copy, and carries no analytics event

- **Need:** the brief's one action is "copy the prompt", measured as the Umami event `copy_agent_prompt`.
- **What exists:** `SiteAction` is `{ href, label, primary }`; `SiteCodeBlock`'s copy button takes no event name.
- **In the page:** the hero's primary action is a link, "Get the agent prompt", to `#start`, where the prompt sits in a `SiteCodeBlock`. No
  event fires.

## 8. One lab page moves the live page's budgets

- **Repro:** `bun run --cwd apps/marketing measure -- --check --browser` with and without `src/pages/lab/c.astro`: `landingIslandsGzip`
  (`/`) 409754 to 412498, `mdxIslandsGzip` 391209 to 393872, `cssGzipPerPage` 52947 to 53069. The new island regroups the chunks
  `/` shares with it, and the page's classes join the one global sheet.
- **In the page:** raises under `apps/marketing/site-budget-raises/` with this Issue's number.

## 9. `SwatchPicker` has no larger size

- **Need:** the hero's seed switch is the page's main toy; the reviewer asked for about 40 px swatches at 390 (round 2 and 3).
- **Repro:** `<SwatchPicker options={…} />` draws 28 px swatches; `className` is layout only and the part has no `size`.
- **In the page:** left at the part's size.

## 10. `SiteSplit`'s required `media` fails `astro check` when passed as a slot

- **Need:** a node passed to a part from Astro is a named slot (`src/AGENTS.md`), and `SiteSplit` requires `media`.
- **Repro:** `<SiteSplit title="…" text="…"><Fragment slot="media"><p>x</p></Fragment></SiteSplit>` in an `apps/marketing` page, then
  `bun run --cwd apps/marketing typecheck`: `ts(2322) Property 'media' is missing … but required in type 'SiteSplitProps'`.
  `apps/playground-astro/site/pages/showcase.astro` has the same shape.
- **In the page:** `media={null}` beside the slot; the slot wins at render (the island and the transcript are in `dist/lab/c/index.html`).

## 11. An accent sheet ships on every page of a site

- **Need:** violet and orange for `/lab/c` only.
- **What exists:** the accent sheet is a manifest token output (`tokens:css --accents violet,orange`), and `basaltAstro()` writes an
  `@import` of every manifest token sheet into `.basalt/sources.css`, which every page loads. There is no page-scoped token output.
- **Repro:** add the manifest row, `bun run --cwd apps/marketing build`, then `rg -o "data-accent=.?violet" dist/_astro/*.css`: the
  shared sheet that `/` links carries the violet and orange blocks.
- **In the page:** left as the package ships it: the blocks are inert where nothing sets `data-accent` (about 80 B gzip per page, the
  `cssGzipPerPage` raise). The page's own `seed.css` is inlined on `/lab/c` through `?raw`, since an import lands in the same shared chunk.

## 12. `SwatchPicker` is not a part a site may use in an island

- **Need:** the seed switch island (entry 1) draws the accent swatches.
- **Repro:** `cd apps/marketing && ./node_modules/.bin/basalt-ui doctor`: `✖ 1 manifest: . declares site but imports
  basalt-ui/ui/swatch-picker in src/components/landing-c/SeedSwitch.tsx, which needs parts`. A `site` root may import only the
  primitives `ASTRO_PARTS` lists (`src/cli/doctor/install.ts`), and `swatch-picker` is not among them.
- **In the page:** the island keeps `SwatchPicker`; no CI step runs the marketing install's doctor, so the finding stands until
  `ASTRO_PARTS` takes the part or a static accent switch (entry 1) replaces the island.
