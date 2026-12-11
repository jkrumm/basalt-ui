# Round 1: the jury for basalt-ui.com (2026-12-11)

Plan row `land-site-jury`. The procedure is "Choosing between variants" of `CONCEPT.md`; the scores are by `rubric.md`. Variant B, the guards, won every
bar and is the live home page. The page that stood there is `/lab/before`; A and C stay at `/lab/a` and `/lab/c`. B is no longer at `/lab/b`.

## Result

| Bar                                                  | Needed                   | B                                     |
| ---------------------------------------------------- | ------------------------ | ------------------------------------- |
| Score by the landing rubric, median of three scorers | 80 or more               | 82                                    |
| Gate hit                                             | none                     | none                                  |
| Five-second test                                     | four of five right       | 5 of 5                                |
| Pairs against the other variants, both orders        | four of five             | A 4:1 and 4:1, C 5:0 and 5:0          |
| Pairs against the live page, both orders             | four of five             | 5:0 and 5:0                           |
| Three competitor first screens                       | not to lose to all three | won all three, 6:0 each (limit below) |

## How it ran

- **Pictures.** `basalt-ui shot / /lab/a /lab/b /lab/c --dist dist --landing` on the build of master at 3.25.0: the first-screen crops at 1440x900 and
  390x844 and the full page, light and dark. Judges saw copies under random three-letter codes, so no file name said which page it was.
- **Judges.** Fresh agents with no shared context, pictures only. Tiers mixed: five-second and pair judges were two Haiku, two Sonnet, one Opus; the
  competitor bench three judges (Haiku, Sonnet, Opus) per order; scorers two Sonnet and one Opus.
- **Five-second test.** Each judge saw one first screen (1440 and 390, light) and answered what it is, for whom, what is different, what to click. A judge is
  right when the answers match the brief: a React toolkit for dashboards and internal tools, for developers building with a coding agent, with the variant's
  thesis as the difference.
- **Pairs.** Each pair went to five judges in both orders with four pictures per page (first screen light and dark, phone first screen, full page).
- **Competitors.** First screens of three React component libraries shot the same day (two of them shadcn/ui and ReUI; unlicensed pictures, kept in the gitignored shot folder
  and in no commit, pull request or artifact). Three judges per order, first screens only.
- **Section rule.** "A section of a losing variant enters the winner only when four of five judges preferred it" needs a vote per section. None was run, so
  no section was taken over; A's tour sections are the candidates for round two.

## Scores

Each axis and the total are the median of three scorers (the three totals in brackets). A page within 3 of a bar takes three scorers, as the rubric says; all four had three.

| Page                           | Total (the three scores) | Message 25 | Proof 15 | Visual 20 | Craft 10 | Motion 5 | Mobile 10 | Action 15 | Gates | Five-second |
| ------------------------------ | ------------------------ | ---------- | -------- | --------- | -------- | -------- | --------- | --------- | ----- | ----------- |
| Before (live until today)      | 60 (58, 60, 66)          | 15         | 9        | 7         | 7        | 2        | 10        | 10        | none  | 0 of 5      |
| A, everything is already there | 83 (83, 81, 92)          | 20         | 12       | 16        | 8        | 2        | 9         | 15        | none  | 5 of 5      |
| **B, the guards**              | **82** (82, 83, 79)      | 22         | 12       | 15        | 7        | 2        | 9         | 14        | none  | 5 of 5      |
| C, one accent color            | 79 (79, 80, 76)          | 19         | 12       | 15        | 8        | 3        | 9         | 14        | none  | 5 of 5      |

A scored one point above B by the rubric and lost the pair 1:4 in both orders: the judges read A's headline as generic ("Everything around your data is already built")
and B's as the product's difference. The rubric credits what a page shows; the pairs credit what a developer takes away in the first screen. The plan's rule is both, and B is the
only page that clears both.

The before page failed the five-second test on the third question: all five judges called it a React framework for dashboards, docs and content sites and named
the one look across both as its difference; none named the agent or the guards, which the brief makes the promise.

## Votes and reasons

**B against A.** Forward (B shown second): B 4, A 1. Reverse: B 4, A 1. The four who picked B wrote, in other words: it names who it is for (teams whose coding agent builds React
dashboards), shows the lint failing and naming its fix beside the real product, and gives one prompt to copy. The one who picked A in each order (the Opus judge both times) wrote that A says plainly what the toolkit is, puts one primary action above a large real dashboard and stays calm, while B's fold
splits attention over a prompt block, an install field, a demo button and a lint log.

**B against C.** B 5:0 in both orders. C's theming headline "sells a feature most UI kits claim" and three near-identical cards that differ in hue; B names the audience and the mechanism.

**A against C.** A 3:2 forward and 5:0 reverse: A won, below the bar in one order. A does not take part in the final.

**B against the page before.** B 5:0 in both orders: it names the audience and problem in the headline and shows a lint failure beside the real product, where the old first screen
leaves its right half empty and says "dashboards, docs and content sites".

**B against three competitor first screens.** B won each in both orders, 6 of 6. The reasons were the same for all three: B names the exact reader, shows proof next to the claim and gives a one-click action.
**Limit:** the bench judges were told the reader is a developer who builds dashboards with a coding agent, which is B's thesis; against a neutral reader the margin would be smaller, and shadcn/ui's 130k stars were
the one credibility point a judge gave to a competitor.

## Decided

- B replaces the home page; the old page is `/lab/before`, `/lab/index` lists what is not live. Revert: `git revert` the commit that made it, or copy `apps/marketing/src/pages/lab/before.astro` over `apps/marketing/src/pages/index.astro` with the import paths one level up and `noindex` removed from its `Layout` tag (the lab page is noindex, the home page must not be).
- B's first-screen capture is now two pinned pictures (a 4:5 crop of the phone capture while the hero window is narrower than 30rem, the desktop capture from there): the viewport-picked picture left its box unsized until it
  decoded, a layout shift of 0.163 at 390, over the budget of 0.05. Friction item 7 of `friction/land-site-b.md` states the gap for the package.

## The five weakest items, for round two

From B's three scorers, items each named, ordered by points left:

1. **Proof, "others use it, checkably", 3 of 6.** A release, a licence and counts, no named user or app that runs on it. The page cannot invent one; round two names the apps the maintainer really runs.
2. **Visual, "one focal point, at most three text levels beside the picture", 2 of 4.** The first screen holds the headline, a prompt card (label, body, button, note), an install pill and a demo button above a two-pane picture.
3. **Craft, "one spacing rhythm, no dead area", 2 of 4.** Empty columns beside short text, half-empty rows in "A wrong layout" and "One command", wide grey padding around the table and chart captures.
4. **Craft, "product pictures legible and finished", 2 of 3.** The table, form and chart captures of "The parts are built" are small at page scale; the table is a shrunk whole page.
5. **Motion, 2 of 5.** Stills credit the allowance only. Recorded evidence of the lint run turning from red to green would earn the rest.

Below the five: one figure ("126 rules in 6 files, 97 held by a type") has no source link (Proof, every figure sourced, 0 of 1); the first-screen dashboard fills about a quarter of the fold (Visual, 6 of 8).

## Where the pictures are

The boards are the Report filed on this Issue (our own shots, inlined). The shot folder, the judges' answers and the competitor pictures stay in `~/.local/state/basalt-landing-jury`, off the repository.
