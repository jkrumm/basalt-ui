# Verdict: the ten ReUI references, rebuilt (reach-reference-pages)

Issue 3999, 2026-12-01. The question: can basalt-ui v3 build the ten references the owner picked after the ReUI benchmark
(`docs/v3/BENCHMARK-REUI.md`) from its public exports alone, the way a consumer would? Each was built as a playground
page under `apps/playground/src/routes/kit/reach/`, from the shipped skills, with seeded data through a query, every
control in the URL, loading, empty and error frames, a phone form and both schemes. No ReUI code, data or asset was
copied; the reference images stay outside git.

**Answer: yes for nine of ten in structure and behavior, with no waiver.** Two pages match their reference outright,
seven match it in part, and one (the energy cards) cannot take the reference's layout: a figure beside its chart. Every
page passes lint with no waiver, and the quality matrix passes on all ten. What stands between "in part" and "met" is the
findings below: four fixed in this PR, the rest filed as six `reach-fix-*` rows that `rc-final-review` waits for.

## Per reference

Lines are the page's code: total (route / seeded data / query). Seams are the lines `basalt-ui lint --stats` wrote to
`apps/playground/.basalt/record.txt`. Reviewer is the `basalt-design-reviewer` score of the route in round 3 and round
5 (shot dirs `reach-r3`, `reach-r5`; the rubric floors nothing, so a page with many P1s goes negative).

| #   | Route                       | Verdict | Lines                | Seams                 | Reviewer r3 → r5 |
| --- | --------------------------- | ------- | -------------------- | --------------------- | ---------------- |
| 11  | `/kit/reach/slo`            | partly  | 621 (426 / 186 / 9)  | 1 custom series       | 49 → 79          |
| 12  | `/kit/reach/campaigns`      | partly  | 866 (270 / 587 / 9)  | 3 cells, 1 frame body | 10 → 20          |
| 13  | `/kit/reach/service-visits` | partly  | 670 (375 / 269 / 26) | 1 cell, 1 filter slot | 70 → 79          |
| 14  | `/kit/reach/product-kpis`   | partly  | 516 (297 / 209 / 10) | 2 cells, 1 frame body | 30 → 30          |
| 15  | `/kit/reach/prospects`      | partly  | 512 (332 / 156 / 24) | none                  | 50 → 50          |
| 16  | `/kit/reach/inbound-leads`  | met     | 345 (246 / 89 / 10)  | 2 custom series       | 59 → 80          |
| 17  | `/kit/reach/floor-price`    | partly  | 384 (270 / 104 / 10) | none                  | 70 → 70          |
| 18  | `/kit/reach/job-tiles`      | met     | 568 (335 / 224 / 9)  | none                  | -2 → 39          |
| 19  | `/kit/reach/run-history`    | partly  | 488 (320 / 159 / 9)  | none                  | 50 → 77          |
| 20  | `/kit/reach/energy`         | partly  | 424 (333 / 82 / 9)   | none                  | 100 → 80         |

Totals: 12 seam uses, 0 waivers, 0 bespoke directories, 5394 lines. Reviewer round 5: P0 0, P1 39, P2 1, P3 3; 17
findings of round 3 fixed. Of the 39 P1, 35 sit in shipped parts (the type scale and radius of the frames, the accent on
sort arrows and the today mark, focus chips over tick labels, phone-card cuts) and are the rows below; energy's drop from
100 is four focus chips over ticks that round 3 did not shoot. The fact count (`shot detect --facts <route file>`, P2,
not failing) reports, per page: slo 14, campaigns 3, service-visits 9, product-kpis 17, prospects 6,
inbound-leads 8, floor-price 10, job-tiles 25, run-history 8, energy 9; most count menu items and accessible names, which is a finding
(`reach-fix-guidance` 4), not page copy said twice.

What each page does and does not hold:

- **11 Reliability index.** Met: counted tabs, toolbar (search, objective, window, team), the table, a lollipop of every
  SLO's budget worst first with one focus shared with the table, legend counts, footer. Partly: the pane head no longer
  follows focus (a pane has no readout slot, so the reading is the tooltip), the Details sheet has no tabs.
- **12 Campaign performance.** Met: six-figure strip that follows the filters, sparklines, ROAS bullet against target,
  progress, selection with a bulk bar, numbered pages, a phone card. Partly: the toned change on conversions and CPA and the
  spend cell are own cells (no kind draws them); the logo tile is a 16 px icon, and it was dropped so long names get an
  ellipsis at 390.
- **13 Service visits.** Met: a 21-day grid with a two-line day header, today marked, status glyph tiles, a coverage meter
  with a verdict, the week in the URL, a legend. Partly: the 21 days still scroll about 21 px at 1800 (the day column's
  floor), which cost the row selection and row actions; a phone list replaces the grid.
