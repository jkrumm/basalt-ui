# Friction: land-site-c (/lab/c)

Where a shipped part was missing or in the way while building variant C (`apps/marketing/src/pages/lab/c.astro`, words and parts in
`apps/marketing/src/components/landing-c/`). Each entry names what the page did instead. Row `land-up-parts` takes these to the package.

## 1. No static accent switch for a content site

**Outcome: filed. Issue 6978 (with entry 4); one page, an island of its own.**

- **Need:** the thesis needs the visitor to pick a seed and the whole page to follow.
- **What exists:** `ThemeSwitch` is static markup that `siteScript()` makes work for the scheme. Nothing does the same for `data-accent`;
  `AppearanceSwitcher` (`basalt-ui/controls`) is an app control with scheme, density and frame rows and package-baked labels.
- **Repro:** render `<ThemeSwitch>` in `apps/marketing`; there is no `data-basalt-accent` counterpart, and `siteScript()` has no accent duty.
- **In the page:** a React island, `src/islands/SeedSwitch.tsx`: `Segmented` with one named segment per seed (entry 12), `setAppearance({ accent })`, and
  `useSyncExternalStore(subscribeAppearance, appearanceSnapshot, serverAppearance)` from `basalt-ui/core/appearance`, because
  `useAppearance` is only exported from the `basalt-ui/controls` barrel.

## 2. `setAppearance` has no `persist: false`

**Outcome: filed. Issue 6979; the `pagehide` clear in `SeedSwitch.tsx` goes with it.**

- **Need:** a demo switch on a marketing page should change this page only.
- **Repro:** pick violet on `/lab/c`, then open `/docs/introduction` or `/demo/`: Starlight's theme script and the playground restore
  `basalt:appearance`, and with the accent sheet on every page (entry 11) the docs turn violet. `setScheme` takes `{ persist: false }`;
  `setAppearance` always stores.
- **In the page:** the island calls `setAppearance({ accent: null })` on `pagehide`, which removes the stored key as the reader leaves.
  A second tab opened while `/lab/c` is still open reads the pick.

## 3. No picture followed the site's scheme switch (fixed on master during the build)

**Outcome: fixed on master by `SitePicture` (Issue 6913).**

- **Need:** the hero's phones in the scheme the page wears.
- **What happened:** a `data-theme` selector in the page's CSS fails `stylelint/selector-disallowed-list`, so round 1 to 3 followed the
  system scheme only. `SitePicture` reached master before this branch landed; `landing-c/Shot.astro` draws it for every scheme-following shot.

## 4. No part shows one picture per accent

**Outcome: filed. Issue 6978 (with entry 1); `seed.css` stays until then.**

- **Need:** the light and dark windows show the capture of the seed the reader picked.
- **In the page:** `seed.css` keys `display` on `:root[data-accent='…']`, one `.c-seed` per captured seed. It passes the stylelint preset,
  but it is the page's own CSS for something every accent demo needs.

## 5. `color-literal` refuses a hex inside a code sample

**Outcome: declined. `color-literal` is right to refuse a hex in code; the page interpolates the real fill from `basalt-ui/core/appearance`, which is also why the sample cannot rot.**

- **Need:** the ladder's first step shows `basalt-ui tokens:css --accent '<hex>'`, a documented flag that takes a hex.
- **Repro:** `code: "./node_modules/.bin/basalt-ui tokens:css --accent '#0f766e' --out src/tokens.css"` in `landing-c/words.ts`, then
  `./node_modules/.bin/basalt-ui lint --file src/components/landing-c/words.ts`: `basalt/color-literal: \`#0f766e\``.
- **In the page:** the sample interpolates `ACCENT_FILLS.teal` from `basalt-ui/core/appearance`, a real hex the package derives.

## 6. `BlockHead` is not exported

**Outcome: fixed. `SiteSection` (Issue 6969). Replaces the hand-copied heading classes of the page's own section.**

- **Need:** a section of the page's own (two windows and a swatch row) with the same `h2` and standfirst as the landing blocks.
- **Repro:** `import { BlockHead } from 'basalt-ui/static'` does not resolve; `static/blocks.tsx` exports it, `static/index.ts` does not.
- **In the page:** the `h2` copies BlockHead's classes (`font-head text-title font-semibold text-balance text-foreground @wide:text-display`).

## 7. A call to action cannot copy, and carries no analytics event

