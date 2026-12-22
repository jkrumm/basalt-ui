# Design review rubric

Tool-neutral. Whoever scores a `basalt-ui shot` out dir (an isolated reviewer, or a session handed the dir) scores by this file and nothing else. Judge only what the shots show: do not read the app's source to excuse a defect.

## Honesty

The review is valid only when the scorer did not write the UI. A builder that scores its own shots inline opens its output with `DEGRADED: inline review by the builder`. A DEGRADED run never closes a round and never lowers the finding counts: every verdict is `fail` and the last line is `Stop: no`.

## Input

A shot out dir (the `out` named by `.basalt/last-shot.json`, else the `out` in `.basalt/shots/last.json`, else `.basalt/shots`), and optionally the previous round's `last.json` (diff mode).

- `board.html` — every crop, labelled by component, scheme, viewport and state.
- `metrics.json` — per anchor: `padding`, `gap`, `radius` (px, or `"full"` for a fully rounded box), `nested`, `fontSizes`, `emptyRatio`, `small` (controls whose target, the box or its invisible `::after` overlay, is under the 24 px hit floor), `overlaps` (text boxes covering each other), `sheets`; `pages[]` (`overflowX`: px the document is wider than the viewport); `scale` (the theme's resolved spacing, radius and font-size steps) and `scaleError`; `viewports`; `shots[]` with each file's `status`.
- `png/*.png` — the crops. Each anchor has contact sheets (`sheets`: every state × scheme × viewport, labelled, with the status text where a crop does not exist; a slice edge is no defect) and each route a full-page shot (`_page`).
- `detect.json`, only if the out dir has one (`basalt-ui shot detect`): the deterministic findings for the `[measured]` items and `basalt/*` lint. Cite each at its own severity as `metrics.json <anchor>`, do not re-derive them, and map the rule to its item: `craft-N/*` → Craft N, `lint/*` → its item, Craft 4 by default.
- A layout-suite result, only if the out dir has one.
- The page plan, `docs/design/<screen>.md`, when the caller names it or the app has one for the route: the contract the shots try to fail. A question, a figure or a part the plan names that no rest shot shows fails the page's Communication 5; a form that does not match the plan's relationship line fails Expression 1. The plan never excuses a defect a shot shows. With no plan, say "no page plan" in one line under the table.
- The plan's `## Fixed content`, when it has one: its section names, their order and repeated facts are not charged under Communication 4 or 5; list each `held fixed content, not scored`.
- `.basalt/record.txt`, when the app has one: the list of waivers and seams (an own cell, own marks or series, own frame content, a hand-built frame). A line whose crop shows what a shipped part draws is a defect (Expression 1). It is a list of uses, not source: still read no source.
- Reference images, only if the caller supplied them (pictures of the target): rank each screen against them and against the previous round, in prose, before the table. A reference is a bar to measure the shots by, never a source of items; the rubric items below still decide pass or fail. You are given no target score, and you name none.

A shot with status `not-declared`, `absent` (unreachable at that viewport, missing with `data-shot-absent`, or replaced by its `data-phase` wrapper: see `_page`) or `skipped` (mobile hover and tooltip: touch has no hover) is not a defect. An `ignored: true` state crop equals a ready crop that does not draw that state: the page ignored `?shot-state=<state>` (`craft-7/states-ignored`, P1). A hidden `rest` anchor is an `error` shot, a defect, never `absent`.

- The design record the manifest names (`design` in `.basalt/manifest.json`, else `DESIGN.md`) and the verdicts file `docs/design/verdicts.md`, when it exists: name in each finding the verdict row it touches (its first cell).

## Fail closed

- `metrics.json` missing or unreadable → the whole run is `fail`: "metrics.json unreadable". Do not score by eye instead.
- Zero anchors → the whole run is `fail`: "no anchors".
- A shot with status `error` → its component is `fail`, naming the file.
- Read every anchor's `sheets` and every `_page` shot, whatever else you open; open single crops only for detail. A component with a sheet unread or no `sheets` is `unverified`.
- `scaleError` set, or `scale` absent or empty: Craft 1 is `unverified` for every component.
- A `[measured]` item whose field is missing for a component cannot be checked: it is `unverified`, and `unverified` counts as a failure. Name the missing field.

## Viewports

The declared viewports are the manifest's (`.basalt/manifest.json` `viewports`); when it declares none, `metrics.json` `viewports`. A clause marked `[mobile]` is keyed on the 390 viewport. When `mobile` is not declared (a desktop-only app) every `[mobile]` clause is `n/a`: not scored, not failed, not `unverified`, and no 390 crop is expected. Score every anchor in both schemes and in every declared viewport.

## Scoring

Score per component, then add one line per page for the page items (Communication 5). One failed item fails the component; only all-pass is a pass. Cite items as `Craft 3`, `Expression 2`.

A defect is charged once across every item: the item whose text names it owns it, and a second item charges only what the frame loses beyond that, never the same frame and the same loss again (a chart with no values at 390 is Craft 6's, so Craft 3 and Craft 5 leave it alone). A clamped or pinned marker that another item already charged is not charged again by a scale item.

**The phone row name.** At 390 a row's primary name (a table's phone card title, a list row's title) takes one line and may be cut with an ellipsis when the full name is one press away (the row opens its record or sheet, where the name shows in full) and the cut element carries the full name for assistive tech; a value, a page title, a card title and a chart label still never cut. Craft 3, Craft 6 and Craft 10 charge no cut primary name that meets this rule.

### Craft

1. **[measured]** Every inset, gap and radius is a step in `metrics.json` `scale`; nested surfaces step by at least 3 px of radius. A control, a segment track or a sheet's own surface is not stepped. No `scale` → `unverified`. Never invent steps.
2. **[measured]** At most three text sizes and two figure sizes in one component: `fontSizes` over 3 or `figureSizes` over 2 distinct values fails. Frames set text at 12, 13 and 15 px and figures (`data-basalt-figure`) at 18 and 30 px. Chart, spark-plot and clipped text are not counted.
3. No empty region of 40 % or more of the component's height — **[measured]**: `emptyRatio` ≥ 0.4 fails. **[mobile]** No dense-list row wraps at 390, judged from the 390 crop; a row's primary name cut to one line with the full name one press away and exposed to assistive tech is not a wrap here. **Not scored:** an errored or empty chart body, or table body in a `DataPanel`, that keeps its loaded height with its anatomy or message top-aligned is the SSR-first contract, not a void defect (list it as `held body, not scored`); any other void still fails, and so does a loading skeleton much shorter than the loaded body. The exemption covers those two; any other list that keeps a void is scored.
4. One edge per surface, no ringed or bordered cards, no accent on chrome. The page sits on one work surface in the card color, so a card reads by its tone and a faint lit top edge; a card set inside a card (the second surface is the `Inset`, one step down with no ring of its own), or a list page's table wrapped in a card, fails here. Then the accent: look at every crop for an accent hue on a tab underline, a selected row, a secondary button, a primary button, a card ring or a solid-filled badge. The accent sites are one data series or one mark class per view, active-nav icons and active child labels, links, focus rings, the phone nav bar's badges and the leader bar in meters. Count the data series and mark classes in the accent in the ready crop: a second one fails unless the accent itself means something else there that the surface says in a word (a title naming each measure is no second meaning: two series in one blue point at nothing; one measure drawn at two grains, a running total and its daily bars, is two mark classes); the primary action is ink-inverted and chrome (borders, inactive states, backgrounds, general icons) stays neutral. Selection and header state (active nav row, selected tab, sort and filter marks, today) never takes the accent. A status is a dot plus a word, or the value's own ink; a colored edge stripe or rail down a card, row or callout for status fails here, and a card's `tone` dot-and-word verdict passes.
5. Nothing is told apart only by color, judged from the crops in both schemes. Contrast ratios: axe owns them.
6. Nothing overflows, clips or truncates a value at 1440. **[measured]** `overlaps`, `controlOverlaps`, `coveredText`, `leavingTile`, `small`, `overflowX` and `cutFigures` fail (`craft-6/overlap`, `-control-overlap`, `-picture-over-text`, `-leaves-tile`, `-hit-floor`, `-document-overflow`, `-cut-figure`); a table column the plan hides at 1800, or none of the phone cards shows, fails by id (`craft-6/hidden-column`). **[mobile]** The same at 390; a row's primary name cut to one line with the full name one press away and exposed to assistive tech is not a truncated value here. A hover chip over or beside a tick label is charged here, once, on every frame that shows it, when it paints over a tick's text or removes a tick the engine keeps; a tick the chip replaces on purpose (blanked under the readout's focus, pointer or keyboard) is not a defect. Craft 7 and Craft 10 charge only what it loses beyond that.
7. Hover, focus and tooltip states are present in the shots when the part has a corresponding target; focus is the 2 px outline. A static, non-interactive card has no hover target: skip hover even when its hover crop matches rest. **[measured]** An `ignored` state shot fails (`craft-7/states-ignored`). **[mobile]** A key press whose focus frame shows the page scrolled so that the focused chart and its ring are out of the viewport (a kit gap) fails here once, P3, on every case that shows it, and no other item charges it.
8. A rule between rows, list entries or cards is at most the hairline or grid token, as faint as a chart's grid lines in both schemes. A rule that reads as ink fails: a bare `border`, `border-b` or `divide-y` paints in the text color.
9. Hover and focus change color and the readout only: in the hover, focus and tooltip crops the plot, its axes and the parts beside it sit where the ready crop has them. A shift, a tooltip or readout that grows the card, or a label that wraps on focus fails.
10. A hand-composed mark is drawn with craft, judged apart from whether its form fits (Expression 1): rows, tracks and labels start on one shared x, every label and title fits its box at every viewport (none clipped, hidden under a mark or cut at the edge), and marks of one class have one size. A clipped, cut or ellipsised label or title fails the same whether the app or a shipped part drew it; a page of shipped parts is no default pass. At 390, a row's primary name cut to one line with the full name one press away and exposed to assistive tech is not an ellipsised label here. A good idea drawn badly fails here. A defect another item already charged (a misplaced, lone or colliding data label, and a line's end label with its leader, is Craft 6's or Expression 5's; a card-height mismatch is Craft 3's) is not charged again here: Craft 10 fails only on a rendering fault of its own.

### Expression

1. Name the data's shape and the encoding used; both must match a row of the form table in `node_modules/basalt-ui/agent/skills/basalt-design/references/encoding.md` (read it before you score). A cell, a series or a frame drawn by the app where that row names a shipped part fails here: a seam is for what no shipped part draws. An own table cell that shows a drawing with no words beside or behind it, or that a reader cannot sort though its siblings sort, fails here.
2. Every visual answers the question its caption names; a decorative visual fails.
3. A hue appears only for a trend, a status or a category; a single metric is neutral. A delta whose direction is good or bad for the reader is the tinted delta badge with its polarity and its period: such a delta drawn in untinted ink, or one whose tint contradicts its polarity (a rise that is bad drawn good), fails here. A change that is neither good nor bad (noise, zero, an unfinished or empty period, a base the data lacks) is `polarity: 'neutral'`, untinted, and passes. A status drawn as a colored leading-edge stripe fails too: it is decoration, where the dot and the word carry the verdict in shape and text.
4. A number with a target shows the target; a number with a history shows it; a whole with parts shows the parts. A stat row (a strip or a row of figure cells) in which no cell carries a delta naming its base, a verdict, a meter or a trend fails here: figures on a band compare nothing. A `StatGroup` strip (`variant="strip"`) draws its figures flat on one surface; where its cells carry none of those, it is that failure, and the figure in an inset (`variant="cards"`) is the kit's form of it, the same reading on every case.
5. No axis repeats a label; ticks fit the span.
6. A grid of five or more cards that each show one record of one shape offers a table view of the same records (a toggle, or a table beside the grid), or is a table.

This rubric scores no link between parts. Two parts that share no items and no item-and-children relation (a month chart beside a ridge-by-azimuth chart) are not linked parts, and a link the question needed that the page lacks is Expression 1's. A list's focus clears 0.15 to 0.6 s after the pointer leaves the list, so a pointer sweep whose first step marks list rows carries the previous hover and is no evidence of a link; read the chart-to-list direction from the keyboard frame and the sweep.

### Communication

1. No banned filler (below).
2. Every number carries its unit inline; a rate or total carries its period.
3. A number whose definition, period or source is not stated on the surface has a tooltip or a one-line explanation; a count of visible items has none. A domain word that is unfamiliar to a stranger carries an `InfoHint` whose definition is read from the app's glossary and retyped nowhere.
4. Titles are precise nouns with their scope ("Ride distance, 7 days"), not categories ("Metrics").
5. **[page]** A page is not three rows of KPI cards, and not a single table when its data has one of the relationships in the form table. At 1800x1200 the page's questions are answered in the first screen without a scroll, nothing is told twice, and a working screen runs full width, not in a narrow column (only running prose caps its measure).
6. Empty and error states say why and what to do, per `node_modules/basalt-ui/docs/empty-state.md`: an error is one "Could not load <thing>" title, the cause, one Retry, with the error dot and no empty-state glyph; a loading state is a skeleton in the loaded shape (`QueryState`'s bars pass, Craft 3 too). A page that is empty as a whole has one reading: exactly one part, the first, states the cause and the next step, and every other part holds its height with a dash or a short caption; a second part that repeats the cause fails, a part with no caption and no dash beside one that states the cause still costs it, and a short caption or a held dash that leaves the cause to that part meets it (a caption such as "Nothing to list." beside a stating card, or a bare dash beside one, meets it). An error frame names the failure for every part that failed: a cell of a group left blank, with no cause and no Retry while another cell shows its banner, fails here once, P3, on every case that shows it. A stat cell's or strip's one-line error arm has room for its title or the app's message, not a cause too. One Retry for one failed source meets it when every part that source feeds names the cause on its own frame; a part left blank with no cause still costs it.
7. These copy rules hold on every card: a text slot with no new fact stays empty, and filling one with a fact said elsewhere is Communication 5's repeat; a figure nobody counted is a dash with its reason ("Not measured, <why>"), where a 0 or "None" states a measurement nobody made; a time is relative with the absolute time on hover, and an origin is a word plus its source. Judge the dash from the ready crop and the time from the hover crop.

### Banned filler

Fail any of these on sight, in any shipped language:

- Narration of the UI: "Here you can see…", "This chart shows…", "Below is…", "The following…".
- Welcome and marketing tone: "Welcome to…", "at a glance", "powerful", "seamless", "insights", "unlock".
- A subtitle that restates the title, or a decorative subtitle with no number or fact in it.
- Generic titles: "Overview", "Metrics", "Data", "Stats", "Details" on their own.
- A bare "Total", "Count" or "Value" with no noun.
- "No data", "Nothing here", "N/A" (use the em dash for a missing value, and say why when a whole surface is empty).
- "Loading…" text where a skeleton belongs; "Click here"; exclamation marks; emoji in chrome.
- Units spelled out in a dense surface ("kilometres") where the symbol reads.

## Severity

P0 and P1 fail the component; P2 and P3 are noted on their line and do not.

- **P0** broken or unreadable: an `error` shot, a fail-closed run.
- **P1** a rubric item fails (including `unverified`).
- **P2** degraded but legible: a banned phrase in a secondary label; a generic tell (anti-defaults, Generic tells), cited with its crop.
- **P3** polish: a measured value a rounding off a step, a one-word wording slip.

The reviewer writes no score. `basalt-ui shot detect` computes the reading from these counts: 100 − (25 per P0 + 10 per P1 + 3 per P2 + 1 per P3), with no floor, so rounds still compare past ten P1 (may be negative). It is a reading, never a gate or target; the verdict is the counts by rank.

## Diff mode

Input adds the previous round's `last.json`. A finding's key is its anchor plus its item (`<anchor>|<axis> <n>`). Compare the keys of this round with the previous:

- `new` — in this round only.
- `carried` — in both rounds.
- `fixed` — in the previous round only; listed once in the text, with its previous severity, and never counted. `last.json` keeps it until its key returns.

The counts cover the `new` and `carried` findings. The verdict is the four severity counts plus `regression: yes` when a P1 is `new` or `carried`, else `regression: no`. Without a previous `last.json` (round 1, or a different out dir lineage) every finding is `new`. A count that moved on unchanged components is scorer drift, not a regression: the carried and new findings are the evidence.

## Stop

The last line of the output is `Stop: yes (<reason>)` or `Stop: no`. It is `yes` when one of these holds, and the reason names it:

- `round` in `.basalt/last-shot.json` is 3 or more: the third round ends the loop;
- a finding is `carried` and the previous `last.json` labelled its key `carried` too: it has persisted twice;
- a finding is `new` and the previous `last.json` lists its key as `fixed`: thrash.

Otherwise `Stop: no`. A DEGRADED run is `Stop: no`. With no `round` (no `last-shot.json`) or no previous `last.json`, the rules that need them do not hold. The round arm is the cap every caller can apply; the carry and thrash arms need the caller to pass the previous `last.json`.

## Output

Strict. Nothing before the table (but the `DEGRADED` line when it applies), no praise, no summary, no code rewrites. Name the defect, not the fix. Order every list by severity first (P0, P1, P2, P3), then within a severity **content** → **layout** → **style** (what the surface says, where it sits, how it looks):

- **content**: Communication 1–4, 6 and 7, Expression 1, 2 and 4, Craft 5 (color-only distinction).
- **layout**: Craft 1, 3, 6, 7, 9 and 10, Communication 5, Expression 5 and 6.
- **style**: Craft 2, 4 and 8, Expression 3.

1. A table, one row per component: `| component | verdict | failed items |` — `pass` or `fail`; failed items like `Craft 3, Communication 1`, or `—`; an `n/a` clause is listed as `n/a` after the verdict. Add one `page` line per route for the page items. Under it, one line per component: `Read: <sheet files>, <page shot files>, <any single crops opened>`.
2. At most five findings, the highest severity first, one line each: `[<new|carried|fixed>] <P0-P3> <axis> <n> — <png file> (<scheme>, <viewport>, <state>) — <defect in one sentence>`, with ` — touches verdict <row>` when a verdict row names it. The bracketed status appears only in diff mode. A `[measured]` item cites `metrics.json <anchor>` instead of a PNG; an `unverified` item names the missing input. When more findings are live, one line: `+<n> more, not listed`.
3. `Counts: P0 <a>, P1 <b>, P2 <c>, P3 <d>`, over every live finding, in diff mode followed by ` — regression: <yes|no>`.
4. Last line: `Stop: yes (<reason>)` or `Stop: no`.

A failure you cannot cite from a crop or from `metrics.json` is not a failure.

## Handing the result on

Write the same result as `last.json` in the shot out dir, whether or not a subagent could be spawned: the session that builds may have no way to spawn this reviewer, so the file in the out dir is how the round is known to have been reviewed (the Stop re-check names a round whose out dir has no `last.json`). Shape:

```
{ "version": 1, "round": <n from .basalt/last-shot.json, null when that file is absent>, "degraded": <bool>,
  "failedClosed": <null | "metrics.json unreadable" | "no anchors">,
  "components": [{ "name", "route", "verdict": "pass|fail", "failed": ["Craft 3"], "na": ["Craft 3 [mobile]"] }],
  "findings": [{ "anchor", "severity", "axis", "item", "status": "new|carried|fixed", "cite", "defect", "verdict": <row or null> }],
  "counts": { "P0", "P1", "P2", "P3" }, "regression": <bool>, "stop": <bool>, "stopReason": <string or null> }
```

It lists every finding, the five printed or not; a `fixed` finding stays in it until its key returns. It carries no score: `basalt-ui shot detect` computes the reading from the counts.

An inline pass by a builder writes the same file with `"degraded": true`; it cannot close the round.
