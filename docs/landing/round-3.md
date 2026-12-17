# Landing round 3: the design session's page

The page of basalt-ui.com since 2026-12-16, measured against the owner's word gates. The rubric and its calibration are in
`rubric.md` and `round-3-calibration.md`.

## What this round decided

- `/` is the design session's page since 2026-12-16 (the owner's answer to question 4 of round 1: "/lab/hand becomes /"). The page
  before it is `/lab/r2`, not indexed and outside the sitemap.
- The word gates are the owner's of 2026-12-16 (question 1): at most 150 prose words per 900 px window and 450 per page, with 80
  per window as the builder's target. A positive page scores at least 70, a negative one under 65.
- The words of the page are `apps/marketing/src/components/hand/words.ts`; its made-up company is `components/hand/data.ts`. The
  four live islands are tagged `data-shot-picture`, so the shot counts their text as picture, not prose.
- The gate is a measured number written down here, not a CI check: the shot suite already runs on a pull request that touches the
  page.

## Measured

The shot counts prose outside headings, chrome, controls and tagged pictures (`packages/basalt-ui/src/cli/shot/words.ts`);
`maxWindow` slides a 900 px window in 100 px steps. 2026-12-17, `/` at origin/master 663eac85d, light scheme (the dark scheme reads
the same words):

| Viewport  | Gate              | `page` words | `maxWindow` words per window | `top` | `headingWords` | `screens` | picture/text `ratio` |
| --------- | ----------------- | ------------ | ---------------------------- | ----- | -------------- | --------- | -------------------- |
| 1800x1200 | at most 450 / 150 | 348          | 111                          | 0     | 36             | 10        | 12.05                |
| 390x844   | at most 450 / 150 | 348          | 111                          | 0     | 36             | 19        | 9.77                 |

Both gates pass with no cut: 348 against 450 a page, 111 against 150 per window. The 80-word builder target is missed in the
first window only (111, all of them in the hero section), which is why it is a target and not a gate. No word was
cut and `words.ts` is unchanged.

Command: `bun run --cwd apps/marketing build`, then in `apps/marketing`:
`./node_modules/.bin/basalt-ui shot / --dist dist --out .basalt/shots-1 --landing / --film` (read with
`jq '.. | objects | select(has("maxWindow")) | {page, headingWords, maxWindow}' .basalt/shots-1/metrics.json`).

## Upstreamed

The package changes the round asked for:

- 7286: DataTable view switch: tooltips, and Display opens downwards.
- 7308: ButtonGroup shares borders.
- 7311: EventList: an arriving row enters with motion.
- 7380: DataTable: a column the plan hides stays reachable.
- 7364: input border at ink 20 % in both schemes.

Package changes to a part the page uses (`StatCard`), named by their release note:

- 7605: a stat card's context line sits beside the figure on one baseline.
- 7452: a StatCard wraps its delta chip onto its own line when the label does not fit.
- 7567: a stat card's stretched link rises above its chart while it has keyboard focus.
