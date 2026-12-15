# Identity directions: rock-solid, fire, data

Plan row `rock-id-directions` (Issue 7236), 2026-12-15. Three identity directions for basalt-ui, rendered at
`/lab/identity-a`, `/lab/identity-b` and `/lab/identity-c` and ranked by a jury of five. The owner decides at the
gate of `rock-id-apply`; this file is what that row reads.

The records are `apps/marketing/src/components/identity/directions.ts` (mark, faces, texture, motion, accent), drawn
by `IdentityPage.astro` on four surfaces: the landing first screen at 1440 (headline "The UI framework for agents",
subline "Free and open source", the `overview` picture), the mark at 16, 32 and 64 px and as a header brand, an app
shell whose header carries the mark (the `dashboard` picture, app tokens unchanged), and the `charts` picture in the
direction's frame and numeral face. Apps keep zinc and #0077bd in all three.

## The three theses

|         | A: rock-solid                                                                                                      | B: fire                                                                                                                                    | C: data                                                                                                                     |
| ------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- |
| Thesis  | Weight and calm; the column joint as structure; no fire                                                            | One ember accent against basalt-black; the glow only on the brand surface                                                                  | The column field seen from the side is a bar chart                                                                          |
| Mark    | Column: a hexagonal prism, top face full ink, sides stepped down                                                   | Ember core: a hexagonal ring (a column top) with the ember at its centre                                                                   | Rising columns: three prism-capped bars on a baseline                                                                       |
| Faces   | Hubot Sans 800 at width 125 for headings and figures, Nunito Sans for text; no added face                          | Bricolage Grotesque 700 (added: `@fontsource/bricolage-grotesque` 5.3.1, latin 700 only) for headings, Nunito Sans, JetBrains Mono figures | JetBrains Mono 600 for headings and figures, Nunito Sans for text; no added face                                            |
| Texture | Column tops: a hairline hexagon joint grid (r 28), faded toward the words                                          | Warm joints: the hexagon grid (r 18) in ember, lit only inside a glow rising at the top right of the hero                                  | Column field: 18 bars in chart series 1 to 3 and a trend in series 4 on a baseline beside the words, chart gridlines behind |
| Motion  | Settle: words and the mark's faces rise 12 px and stop, 700 ms, 75 ms stagger, ease-enter; the joint grid fades in | Ignite: the glow and joints catch over 1200 ms, then breathe to 60 % over 6 s (the one loop); words lift over 500 ms                       | Draw: bars grow from the baseline over 600 ms, 25 ms stagger; the trend traces over 1200 ms; ease-enter                     |
| Accent  | Basalt slate `color-mix(in oklab, ink 72 %, chart-1)`: #2f3b49 light, #b7c5d7 dark                                 | Ember `color-mix(in oklch, bad 55 %, warn)`: #9e4512 light, #ffa778 dark; basalt-black #242427 / #232326                                   | Chart series 1 (#4374a6), no new colour                                                                                     |

Every duration is a multiple of a `--basalt-dur-*` token and every easing a `--basalt-ease-*` one, so reduced motion
(0 ms) stills all of it; each keyframe also sits inside `prefers-reduced-motion: no-preference`.

### Why the accents are mixes, not hex values

