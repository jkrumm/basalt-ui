# Friction: land-site-b (basalt-ui.com /lab/b, variant B)

Where a shipped part was missing or in the way while building `apps/marketing/src/pages/lab/b.astro`, each with a repro and
what the page hand-wrote instead. Read by plan row `land-up-parts`. Package 3.24.0 (the workspace tree of 2026-12-11).

## 1. No labelled primary copy action

**Outcome: fixed. `SiteCodeBlock` `action` is the filled brand-fill button, so the ink-versus-brand mismatch goes too (Issue 6969). Replaces `landing-b/PromptBlock.astro` (~15 lines).**

- **Need.** A prompt-bar hero whose one action is "Copy the prompt": a visible, filled button that copies a code block.
- **Repro.** `<SiteCodeBlock copyLabel="Copy the prompt" copiedLabel="Copied"><pre>…</pre></SiteCodeBlock>` at 1440 px:
  the copy control is a 32 px icon button (`COPY_BUTTON` in `src/static/markup.ts`) that is `opacity-0` on a fine
  pointer until hover, so a first-screen shot shows a code block and no action. `SiteAction` is a link only (`href`), so
  `SiteHero` `actions` cannot copy.
- **Hand-written.** `src/components/landing-b/PromptBlock.astro`: a `Button variant="primary"` with
  `data-basalt-copy` and `data-copied-label` inside the `SiteCodeBlock`, so the shipped copy duty of `siteScript()`
  copies the block's `pre` (about 15 lines).
- **Second gap in the same place.** `Button variant="primary"` is the ink fill, while `SiteAction` `primary` and the
  `SiteHeader` action are the brand fill (`FILLED_ACTION`), so the page's one action and the header's differ in color.
  The brand fill is refused in app code (`basalt/fixed-color` on `text-on-brand`).
- **Ask.** A copy action on `SiteCodeBlock` (`action={{ label, copiedLabel }}` drawn as the filled site action), or a
  `kind: 'copy'` `SiteAction` that copies a named block.

## 2. SiteHero cannot hold a prompt-bar hero with a two-sentence headline

**Outcome: filed. Issue 6973; one page, about 20 lines, not over the rule's 20. `landing-b/Hero.astro` stays for round 2.**

- **Repro.** `<SiteHero layout="stacked" title="Your agent writes the page. Basalt keeps it professional." … />`: the
  `h1` is capped at `max-w-[22ch]` (`src/static/hero.tsx`), so the two sentences break into four lines at 52 px,
  where the concept allows two. `actions` render before `children`, so the action row comes before the prompt it acts on.
- **Hand-written.** `src/components/landing-b/Hero.astro`: a section in `BLOCK_FRAME` with its own `h1` (the
  "landing with its own look" recipe of `basalt-ui docs astro`), about 20 lines.
- **Ask.** A `titleWidth` (or the measure following `titleSize`), and an `actions` placement after `children`.

## 3. No band that stays dark in both schemes

**Outcome: filed. Issue 6975; one page, nothing hand-written.**

- **Need.** The brief asks for a dark-first hero, transcript type as the bold element.
- **Repro.** `<SiteBand tone="inverted">` draws the other scheme: dark on a light page, light on a dark page
  (`@utility site-band` in `src/css/static.css`). A `dark:` class is refused (`basalt/dark-fork`).
- **Hand-written.** Nothing: the hero sits on the canvas in both schemes.
- **Ask.** `tone="night"` (the dark token set in both schemes) for a band that must read as a terminal.

## 4. No transcript part

**Outcome: filed. Issue 6976. The rule puts it in (one page, ~50 hand-written lines); the size limit of about ten files ended the list before it. Replaces `landing-b/Transcript.astro` and the lint pane in `Hero.astro` once built.**

- **Need.** A terminal run (a command and the lines it printed, a pass or fail mark) in the hero and in two sections.
- **Repro.** No part in `basalt-ui/static` renders a command transcript; `SiteCodeBlock` highlights source but has no
  exit state and no per-line roles (command, finding, note).
