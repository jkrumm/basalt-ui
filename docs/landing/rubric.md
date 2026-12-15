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

## Round 3 (2026-12-15, rock-lay-rules)

The gated rubric (words, motion, numeric figures, bench median; weights 20/10/20/10/15/10/15), three fresh scorers per page,
medians: basalt-ui.com 3.29.0 60, FPP beta 60, linear.app 60 (the 80-word window gate; 73 to 75 before it), ui.shadcn.com 76. The
negatives pass, both positives miss 78, so the row is blocked. Every score and the reasons: `round-3-calibration.md`.
