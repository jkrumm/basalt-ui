# Content-site review rubric

Tool-neutral. Whoever scores a `basalt-ui shot` out dir of a content site (an isolated reviewer, or a session handed the dir) scores by this file and nothing else. Judge only what the shots show: do not read the site's source to excuse a defect. The app rubric (`rubric.md`) scores cards, charts and tables of an app; this one scores pages that are prose, code, figures and landing blocks.

## Honesty

The review is valid only when the scorer did not write the pages. A builder that scores its own shots inline opens its output with `DEGRADED: inline review by the builder`. A DEGRADED run never closes a round: every verdict is `fail` and the last line is `Stop: no`.

## Input

A shot out dir (the `out` named by `.basalt/last-shot.json`, else `.basalt/shots`) and optionally the previous round's `last.json` (diff mode).

- `board.html`, `png/*.png` — every crop, labelled by anchor, scheme, viewport and state. An anchor is a page's article, a section outside an article, or a landing block, named `article-1`, `section-2`, `site-hero-1`. Each has `sheets` (slice cuts are fine), each route a full-page shot (`_page`).
- `metrics.json` — per anchor: `padding`, `gap`, `radius`, `nested`, `emptyRatio`, `small`, `overlaps`, `controlOverlaps`, `coveredText`, `leavingTile`, `sheets`; `pages[]` (`overflowX`, `cutFigures`); `scale`, `scaleError`; `viewports`; `shots[]` with each file's `status`; `rubric: "content"`. `fontSizes` is read but no cap applies: prose sets its own ladder.
- `detect.json`, only if present: the deterministic findings. Cite each at its own severity as `metrics.json <anchor>` and do not re-derive it. On a content round it reports no type-size or empty-region finding, nor a radius step inside wider padding.

A route in `metrics.json` `landing` is scored like any other route; `_fold` is a route's first screen (1440x900, 390x844), not an anchor.

A shot with status `not-declared`, `absent` or `skipped` is not a defect: a content page has no data states, and mobile has no hover. A hidden `rest` anchor is an `error` shot, a defect.

- The design record the manifest names (`design` in `.basalt/manifest.json`, else `DESIGN.md`) and the verdicts file `docs/design/verdicts.md`, when it exists: name in each finding the verdict row it touches (its first cell).

## Fail closed

- `metrics.json` missing or unreadable → the whole run is `fail`: "metrics.json unreadable". Zero anchors → "no anchors", unless every route is in `landing` and has its `_fold` and `_page` shots. Do not score by eye instead.
- A shot with status `error` → its anchor is `fail`, naming the file.
- Read every anchor's `sheets` and every `_page` shot; open single crops only for detail. An unread sheet makes its anchor `unverified`.
- `scaleError` set, or `scale` absent or empty: Craft 1 is `unverified` for every anchor. A `[measured]` item with a missing field is `unverified`; `unverified` counts as a failure.
- Mobile clauses apply only when the manifest declares the mobile viewport; else they are `n/a`.

## Scoring

Score per anchor, then one line per page for the page items. One failed item fails the anchor. A defect is charged once, by the item whose text names it.

### Craft

