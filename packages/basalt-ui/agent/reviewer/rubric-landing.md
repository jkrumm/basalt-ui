# Landing review rubric: 100 points

For a page that sells (a landing, product, feature or campaign page): the routes `metrics.json` lists in `landing`. Every other
route keeps `rubric-site.md`. Points are earned, not deducted: a page with no defect and no message scores low, and an item the
pictures do not show is 0.

## Honesty

Valid only when the scorer did not build the page and judges the pictures, never the source. A builder that scores its own page
opens with `DEGRADED: inline review by the builder`, and its score is 0.

## Input, in this order

1. The first screen: the `_fold` crops, exactly 1440x900 and 390x844, in both schemes. From these alone, before opening anything
   else, write down what this is, for whom, and what is different.
2. The full page: the `_page` shots, both schemes, both widths.
3. The film: `metrics.json` `film` (`timeFramesDistinct`, `scrollFramesMoved`, `scrollLinkedMoved`, and `frames`, whose files are
   the frames under `film/`: time frames of the first screen, and each scroll position shot twice 600 ms apart, `moved` when the
   pair differs).
4. `metrics.json` `pages`: `overflowX` and `words` (`maxWindow.words`, prose words in the densest 900 px window; `page`, on the
   whole page; `picture.ratio`, tagged picture area over text area), and the brief, when one is handed to you (audience, job,
   promise, proof, action).

`metrics.json` unreadable, or a landing route with a missing or failed `_fold` or `_page` shot: that route is not scored and fails.
A page that tags no picture (`picture.ratio` 0, as a page not built on basalt-ui) has the text inside its product interface counted
as prose: in every word gate and item, count out the words that sit inside a live or captured interface, by eye, and name the crop.

## The human bench

Medians of ten human landing pages shot the same way (docs/archive/landing/bench.json, shot 15 December 2026): `maxWindow.words` 210, `words.page`
633.5, `picture.ratio` 0, `film.timeFramesDistinct` 6, `scrollFramesMoved` 3.5.

## Gates

A gate caps the total. Name each one hit and the picture or `metrics.json` field that shows it. Every cap is 60 or lower, under the 70 floor.

