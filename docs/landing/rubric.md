# Landing rubric

The rubric ships with the package: `packages/basalt-ui/agent/reviewer/rubric-landing.md`. `basalt-ui shot --landing <routes>` (default
`/`) marks the pages it scores; `basalt-site-reviewer` applies it. A variant may enter the jury at 75; a page replaces the live one
at 80 with no gate hit and the champion rule of `CONCEPT.md`; 88 is the target after round two.

## Calibration (2026-12-11)

Blind fresh Sonnet scorers on pictures only, no brief; the median of three where three ran. Strong pages must reach 80 and an average
generated page stays under 60; else the items change, not the scores. One scorer moves by about ±3 points, so a verdict within 3 of a
bar takes three scorers.

| Page                                   | Scores                                 |
| -------------------------------------- | -------------------------------------- |
| ui.shadcn.com                          | 78, 82, 81                             |
| linear.app                             | 84, 81, 80                             |
| a one-pass generated SaaS landing page | 0 (invented quotes); 45 before any cap |
| basalt-ui.com, the recorded floor      | 64, 64, 66                             |

The first item set scored shadcn/ui 49 and Linear 48. What changed: the product picture counts beside the words, a gate no longer
fires on a plain headline over the real product or on faint fine print, a short page is not asked for sections it has no room for, a
blemish a visitor would not notice costs nothing, and the full-page shot of a landing route scrolls the page first, so lazy pictures
are in it.