**Outcome: fixed for the copy: `SiteCodeBlock` `action` (Issue 6969). The analytics event name belongs to Issue 6968 (measure the landing page).**

- **Need:** the brief's one action is "copy the prompt", measured as the Umami event `copy_agent_prompt`.
- **What exists:** `SiteAction` is `{ href, label, primary }`; `SiteCodeBlock`'s copy button takes no event name.
- **In the page:** the hero's primary action is a link, "Get the agent prompt", to `#start`, where the prompt sits in a `SiteCodeBlock`. No
  event fires.

## 8. One lab page moves the live page's budgets

**Outcome: declined. The cost of a lab page that adds an island is the budgets doing their job; the raises are the process, not a gap in a part.**

- **Repro:** `bun run --cwd apps/marketing measure -- --check --browser` with and without `src/pages/lab/c.astro`: `landingIslandsGzip`
  (`/`) 409754 to 412498, `mdxIslandsGzip` 391209 to 393872, `cssGzipPerPage` 52947 to 53069. The new island regroups the chunks
  `/` shares with it, and the page's classes join the one global sheet.
- **In the page:** raises under `apps/marketing/site-budget-raises/` with this Issue's number: `landingIslandsGzip`, `mdxIslandsGzip`,
  `cssGzipPerPage` and, once the switch drew `Segmented`, `furtherIslandGzip` (`/charts/`, 165080 to 165780 B).

## 9. `SwatchPicker` has no larger size

**Outcome: filed. Issue 6980; one page.**

- **Need:** the hero's seed switch is the page's main toy; the reviewer asked for about 40 px swatches at 390 (round 2 and 3).
- **Repro:** `<SwatchPicker options={…} />` draws 28 px swatches; `className` is layout only and the part has no `size`.
- **In the page:** left at the part's size.

## 10. `SiteSplit`'s required `media` fails `astro check` when passed as a slot

**Outcome: fixed. `SiteSplit` `media` is optional (Issue 6969). Replaces `media={null}` beside the slot.**

- **Need:** a node passed to a part from Astro is a named slot (`src/AGENTS.md`), and `SiteSplit` requires `media`.
- **Repro:** `<SiteSplit title="…" text="…"><Fragment slot="media"><p>x</p></Fragment></SiteSplit>` in an `apps/marketing` page, then
  `bun run --cwd apps/marketing typecheck`: `ts(2322) Property 'media' is missing … but required in type 'SiteSplitProps'`.
  `apps/playground-astro/site/pages/showcase.astro` has the same shape.
- **In the page:** `media={null}` beside the slot; the slot wins at render (the island and the transcript are in `dist/lab/c/index.html`).

## 11. An accent sheet ships on every page of a site

**Outcome: filed. Issue 6981; one page, 80 B gzip per page.**

- **Need:** violet and orange for `/lab/c` only.
- **What exists:** the accent sheet is a manifest token output (`tokens:css --accents violet,orange`), and `basaltAstro()` writes an
  `@import` of every manifest token sheet into `.basalt/sources.css`, which every page loads. There is no page-scoped token output.
- **Repro:** add the manifest row, `bun run --cwd apps/marketing build`, then `rg -o "data-accent=.?violet" dist/_astro/*.css`: the
  shared sheet that `/` links carries the violet and orange blocks.
- **In the page:** left as the package ships it: the blocks are inert where nothing sets `data-accent` (about 80 B gzip per page, the
  `cssGzipPerPage` raise). The page's own `seed.css` is inlined on `/lab/c` through `?raw`, since an import lands in the same shared chunk.

## 12. `SwatchPicker` is not a part a site may use in an island

**Outcome: filed. Issue 6980 (with entry 9); the page keeps `Segmented` until then.**

- **Need:** the seed switch (entry 1) drew the accent swatches in rounds 1 to 3.
- **Repro:** with `import { SwatchPicker } from 'basalt-ui/ui/swatch-picker'` in an `apps/marketing` island,
  `./node_modules/.bin/basalt-ui doctor` in `apps/marketing` (CI's site job runs it): `✖ 1 manifest: . declares site but imports
  basalt-ui/ui/swatch-picker …, which needs parts`. A `site` root may import only the primitives `ASTRO_PARTS` lists
  (`src/cli/doctor/install.ts`), and `swatch-picker` is not among them.
- **In the page:** `Segmented`, which `ASTRO_PARTS` lists, with the seed names as labels; the swatches' color is gone from the switch, the
  phones under it carry it.
