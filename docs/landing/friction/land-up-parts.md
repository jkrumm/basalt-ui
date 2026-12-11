# Plan row land-up-parts: what went into the package

The outcome of every entry sits under its heading in `land-site-a.md`, `land-site-b.md` and `land-site-c.md`. The rule: a gap two pages hit, or one page
hand-wrote more than 20 lines for, is fixed until the change reaches about ten files; the rest is one signal each.

## Fixed in Issue 6969

| Fix                                                      | Pages that hit it   | Hand-written code it replaces (round 2 deletes it)                                                                                                        |
| -------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SiteCodeBlock` `action`: a filled, labelled copy button | A, B, C             | `landing-a/PromptBar.astro`, `landing-b/PromptBlock.astro`                                                                                                |
| `SiteSplit` `media` optional in the type                 | A, B, C             | `media={null}` in A and C, `landing-b/Split.tsx`                                                                                                          |
| `SiteSection`: the shared heading over a full-width body | A, C                | the copied `BlockHead` classes in four sections of A and one of C                                                                                         |
| Skill `basalt-landing` `references/patterns.md`          | builders of A and B | the prompt-bar line named a block whose copy control hides on hover; "a section of your own" named `BLOCK_FRAME` and no heading; the slot form of `media` |

## Filed as signals (issue, entry)

| Issue | Entry                                                       |
| ----- | ----------------------------------------------------------- |
| 6972  | A4 `SiteBand` is no container                               |
| 6973  | B2 `SiteHero` title width and actions after children        |
| 6975  | B3 `SiteBand` tone that stays dark                          |
| 6976  | B4 `SiteTranscript` (in by the rule, cut by the size limit) |
| 6977  | B7 `SitePicture` ratio from the file                        |
| 6978  | C1 static accent switch, C4 one picture per accent          |
| 6979  | C2 `setAppearance` without persisting                       |
| 6980  | C9 `SwatchPicker` size, C12 `SwatchPicker` in `ASTRO_PARTS` |
| 6981  | C11 page-scoped accent sheet                                |

Declined: B5 (the lint law is right), C5 (a hex in code is refused on purpose), C8 (the budgets doing their job).

## Free Planning Poker's signals to basalt-ui, as of 2026-12-11

| Signal                                                                   | Outcome                                                                |
| ------------------------------------------------------------------------ | ---------------------------------------------------------------------- |
| `--dist` serves `index.html` for a file-format route (Issues 6962, 6966) | filed; Issue 6962 runs, 6966 is its duplicate and waits on it          |
| `SiteStory` shot stacked only (Issue 6967)                               | filed; queued, not started                                             |
| `SiteHead` article without Article JSON-LD (Issue 6964)                  | filed; running                                                         |
| `basaltAstro` speculation exclude (Issue 6965)                           | filed; running                                                         |
| no headline token between 30 and 52 px (Issue 6855)                      | fixed on master: `text-headline`, 40 px (skill `patterns.md` names it) |
| `RichTooltip` lazy popup (Issue 6788)                                    | declined here: an app control, not a landing gap                       |

Later signals go to the next release.
