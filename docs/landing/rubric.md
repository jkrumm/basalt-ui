# Landing rubric

The rubric ships with the package: `packages/basalt-ui/agent/reviewer/rubric-landing.md`. `basalt-ui shot --landing <routes>` (default
`/`) marks the pages it scores; `basalt-site-reviewer` applies it. A page at 70 or more with no gate hit has cleared the floor;
the owner's verdict passes it (2026-12-16, replacing "the jury winner goes live" and the champion rule of `CONCEPT.md`). A gate hit is
a cap on the total; 88 is the target.

## Calibration (2026-12-11)

Blind fresh Sonnet scorers on pictures only, no brief; the median of three where three ran. Strong pages had to reach 80 and an average
generated page stay under 60; since round 3 the bounds are human positives at 70 or more with no gate hit and the two rejected pages
under 65. A missed bound changes the items, not the scores. One scorer moves by about ±3 points, so a verdict within 3 of a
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
negatives pass, both positives miss 78. The owner then set the window gate to 150 (80 stays the builder's target) and the positive
bar to 70 with no gate on the total (2026-12-16). Round 2: basalt-ui.com 60, FPP beta 60, linear.app 74, ui.shadcn.com 74; every
bound holds. Every score and the reasons: `round-3-calibration.md`.