- **14 Product KPIs.** Met: range in the query key, revenue with this period against the one before, profit tinted when
  negative, KPI status segments, rows with no sales or returned. Partly: the promo-week ticks have no month header and no
  popover, the guardrails are steppers in a toolbar row (no head popover), the product photo is an icon (dropped at 390).
- **15 Prospects.** Met: counted intent tiles that filter, growth, intent meter, status, an owner select that writes.
  Partly: the hand-over dialog and the column picker are not built; tile counts do not follow the header filters; the
  owner name is cut at its select width.
- **16 Inbound leads.** Met: this year against last with dots, a fitted trend and a moving average, grain, display and
  trend controls in the URL, the period readout following focus. The color swatch (a third head control) does not
  compile: the head caps at two by design.
- **17 Floor price.** Met: spread band, the floor recolored below the alert line, top bid dashed, the alert line labelled
  on a right axis, end marker, the stat strip. Partly: the alert is a toggle, not a popover with a level input.
- **18 Job health tiles.** Met: four tiles (tracker, sparkline against the SLO line with breaches marked, failed against
  timed out, progress to the next run) over the jobs table they summarise, one focus for the tracker and the table.
- **19 Run history.** Met: strip, a 20-run tracker per job (height is duration, color the outcome, a skip a dot), last
  run, success with p95, the legend. Partly: the strip's outcome bar is text (a strip has no chart slot); the phone card
  drops the tracker.
- **20 Energy.** Met in content: charge plan with its window, price with the cheap zone, forecast and average, seven days
  against a target. Not met in shape: the figure sits above the chart, because ChartCard has no side layout and a hand-built
  frame may not hold a chart.

Where the reference is weaker than the rules, the page follows the rules: every view and filter survives a reload (none of
the references keep state), the common state is drawn quiet and only the exception takes a status color, status is a fill
and never colored text, every delta names its base, times read relative to the data's own clock, the bars start at zero
(the reference's self-sufficiency axis starts at 60), a hover writes into the figure's period instead of a tooltip over the
marks, and the y ticks keep their contrast (the floor-price reference's are near black on its panel).

## Findings

Fixed in this PR (the package, each in its own commit):

1. `shot detect --facts` was refused by the CLI's flag list although detect implements it; it now also takes one route
   file, since a file-routed page is one file among its siblings.
2. The pager's range label ("1–10 of 30") was cut to "1–…": the rows-per-page select took the free width.
3. A `TableToolbar` inside a `DataPanel` body had its focus rings clipped by the panel's row region (the matrix's
   ring walk failed campaigns and product-kpis).
4. The hover guard did not know a table spark's fixed reading column as a readout line, so every walked spark in a table
   failed it.

Filed as plan rows (briefs in `docs/v3/issues/reach/`), each waited for by `rc-final-review`:

| Row                      | What it closes                                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `reach-fix-cells`        | a toned change on number and money, entity image size, two-line sub and a tag, units in the cell, compact money, select labels and width, the day column floor, readout length, phone-card cuts and icons |
| `reach-fix-controls`     | widget fields past two in a toolbar, reset on widget handles, the stray override cue, the stepper on the app clock, a head popover of controls, tile counts and the header filters, the tab hit area      |
| `reach-fix-frames`       | strip truncation and a strip chart slot, a pane readout, one empty rule for every frame, error copy that names the card, a figure beside its chart, StatCard value size and legend                        |
| `reach-fix-chart-axes`   | measured gutters, x format typing, refLine label placement, right-axis pin and decimals, ticks at 390, stems no prop asked for, focus chips over ticks, dashed legend glyphs                              |
| `reach-fix-frame-checks` | the frames' own type scale, nested radius and accent against detect and the rubric (after frames and cells)                                                                                               |
| `reach-fix-guidance`     | shot states with object data, columns that follow a control, a lint false positive, what the fact count counts, a route that throws at load, the matrix's lowered color-mix (after controls and axes)     |

## Placement

The ten pages are kit pages under `routes/kit/reach/`, linked from the landing's "Rebuilt references" section. The
nav stays at its 40-entry cap, and none replaces a tour or kit page: `/kit/prospects` still proves the date stepper,
counted tabs and a declared control kind that `/kit/reach/prospects` does not use, and no tour stop is the same kind as
a reference (the Dashboard stop is the linked-hover showcase, the Ledger the table's every mode).

## Checks

`basalt-ui lint` 0 findings on 271 files; `tsc` on the app and its tests; the quality matrix, sampled, on the ten
routes plus `/`, `/table` and `/kit/prospects`: 102 pass, 0 fail; `make check-fast` before the push; shots of all ten at
1800 and 390 in both schemes in the pull request.
