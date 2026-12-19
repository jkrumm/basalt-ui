# Round 2: basalt-ui.com after the jury (2026-12-11)

Plan row `land-site-round2`. Round 1 (`round-1.md`) put variant B live at 82. This round fixes its five weakest items, replaces the page code that
`land-up-parts` made redundant, and scores the result by `rubric.md` with fresh scorers. The concept is unchanged: the owner's word after the retrospective.

## Result

Medians of three fresh Sonnet scorers on pictures only (`basalt-site-reviewer`; the three totals in brackets). No gate was hit by any of them.

| Page                                         | Total (the three scores) | Message 25 | Proof 15 | Visual 20 | Craft 10 | Motion 5 | Mobile 10 | Action 15 |
| -------------------------------------------- | ------------------------ | ---------- | -------- | --------- | -------- | -------- | --------- | --------- |
| Before: the page live this morning, rescored | 82 (79, 83, 82)          | 22         | 13       | 13        | 7        | 3        | 9         | 14        |
| Round 1 of this row                          | 86 (86, 86, 89)          | 22         | 15       | 16        | 7        | 3        | 9         | 15        |
| Round 2                                      | 90 (90, 88, 90)          | 23         | 14       | 16        | 7        | 5        | 9         | 15        |
| Round 3                                      | 91 (92, 89, 91)          | 23         | 14       | 16        | 8        | 5        | 10        | 15        |
| **Round 4, on `SiteTranscript`: ships**      | **91** (94, 91, 90)      | 23         | 14       | 18        | 8        | 5        | 9         | 15        |

The target was 88; round 3 met it and the jury. Round 4 is the same page after master landed `SiteTranscript` (the hero's lint pane and the init and doctor windows are now that part), which changed the rendering and so needed its own scoring and jury; it is the last round the plan allows. The axis medians need not add up to the median of the totals (round 1: 87 against 86): each scorer's axes add to that scorer's own total.

**Motion 3 to 5 is mostly evidence, not new motion.** The page before already staggered the lint lines in. What changed is that the second run now enters after a beat, so the red run reads before the green one, and the rubric gives
the second Motion item only on recorded evidence: `scripts/motion-strip.mjs` seeks the page's own CSS animations at 0, 120, 240, 360, 480, 640 and 800 ms and shoots the hero window, then once under reduced motion. The scorers of the
before page did not get those frames; the three after-scorers read all eight.

## The jury

The champion rule of `CONCEPT.md`, as the plan words it: the new page replaces the live one only if five fresh judges prefer it in both orders. Each judge saw four pictures per page (first screen light and dark at 1440, the phone first screen, the full page in light) under random codes.
Two Haiku and three Sonnet judges per order.

| Round         | New page shown second | New page shown first | Verdict                                              |
| ------------- | --------------------- | -------------------- | ---------------------------------------------------- |
| 2 (scored 90) | 5 of 5                | 0 of 5               | not met: all ten judges picked the page shown second |
| 3 (scored 91) | 5 of 5                | 5 of 5               | met                                                  |
| 4 (scored 91) | 5 of 5                | 5 of 5               | met, on the page that ships                          |

Round 2's split looks like an order effect, but the reasons were not: the five who picked the old page named its install command and demo button next to the prompt, which round 2 had taken off the fold to give the page one focal point. Round 3 put them back
(the install pill and the demo button left of the prompt, as in round 1) and every judge in both orders picked the new page, most of them for the blue `Copy the prompt` button, the plain first line ("A React toolkit for the dashboards and internal tools your coding agent builds") and
the three-apps section. The rubric did not mind either way (91 with them, 90 without; the focal-point item read 2, 2 and 3 of 4 in both rounds), and the jury wanted them: the plan decides by the jury, so they stay.

**Limits.** Scorers and judges are all Claude models: the same family reads both pages. No Opus judge ran (an Opus worker needs a stated reason and none of this is novel logic). The judges were not told who the reader is, and the shadcn/ui first screen was not in this bench.

## The five weakest items of round 1

| Item (round 1 score)                          | What changed                                                                                                                                                                  | Now         |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| Proof, others use it checkably (3 of 6)       | "Three apps of ours run on it, with public source": Free Planning Poker, Software Factory, basalt-ui-obsidian, each with a link to the `package.json` that declares basalt-ui | 5 of 6      |
| Visual, one focal point (2 of 4)              | The prompt is the one action and the cost sits under it; the first line says what the product is; the install pill and demo button stay beside the prompt (jury, above)       | 2 to 3 of 4 |
| Craft, spacing rhythm and dead areas (2 of 4) | Lint before and after side by side, `init` and `doctor` side by side, both full width; bento tiles share a row height; the figure bands are `SiteBand` tone raised            | 3 of 4      |
| Craft, product pictures legible (2 of 3)      | The table and chart tiles are crops of the 2x capture (no sidebar, no padding well); phone captures below 30rem; code wraps at 390 and the lint path breaks at a space        | 2 to 3 of 3 |
| Motion (2 of 5)                               | Recorded frames and a longer beat between the red and the green run                                                                                                           | 4 to 5 of 5 |

Also from the list: the figure "126 rules in 6 files, 97 held by a type" now sits beside a link to the rule files (Proof, every figure sourced: 0 to 1 of 1); the first-screen product share stayed at about 49 % (8 of 8).

## The page code the shipped parts replaced

| Hand-written in round 1                                    | Now                                                                                                                         |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `landing-b/Split.tsx` (a React shim for `SiteSplit` media) | deleted; `SiteSplit` takes `<Fragment slot="media">`                                                                        |
| `landing-b/PromptBlock.astro`'s own filled `Button`        | `SiteCodeBlock` `action`, with the Umami event as `data-*` on it (master's `data-*` pass-through landed while this row ran) |
| the close band's own grid and heading                      | `SiteSection` inside `SiteBand`                                                                                             |
| the lint section's two stacked blocks beside a text column | `SiteSection` with two columns                                                                                              |