1. **[measured]** Every inset, gap and radius is a step in `metrics.json` `scale`. No `scale` → `unverified`.
2. Prose reads as one ladder: body text of one size and one measure (about 45 to 80 characters a line at 1800), headings that step down in order, no heading smaller than the body it leads. Any number of sizes passes if they step in order; two near-equal sizes (under 2 px apart) in one block do not. Prose and headings only: a part's own labels (card meta, ticks, table header, footnote) follow its type scale.
3. A short page ends where its content ends: a void beneath the content that the page shot shows as an unfinished layout fails; a short tag or list page does not.
4. One edge per surface, no accent on chrome, no colored edge stripe down a callout or card. A callout is told by its label and its icon, not only by color.
5. Nothing is told apart only by color, judged from the crops in both schemes (contrast is axe's).
6. Nothing overflows or hides a value at 1800 or at 390. **[measured]** `overlaps`, `controlOverlaps`, `coveredText`, `leavingTile`, `small`, `overflowX` and `cutFigures` fail. A code block or table wider than the column scrolls inside its own box at 390, not the page: not a clip. Text in a closed `details` is not overlap. **[mobile]** a control on a code block (copy) never covers its first line.
7. Links, nav entries and controls show a focus ring (the 2 px outline) in the focus crop; a link is told from body text by more than color.
8. A rule between sections is at most the hairline token, faint in both schemes.
9. A code block is one frame: its title or terminal bar inside it, the copy control at the top end inside the box (never under the code, never over its first line), one background, never a second window around a frame.

### Expression

1. The page has an identity from type, spacing and layout, on the one accent: a landing page has a statement, a first action and one picture of what the site is; an article opens with its title, date and reading time before any picture.
2. Every figure, picture and chart answers the question its caption names; a decorative visual fails.
3. A hue appears for a link, a status or a category; running text and headings stay neutral.
4. The hierarchy reads at a glance: one h1 per page, sections scannable by their headings, code and tables set apart from prose.
5. A list of five or more items of one shape (posts, projects) is a list or a table with the facts that tell them apart (date, tag, summary), never a bare run of titles.

### Communication

1. No banned filler (below).
2. A page title and every heading is a precise noun phrase, not a category ("Notes", "Blog", "Stuff").
3. Dates are absolute and in one format; a reading time or a count carries its unit.
4. A link says where it goes ("Read the migration guide"), never "here" or "click here".
5. **[page]** The first screen at 1800 says what the page is and what to do next; nothing is told twice (a title repeated as a subtitle, an intro that restates the heading).
6. Code carries its language or a title where the prose does not name it; a table has a caption or a lead-in sentence; a figure has a caption.
7. A page with no items (an empty tag, an unknown route) says why and links on.

### Banned filler

Fail on sight: "Welcome to…", "at a glance", "powerful", "seamless", "unlock", "in today's world", "Here you can see…", "This article will…", a subtitle that restates the title, generic titles on their own ("Overview", "Details"), "Click here", exclamation marks, emoji in chrome. The shapes: a "Not X. Y." turn, a heading of more than 6 words on a page that sells, and a second-person metaphor ("at your fingertips", "under your thumb", "in your pocket", "in the palm of your hand", "has your back", "speaks your language", "meets you where you are").

## Severity

P0 and P1 fail the component; P2 and P3 are noted on their line and do not.

- **P0** broken or unreadable: an `error` shot, a fail-closed run.
- **P1** a rubric item fails (including `unverified`).
- **P2** degraded but legible: a banned phrase in a secondary label.
- **P3** polish: a measured value a rounding off a step, a one-word wording slip.

The reviewer writes no score: `basalt-ui shot detect` computes the reading from the counts, 100 − (25 per P0 + 10 per P1 + 3 per P2 + 1 per P3), with no floor. It is a reading, never a gate.

## Diff mode

A finding's key is its anchor plus its item. Label each `new` (this round only), `carried` (both) or `fixed` (previous only: listed once in the text, never counted; `last.json` keeps it until its key returns). The verdict is the four severity counts plus `regression: yes` when a P1 is `new` or `carried`, else `regression: no`.

## Stop

The last line of the output is `Stop: yes (<reason>)` or `Stop: no`. It is `yes` when one of these holds, and the reason names it:

- `round` in `.basalt/last-shot.json` is 3 or more: the third round ends the loop;
- a finding is `carried` and the previous `last.json` labelled its key `carried` too: it has persisted twice;
- a finding is `new` and the previous `last.json` lists its key as `fixed`: thrash.

Otherwise `Stop: no`. A DEGRADED run is `Stop: no`. With no `round` (no `last-shot.json`) or no previous `last.json`, the rules that need them do not hold. The round arm is the cap every caller can apply; the carry and thrash arms need the caller to pass the previous `last.json`.

## Output

Strict. Nothing before the table (but the `DEGRADED` line when it applies), no praise, no summary, no code rewrites. Name the defect, not the fix. Order every list by severity first (P0, P1, P2, P3), then within a severity **content** (Communication, Expression 1, 2 and 5, Craft 5) → **layout** (Craft 1, 3, 6 and 7, Expression 4, Communication 5) → **style** (Craft 2, 4, 8 and 9, Expression 3).

1. A table, one row per anchor: `| component | verdict | failed items |`; add one `page` line per route; under it one `Read: <sheet files>, <page shot files>` line per anchor.
2. At most five findings, the highest severity first, one line each: `[<new|carried|fixed>] <P0-P3> <axis> <n> — <png file> (<scheme>, <viewport>, <state>) — <defect in one sentence>`, with ` — touches verdict <row>` when a verdict row names it. The bracketed status appears only in diff mode. A `[measured]` item cites `metrics.json <anchor>`. When more findings are live, one line: `+<n> more, not listed`.
3. `Counts: P0 <a>, P1 <b>, P2 <c>, P3 <d>`, over every live finding, in diff mode followed by ` — regression: <yes|no>`.
4. Last line: `Stop: yes (<reason>)` or `Stop: no`.

## Handing the result on

Write the same result as `last.json` in the shot out dir, whether or not a subagent could be spawned: the session that builds may have no way to spawn this reviewer, so the file in the out dir is how the round is known to have been reviewed (the Stop re-check names a round whose out dir has no `last.json`). Shape:

```
{ "version": 1, "round": <n from .basalt/last-shot.json, null when absent>, "degraded": <bool>,
  "failedClosed": <null | "metrics.json unreadable" | "no anchors">,
  "components": [{ "name", "route", "verdict": "pass|fail", "failed": ["Craft 3"], "na": [] }],
  "findings": [{ "anchor", "severity", "axis", "item", "status": "new|carried|fixed", "cite", "defect", "verdict": <row or null> }],
  "counts": { "P0", "P1", "P2", "P3" }, "regression": <bool>, "stop": <bool>, "stopReason": <string or null> }
```

It lists every finding, the five printed or not; a `fixed` finding stays in it until its key returns. It carries no score: `basalt-ui shot detect` computes the reading from the counts.
