# Landing rubric: 100 points

For a page in the persuade posture only; articles, docs and app pages keep `rubric-site.md` and `rubric.md` of the package. The scorer is a fresh agent that did not build the
page and sees only pictures: the first screen at 1440x900 and 390x844, then the full page in both schemes, then the brief. Points are earned, not deducted: a page
with no defects and no message scores low.

## Gates

| Gate | Cap |
|-|-|
| No real product in the first screen at 1440 | 59 |
| Four or more refused patterns (`patterns.md`, Refused) | 55 |
| A competitor could sign the headline | Message at most 12 |
| An invented or unsourced number, quote or logo | 0, the page does not ship |
| Horizontal scroll at 390, or text below contrast in either scheme | 69 |

## Items

| Axis | Item | Points |
|-|-|-|
| **Message 25** | headline names the category and the difference | 8 |
| | from the first screen alone, five fresh readers say what, for whom and what is different (3 each) | 9 |
| | every section heading is a claim | 4 |
| | every claim has evidence in the same section | 4 |
| **Proof 15** | a real artifact from real use | 5 |
| | numbers with a source or a command | 4 |
| | a build record in place of customers: releases, licence, apps that run on it | 3 |
| | an honest limit, or a comparison with a row we lose | 3 |
| **Visual 20** | the rendered product covers at least 40 % of the first screen at 1440 | 8 |
| | one focal point, at most three text levels in the first screen | 4 |
| | one bold element that belongs to this product; the composition is not the stock skeleton | 4 |
| | every picture is different and answers its heading | 4 |
| **Craft 10** | spacing on the scale, one left edge, no dead area larger than a section gap | 4 |
| | type steps in order, both schemes equally finished | 3 |
| | no placeholder, clipped tile or unreadable label inside a product picture | 3 |
| **Motion 5** | motion shows the product working | 3 |
| | 100 to 600 ms, still under reduced motion, never delays the action (a still page gets 3 in total) | 2 |
| **Mobile 10** | headline, action and a piece of the product without scrolling at 390 | 4 |
| | targets of 44 px, the menu reaches every page and the action | 3 |
| | the product picture is recomposed, not shrunk | 3 |
| **Action 15** | one primary action, the same words at least twice | 5 |
| | the first success takes one click or one paste | 5 |
| | no competing button, at most six navigation items | 3 |
| | the friction line stands beside the action | 2 |

## Calibration

Before the rubric is used for a verdict, score shadcn/ui, Linear and one average generated page with it, blind. It is calibrated when the first two reach 80 and the
average page stays under 60; else fix the items, not the scores. Today's basalt-ui.com is the recorded floor.

## Bars

| Use | Score |
|-|-|
| a variant may enter the jury | 75 |
| a page may replace the live one | 80, no gate hit, and the champion rule of `CONCEPT.md` |
| target after round two | 88 |

## Output

One line per item: points, the picture cited, the reason in one sentence. Then the score per axis, the total, and the three changes that would earn the most points.