Kept by hand, each with its reason: the hero grid (the shipped `SiteHero` stacked layout put the prompt above the product and left about a third of the fold's height to the product against about half), `InstallRow.astro` (the install block's copy button has no attribute slot). `SiteTranscript` landed on master while this row ran and replaced `Transcript.astro` and the hero's lint pane; the round-4 numbers are on that version.

## Decided

- Three apps are named as the ones that run on it, and the section says they are the maintainer's own. Revert: delete `APPS_SECTION` in `words.ts` and its `SiteSection` in `Sections.astro`.
- The install pill and demo button stay beside the prompt (jury, above). Revert: drop `InstallRow` from `Hero.astro`; round 2's first screen is the result.
- The bento pictures are CSS crops (offsets and widths in percent of the image) of captures already in the repository, not new captures. Revert: `<ProofShot id>` without `imageClassName`.
- The new page goes live without waiting for the owner: his word of 2026-12-11.

## What is left

From the three round-4 scorers (Visual 17 to 18, Craft 7 to 8, Mobile 9 on all three), ordered by points:

1. **Visual 18 of 20.** The prompt card still competes with the headline (focal point 2 to 3 of 4); the hero is a headline over a framed picture (bold element 3 of 4); four text or code panels in a row (pictures differ 3 of 4), and the reviewer section shows the rubric table rather than a scored page.
2. **Message 23 of 25 and Proof 14 of 15.** The three-apps section is names and links, with no picture of them running; the questions are closed at rest, so the shadcn row we lose does not show. The headline names the agent loop, and "React toolkit" arrives in the line under it.
3. **Craft 8 of 10.** The hero dashboard's labels are about 7 px at 1440; at 390 the app names in the three-apps section are as large as the heading above them (the `SiteFacts` value size) and the `init` command in the transcript breaks inside `--profile`.
4. **Mobile 9 of 10 on all three scorers:** only a slice of the dashboard shows at the bottom of the 390 first screen.

None of these is a gate. A fifth round would not stop at 88: the plan caps at four and this page is at 91.

## Where the pictures are

The shot folders (`apps/marketing/.basalt/shots-0` the page before, `shots-1` to `shots-4`), the scorers' `last.json` files and the jury's pictures stay off the repository: each shot folder carries its own `.gitignore`, the jury's under `~/.local/state/basalt-landing-round2`.