The site's stylesheet law (`apps/marketing/.stylelintrc.basalt.json`, the oxlint `basalt/color-literal` rule) refuses an
authored colour, `light-dark()` and a scheme fork, and a waiver writes `.basalt/record.txt`, which this row must not
touch. So each accent is a `color-mix` of two palette tokens, and B's basalt-black is the ink multiplied over the canvas
(`background-blend-mode: multiply`): the two swap between the schemes, so the product is the same near black in both.
The cost lands on B: its ember reaches only #9e4512 (rust) in light and #ffa778 (peach) in dark, both
duller than a real ember (about #ff5a1f). The law has no home for a brand-surface colour; `rock-id-apply` meets the same
wall with its planned `brand.css` (below).

## Jury

Shots: `cd apps/marketing && ./node_modules/.bin/basalt-ui shot /lab/identity-a /lab/identity-b /lab/identity-c --dist
dist --out .basalt/shots-id-2` (gitignored; round 1 came before the B glow and C field fixes). Bench: the ten pages of
`docs/landing/bench.json`, re-shot on 2026-12-15 by `make bench` into the gitignored `.design-parity/bench/2026-12-15/`
(the 2026-12-14 shots of `rock-lay-bench` were no longer on disk); its numbers were not committed.

Five fresh Claude agents (Sonnet), each with pictures only, in their own folder under random three-letter codes: per
direction the 1440 first screen light and dark, the app-shell crop, the chart crop and the mark crop, then thirteen
first screens (the three directions and the ten bench pages) in a shuffled order. Each ranked the directions 1 to 3 with
one sentence each and put all thirteen first screens in one order. Judge 2 first left its own three out of that order and
gave it when asked. Points: 3 for first, 2 for second, 1 for third.

| Judge | Shown | First                                                                                                                                                                                                                                                                                                                            | Second                                                                                                                                                                                                                           | Third                                                                                                                                                                                                         |
| ----- | ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1     | A-B-C | **B**: The orange hex-nut mark is the most distinctive and memorable of the three, it still reads clearly at 16 px, and the same orange carries from the hex-textured landing hero through the app header and the chart numerals.                                                                                                | **C**: The bar-glyph mark is the clearest at 16 px and the monospace type suits developers and agents, but the glyph and the blue palette feel generic and forgettable.                                                          | **A**: The heavy extended display type and the 3D prism are bold, but the prism turns into a muddy grey blob at 16 px, and the pale grey light hero feels washed out and gimmicky.                            |
| 2     | B-C-A | **B**: The orange hex-nut mark and honeycomb texture are the most ownable and memorable identity, the mark still reads as a ring at 16 px, and the dark hero looks confident and carries through to the app header. The blue nav square and the chart palette don't match the orange, and the light-scheme page has a dark hero. | **A**: A literal basalt-column mark, with a heavy extended display face that is distinctive and a clean, trustworthy grey-slate system. The mark gets muddy at 16 px, and the page is low-contrast and a little generic overall. | **C**: The mono headline and chart-bar hero fit developers and agents and tie neatly to the chart numerals. The bar-glyph mark reads like a generic analytics icon rather than something specific to Basalt.  |
| 3     | C-A-B | **B**: The orange hex-nut mark stays legible at 16 px on all three grounds, and the copper glow over a hex texture gives the page a warm, memorable character that holds from the landing page to the app header.                                                                                                                | **C**: The bar-chart mark reads cleanly at 16 px, and the monospace headline and numerals tie the landing page, the app and the chart together for a developer audience, but the mark is a generic chart icon.                   | **A**: The wide heavy grotesque headline is distinctive, but the grey 3D prism mark turns muddy at 16 px and the faint hex texture and neutral palette give it little to remember.                            |
| 4     | A-C-B | **B**: The orange hex-nut mark stays legible at 16 px and holds on light, dark and charcoal grounds. The ember hexagon glow on a charcoal hero, with a confident grotesque headline, is the only one of the three that feels memorable and finished.                                                                             | **C**: The bar-glyph mark is clear at small sizes, and the mono headline, mono numerals and chart-as-hero tie the landing page to the app and chart coherently. The mark is generic and the light fold is flat.                  | **A**: The heavy extended display type is distinctive, but the grey 3D prism muddies at 16 px and the whole page reads drab and low-contrast.                                                                 |
| 5     | B-A-C | **B**: The copper hex-nut mark is the most ownable and the only one that holds up at 16 px on all three grounds. It also carries a real texture (the hex field) and a confident heavy headline, and it stays coherent in both schemes.                                                                                           | **A**: The basalt-column mark and the extended heavy headline are distinctive, and the app and chart frames are clean. The mark turns muddy grey at 16 px, and the pale light-scheme fold is flat and low in contrast.           | **C**: It is tidy and coherent, with a mono headline and a chart hero that suit developers. The bar-chart mark reads like a stock analytics icon and says nothing about basalt, so it is the least memorable. |

| Direction | Points | First places |
| --------- | ------ | ------------ |
| A         | 7      | 0            |
| B         | 15     | 5            |
| C         | 8      | 0            |

### Bench placement

Each direction's first screen in the judge's order of all thirteen (1 is best), with how many of the ten bench pages it
was put above.

| Judge | A            | B           | C            | Bench first |
| ----- | ------------ | ----------- | ------------ | ----------- |
| 1     | 12 (above 1) | 5 (above 6) | 11 (above 1) | vercel-com  |
| 2     | 7 (above 5)  | 4 (above 7) | 11 (above 2) | raycast-com |
| 3     | 12 (above 0) | 9 (above 2) | 13 (above 0) | raycast-com |
| 4     | 13 (above 0) | 8 (above 3) | 12 (above 0) | raycast-com |
| 5     | 11 (above 1) | 6 (above 5) | 12 (above 1) | raycast-com |

B sits mid-bench: 4th to 9th of 13, above 2 to 7 of the ten bench pages. C sits at the bottom (11th to 13th, above at
most two), A too (11th to 13th) except for judge 2, who put it 7th. No direction beat Raycast, Linear or Resend for any
judge; judge 2 put B above Vercel.

## What decided

- **The mark at 16 px.** Every judge named it. B's ring with a core stays a ring; A's prism turns into a grey blob; C's
  bars read but read as a stock analytics icon.
- **Ownable and specific.** B is the only one tied to basalt and unlike the blue-grey field of developer-tool pages; C
  says chart, not basalt.
- **Warmth and contrast.** A was called drab, washed out and low in contrast in light; C flat; B confident in both
  schemes.
- **Against B:** the site header's blue square and the blue chart palette clash with the orange (two judges), and the
  hero stays dark in the light scheme. Both are for `rock-id-apply` to settle: the mark replaces the square; the charts
  stay blue by the owner's rule.

Jury pick: b

## What rock-id-apply must build (for B)

- **Mark:** `DIRECTIONS.b.mark` moves to `BrandMark.astro` (`currentColor`); `favicon.svg` draws it in #9e4512
  with a `prefers-color-scheme: dark` rule to #ffa778 on the tab; `favicon.ico` and `apple-touch-icon.png` from
  `scripts/brand-icons.ts`. An icon file is no stylesheet, so its hex values need no token.
- **Share card:** `shareImages: { mark }` with the B mark; `fonts` takes Bricolage Grotesque from
  `@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff` (satori reads .woff, not .woff2).
- **Faces:** the pin already in `apps/marketing/package.json`; declare the face only where a heading uses it, as
  `IdentityPage.astro` does, so other pages do not fetch it.
- **brand.css:** `--brand-accent: color-mix(in oklch, var(--basalt-bad) 55%, var(--basalt-warn))`, basalt-black as the
  ink multiplied over the canvas, the joint texture as the mask in `directions.ts`. A brighter ember than the palette
  mixes needs a brand-colour home the lint admits (a brand key in the series file emitted to a page-scoped sheet, or a
  stylelint exception for `--brand-*` declared in one file): that is a change under `packages/basalt-ui`, never this
  row's, and has to come first if the owner wants the hotter ember.
- **Motion:** Ignite on the hero ground only; durations and easing as in the record.
- **DESIGN.md `## Identity`:** the thesis, mark file, faces, texture, motion durations, the accent expression and its
  resolved values, and the rule "brand surfaces only; apps stay zinc and #0077bd".