- **Hand-written.** `src/components/landing-b/Transcript.astro` (a `SiteWindow` of mono lines, about 20 lines) and the
  lint pane in `Hero.astro` (findings with rule, token and fix, an exit `Badge`, about 30 lines).
- **Ask.** `SiteTranscript`: runs of `{ command, lines, exit }`, with a `finding` line shape (location, rule, caught,
  fix) and an optional reveal.

## 5. A three-pane window needs a track size lint refuses

**Outcome: declined. The `tw-off-law` refusal of a `minmax()` track is the law; `6fr_6fr_7fr` is the sanctioned form. A panes prop would come with the transcript row.**

- **Repro.** `@wide:grid-cols-[minmax(0,21rem)_minmax(0,1fr)_minmax(0,1.15fr)]` in an `.astro` file: `basalt/tw-off-law`
  "Size tracks by fr, auto or minmax(0,1fr)".
- **Hand-written.** `@wide:grid-cols-[6fr_6fr_7fr]`; the panes size by share, not by the prompt's measure.
- **Ask.** None needed if `SiteWindow` takes panes (`panes={[…]}` with a divider), which the hero needed anyway.

## 6. SiteSplit's required `media` cannot come from an Astro slot under `astro check`

**Outcome: fixed. `SiteSplit` `media` is optional (Issue 6969). Replaces the three-line adapter `landing-b/Split.tsx`.**

- **Repro.** In an `.astro` page: `<SiteSplit title="…" text="…"><Fragment slot="media"><img … /></Fragment></SiteSplit>`.
  The build renders it, but `astro check` fails: "Property 'media' is missing in type … but required in type
  'SiteSplitProps'". `media={<img />}` is no way out: Astro hands an Astro template to the React part. The
  `apps/playground-astro` showcase uses the slot form; its check does not cover `site/pages`.
- **Hand-written.** `src/components/landing-b/Split.tsx`, a three-line adapter that passes `children` as `media`.
- **Ask.** `media` optional with `children` as its fallback, or every node prop of a static part optional where Astro
  fills it by slot.

## 7. App: the picture and the header action (fixed in the app, not the package)

**Outcome: fixed in the app, not the package (`ProofShot` `viewport`, `Layout` `primary`).**

- `src/components/ProofShot.astro` picks the phone or desktop capture by the window's width, so a narrow bento tile at
  1440 px shrinks a desktop capture past reading. It now takes an optional `viewport` (default unchanged).
- `Layout.astro` fixed the header's filled action to "Get started"; it now takes `primary` (default unchanged), and /lab/b
  points it at its prompt.

## 7. SitePicture's box has no size until a phone capture decodes, when the page crops with `aspect-auto`

**Outcome: filed. Issue 6977. `Hero.astro` keeps its two pinned pictures and `ProofShot` its `imageClassName` until then.**

- **Repro.** A phone file in a `SitePicture` with `narrow`, the image class `aspect-4/5 object-cover object-top @narrow:aspect-auto` (what `ProofShot` sets) in a container of 356 px, in the
  first screen, at a 390 px window: the `img` is 0 px high until its 780x1688 file decodes, then 770 px, and everything under it moves (layout shift 0.163, budget 0.05).
  `getComputedStyle(img).aspectRatio` is `auto` at that moment: the `width` and `height` the `source` carries only give a ratio while no author rule sets `aspect-ratio`.
- **Hand-written.** `Hero.astro` draws two pinned pictures, the phone capture as a fixed `aspect-4/5` crop below 30rem of the window and the desktop capture with no ratio class above it; `ProofShot`
  takes an `imageClassName` to allow that.
- **Ask.** `SitePicture` sets the ratio itself, from the file it shows, in a style the image class cannot clear (`aspect-ratio: <w> / <h>` per `source` set), or `imageClassName` is documented as
  replacing the ratio hint, with the crop form (`aspect-4/5`) as the only safe one above the fold.