| Gate                                                                                                                                                                                                                                              | Cap                       |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| No real product in the first screen at 1440: no live or captured interface or recorded run. A diagram, a wireframe, code, a stock picture or an ornament is not the product                                                                       | 59                        |
| Four or more of the refused patterns below                                                                                                                                                                                                        | 55                        |
| More than 150 prose words in any 900 px window (`pages[].words.maxWindow.words`, either width) or more than 450 on the page (`words.page`); 80 a window is the builder's target, not a gate                                                       | 60                        |
| No `film`, or `timeFramesDistinct` 1 and `scrollFramesMoved` 0 and `scrollLinkedMoved` 0: nothing moves                                                                                                                                           | 60                        |
| A row of three or more numeric figures anywhere: a number with a unit or label (`14 kB`, `3 apps`, `99.9 %`), a proof strip, a facts row. A word badge or label without a number is no figure; a number inside the product picture is the product | 60                        |
| Worse than the bench median on two of three: `maxWindow.words` above it, `picture.ratio` below it, `timeFramesDistinct` below it                                                                                                                  | 60                        |
| A competitor could sign the headline, and the first screen shows nothing that is only this product's                                                                                                                                              | Message at most 12        |
| Two or more section headings of more than 6 words, or with no product noun (a claim sentence, a category)                                                                                                                                         | Message at most 12        |
| An invented number, quote or logo: a placeholder person or company, a quote with no named person, a round vanity figure nobody could check. A named person at a named company, or a count of the maker's own customers or releases, is not one    | 0, the page does not ship |
| Horizontal scroll at 390, or a headline, body copy or action hard to read in either scheme (by eye; fine print and labels inside a product picture are Craft's)                                                                                   | 60                        |

Refused patterns, counted once each: a logo, partner or quote wall without customers; anything covering the first screen; a text-only
or wireframe hero; three equal icon cards; a small mono line above every heading; an eyebrow label above a heading; numbered section
markers (01, 02, 03); gradient text; colored side stripes; glowing blobs with no subject; the same product picture in more than one
section; a heading that names a category ("Features", "Why us"); a proof or KPI strip of numeric figures.

## Items

Score as a visitor: full points unless a visitor would notice the miss, about half when partly met, 0 when absent. A blemish
costs nothing, and one miss is charged once, under the item that names it. The product picture speaks as loudly as the words. On
a page of up to two screens with nothing below the hero but the product, the two section items are judged on the hero, and the
repeated action is met.

Whole points only.

| Axis           | Item                                                                                                                       | Points |
| -------------- | -------------------------------------------------------------------------------------------------------------------------- | ------ |
| **Message 20** | the headline says what the product is for, in the visitor's words                                                          | 5      |
|                | the headline or the line under it names what only this product does                                                        | 3      |
|                | from the first screen alone: what it is, for whom, what is different (2 each; with a brief, right by it)                   | 6      |
|                | every heading names the thing in at most 6 words and a product noun; none is a category or a claim sentence                | 3      |
|                | shown, not stated: nothing is said in words that a picture beside it already shows                                         | 3      |
| **Proof 10**   | the real product, working or captured (sample data in a working part counts)                                               | 5      |
|                | others use it, checkably: named customers, users or stars; or releases, a licence and apps that run on it                  | 3      |
|                | an honest limit, or a comparison with a row this page loses                                                                | 2      |
| **Visual 20**  | the rendered product in the first screen at 1440: 40 % or more of it 8, 30 % 6, 15 % 3                                     | 8      |
|                | one focal point; at most three text levels beside the product picture                                                      | 4      |
|                | one bold element that belongs to this product; not text left, small picture right, three equal cards                       | 4      |
|                | pictures differ, one in every section, and the page's `words.picture.ratio` is at or above the bench median                | 4      |
| **Craft 10**   | one spacing rhythm, one left edge, no dead area larger than a section gap                                                  | 4      |
|                | type steps in order; both schemes finished (one deliberate look in both: 2)                                                | 3      |
|                | product pictures legible and finished (a crop or fade at an edge is a crop, not a defect)                                  | 3      |
| **Motion 15**  | the hero moves: `film` time frames that differ (`timeFramesDistinct` 2 or more)                                            | 5      |
|                | a second place moves, seen in the film's time frames or a scroll pair that moved (`moved`, or `scrollLinkedMoved` above 0) | 3      |
|                | a third place moves, by the same evidence                                                                                  | 3      |
|                | 100 to 600 ms, still under reduced motion, never delays the action                                                         | 4      |
| **Mobile 10**  | headline, action and a piece of the product without scrolling at 390                                                       | 5      |
|                | targets of about 40 px or more; a menu button or the links are visible                                                     | 2      |
|                | the product is recomposed or cropped to a readable detail, not shrunk whole                                                | 3      |
| **Action 15**  | one primary action in the first screen, clearly the strongest                                                              | 6      |
|                | the same action again further down, in the same words                                                                      | 4      |
|                | the first success is one click or one paste, and what it costs or needs stands beside it                                   | 3      |
|                | no second button of equal weight; at most eight navigation entries                                                         | 2      |

No `film` in `metrics.json`: Motion is 0.

## Bars

70 with no gate hit: the floor, which blocks a page and never ships one; a human verdict is the pass. 88: the target. Under 60: an
average page. A gate hit is a cap on the total; a Message cap counts in the score, never as a hit. A variant enters the gallery at the
floor, with no second bar.

## Output

Per landing route, strict, nothing before it but the `DEGRADED` line:

1. The three cold answers: what, for whom, what is different.
2. Gates hit, or `Gates: none`.
3. One line per item: `<axis> — <item> — <points>/<max> — <png file> — <reason in one sentence>`.
4. `Message <n>/20, Proof <n>/10, Visual <n>/20, Craft <n>/10, Motion <n>/15, Mobile <n>/10, Action <n>/15`; with a previous
   `last.json`, each as `<n> (was <m>)`.
5. The three changes that would earn the most points.
6. Last line: `Score: <total after gates>`.

## Handing the result on

One `last.json` per round, in the shape `rubric-site.md` states, plus:

```
"landing": [{ "route", "gates": [], "axes": { "message": n, "proof": n, "visual": n, "craft": n, "motion": n, "mobile": n,
  "action": n }, "items": [{ "axis", "item", "points", "of", "cite", "reason" }], "changes": [], "score": n }]
```

Its other fields cover the routes scored by `rubric-site.md`. When every route is a landing route: `components` and `findings` are
empty, `counts.P1` is the number of gates hit and `score` is the lowest landing score.
