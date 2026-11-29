# Basalt UI v3: ReUI benchmark

Date 2026-11-29, master at `4a2c8c690`. Method in section 8.

**The question.** Can a consumer build cards, tables and charts as rich as ReUI's with v3, while the app stays
guarded and typed?

**Verdict.** Not today. Missing parts are not the main reason.

- **The engines are ahead of ReUI.** URL state, server and cursor modes, virtual rows, saved views, typed kinds,
  focus linking between a chart and a table, 19 lint ids. ReUI's blocks keep no state in the URL or in storage. A
  reload reset filters, tabs, edits and a deleted row in every block where it was tried.
- **The limit is four closed sets without a typed door:** cell kinds, chart series, frame regions and control kinds
  (section 3).
- **The shipped guidance tells an agent to report a missing shape and stop.**
- **ReUI is the opposite trade.** Its blocks are free composition: a `Frame` primitive and a render function per
  cell. That gives the richness in the screenshots and nothing behind it: 45 `as` casts in 34 grid examples, a
  context typed `any`, range pickers that change no figure.

The work is to give each closed set one typed, counted seam, and to put the marks the references repeat behind
those seams. It is not to copy ReUI's freedom. Section 6 proposes ten rows. Four calls are the owner's (section 7).

## 1. What ReUI is

| Fact        | Detail                                                                                                                                                                            |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Shape       | A shadcn registry: 27 own primitives and 1,265 free examples under MIT, 687 paid blocks. Source is copied into the app                                                            |
| Engines     | TanStack Table v9, Virtual and dnd-kit under the grid (about 11,500 lines copied per app); Recharts 3 under charts; React Flow, Tiptap and Excalidraw under the canvases          |
| Block       | A component without props over module constants and a frozen clock. Range, tab and selection are local `useState`                                                                 |
| Frame       | A 180-line primitive in 311 of 533 briefed blocks: a muted tray with a 3 px gutter, panels inside at radius 10, header and footer on the tray                                     |
| Lint        | Five class-hygiene rules from `@shadcn/lint`. No import, primitive or layout rule                                                                                                 |
| Agent layer | A brief per item (best for, when to use, when not to use and what to pick instead, agent notes), a public `.md` twin of every page, `llms.txt`, a hosted MCP server with 19 tools |

**The look, measured.** Page `oklch(0.145)`, card and panel `0.205`, tray and table head `0.269` at half
alpha, borders white at 10%. Frame radius 14, panel 10, controls 32 px (28 in compact blocks), badges 20 px, two-line
rows 51 px, text 14 px. Colour sits only on data and status. basalt has the same two levels (`Card flush` with
`Inset`, radius 14 and 10, a 4 px gutter). What differs is how many regions one frame may hold.

## 2. The ten references against v3

"Ships" names an export. "Blocked" names the rule or the missing seam.

| Reference                              | Ships today                                                                                                                                  | Blocked or missing                                                                                                                                                                               |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SLO table with linked lollipop chart   | Row and mark light each other both ways (`focus`, `focusItems`; playground `kit/interval-track.tsx`); sort, filters, columns menu, URL state | `DataPanel` has no header button, no counted tabs, no footer status line and no chart pane beside the table. A dot series takes no colour per datum, so the lollipop needs one series per status |
| Campaign table with stat strip         | Selection with bulk actions, row menu, `c.spark`, status, pager                                                                              | The strip is its own `Card` and cannot be a region of the table card. No kind for a value with a second line or a bullet bar with a target tick. The pager has no numbered pages                 |
| Service visit day matrix               | Generated columns, row menu, selection                                                                                                       | A header is a string, so no date over weekday. No cell tint. The date stepper lives inside `Schedule` and is not a part                                                                          |
| Product KPI grid                       | Entity cell, `c.meter` segments                                                                                                              | `Sparkline` draws one series. Meter segments take no tone per row. No muted row state                                                                                                            |
| Prospects table                        | Avatar and name, status                                                                                                                      | No gauge cell with a label. Summary tiles have no selected state, so they cannot filter. `MiniBars` is built and tested but not exported. `Lozenge` has no dot                                   |
| Area chart with trend and header tools | Area with fade, comparison rows, markers, zones, reference lines, a second axis                                                              | A card header holds two controls and a menu: no icon buttons, no fullscreen, no multi-check menu. The engine's `regression` is off the import allowlist. A legend entry carries no value         |
| Floor price card                       | Two lines, threshold line, right axis, figure with delta                                                                                     | No band between two series. No badge beside the title, no header button, no stat strip inside the card; the footer is capped at two facts. About 45 lines with `ChartCard`, five things missing  |
| Four stat tiles with mini visuals      | Most of it: `StatCard`, `Sparkline`, `Meter`, `Ring`, labelled thresholds                                                                    | Tick strip toned per item, proportion bar, a legend with counts                                                                                                                                  |
| Run history tracker                    | Nothing as a part                                                                                                                            | Twenty bars per row, height by duration, colour by status. Hand-drawn it hits `html-data-marks` outside a bespoke directory                                                                      |
| Compact annotated cards                | Step curve, labelled zones, reference lines                                                                                                  | No public way to drop axes: the `bare` path is dead code and y ticks are internal. A chart at 28 to 72 px is not reachable                                                                       |

## 3. Root findings

These matter more than any single part.

1. **Four closed sets, each with a thin escape.**
   - Cells: `KindName` is a union of 19 (`table/core/kinds-spec.ts:20`). `c.custom` keeps a text filter and a
     basic sort and loses range and multi filters, footer, aggregate, grouping and tone.
   - Series: line, bar and dot (`charts/contract.ts`). A band, a stem or a forecast segment needs a fake series plus
     custom marks, and loses legend, toggle and tooltip row.
   - Frames: a title string, at most two controls, a menu, two footer facts, one inset. The header is copied four
     times (`ui/card.tsx`, `chart-card-frame.tsx`, `data-panel.tsx`, `stat-card-parts.tsx`) with two title styles.
   - Controls: six handle kinds. `spec`'s `as` is typed `string` while the skill calls it closed. The door is
     `filterSlot.custom`, counted per use against a budget of three.
2. **The lint refuses what the escape draws.** A cell that sizes a bar, a ring or a tick from its datum is
   `html-data-marks` or `svg-data-marks`. Only a bespoke directory turns them off, which is right for a seating
   plan and too coarse for one cell.
3. **The guidance ends in a report.** "A gap in the kinds is reported, not rebuilt"
   (`basalt-design/references/table.md:129`). "A tile with a hand-rolled box is a gap to report"
   (`references/cards.md:66`). Nothing says what to do after the report. The seam recipes sit in the charts skill and the cards reference does not
   link them.
4. **Built and unreachable.** `MiniBars` is not exported. The chart adapter narrows fields the engine has: marker
   radius and ring, zone legend, reference label position, axis ticks. `regression`, `polar` and `sankey` are
   installed and off the allowlist. `BandStrip` and `Heatmap` still speak the older prop vocabulary.
5. **Type holes on public seams.** Column ids in `group.by`, `sort`, the filter model and `c.codec` are plain
   strings, checked by a dev throw. A link prop is `string | NavTarget` while the rule says a bare path does not
   compile. `FormField` binds its control through `cloneElement` and `useFieldContext<unknown>`, so a control's
   value type is never checked against its field. Three public `any`: `useDataTable`'s default, `FilterSpec<any>`
   in `filterSlot`, `control-view.tsx:26`.
6. **Focus is owner state handed down by props.** `focusItems` tests every row against every item
   (`core/list-link.ts:29`), the table rebuilds an id map per render, and `BarList` and `RowList` map by position
   where the table maps by id. The cost on a large table is not measured.
7. **Two shell structures are missing.** A second nav column that changes with the rail section, and a layout with
   the nav on top. `InnerNav` is a search-param field, not routes.
8. **Card-local URL state is capped at two scalars.** A card's own date range or multi-select cannot live in the URL.
9. **The agent layer has the briefs and no lookup.** 238 of 247 part docs carry "use when" and "never when" with the
   part to take instead. There is no command that returns one part's brief by name, and the checked-out `llms.txt`
   says 2.29.0.

The price of the guard: building the first reference takes about 45 named symbols in 14 groups. The wiring report
lists six merges.

## 4. What ReUI does better

Patterns, each seen in a live block. None needs ReUI's architecture.

| Pattern                                                                                                      | Seen in                                  |
| ------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| One frame holds header, tabs, stat strip, toolbar, table and footer line as one object                       | every data grid block                    |
| The stat strip recomputes from the filtered rows, and its tiles filter                                       | data-grid-advanced-1, -23                |
| The bulk bar takes the toolbar's slot at the same height and shows an aggregate of the selection             | data-grid-advanced-1, solution-dev-ops-5 |
| The hover reading lands in a fixed line or strip, not a floating box over the marks                          | chart-16, -33, -35, -40                  |
| Drag across a chart to select a range; the strip under it recomputes; a chip clears it                       | chart-35, sheet-20, data-grid-base-9     |
| An in-cell mark carries one sentence as its accessible name ("ROAS 4.3x against a 2.5x target")              | data-grid-advanced-1, -9, -23            |
| Quiet success and loud failure: the common state at low alpha, the exception at full                         | chart-34                                 |
| Record sheet: id with copy, "n of N" stepper, counted tabs, an alert first, a sticky footer, J and K to step | sheet-12, -14, -20                       |
| A refused drop names its rule ("Past the run cutoff"); an accepted one offers Undo in the toast              | gantt-3, gantt-1                         |
| A chart band that shares the table's column grid                                                             | data-grid-advanced-15                    |
| Hatched fills separate series so colour stays free for status                                                | dashboard-5 to -8                        |
| Phone layouts that change form: a table becomes cards with five weeks                                        | chart-55, chart-34                       |
| "When not to use, pick this instead" on every item, all 1,124 pointers resolving                             | the registry                             |

## 5. Where ReUI is weaker

Do not copy these.

- **No state survived a reload** in any block tested, and no URL changed. The one server-mode example is a
  `useEffect` without abort.
- **Dead controls.** Range selects that change a label and no figure, row clicks without effect, a refresh that
  replays an animation.
- **Typing.** No column helper in any example, `getValue() as string` 45 times, meta and context typed `any`.
- **Tables on a phone.** A 1,090 px table inside 390 px in the three most-shown grids; no list form.
- **Contrast and consistency.** Black axis labels on a near-black panel in the Floor Price block, amber text at
  about 1.9:1 in light mode, 28 and 32 px buttons and four KPI sizes across sibling blocks.
- **Accessibility of charts.** Plots have no role or label; only the in-cell marks do.
- **Cost of the model.** A Base UI and a Radix twin that differ by 4,391 lines in primitives; the tooltip row
  re-implemented in 23 of 25 chart examples.

## 6. Proposed changes

One general seam per closed set, then the marks the references repeat, then proof. Row keys are working names.

### `reach-cell-seam`

- `c.cell<V>` with typed `value`, `text`, `sort`, `filter`, `aggregate` and `render`: an own cell joins filter,
  footer, grouping, export and the phone card like a shipped kind. Replaces `c.custom`.
- Cell parts `CellStack` and `CellMeta`; `sub` on number and money.
- The escape count reads every `col<T>()` binding.
- Closes: two-line cells, a value with a second line, every cell no kind fits.

### `reach-marks`

- The small marks take data, so no cell draws by hand.
- `MiniBars` exported, toned per point, with a tick form.
- `Meter` with a target and a tone per segment and row.
- `Sparkline` with a comparison series; `Ring` with a label.
- Each mark takes one sentence as its accessible name.
- Closes: tracker, bullet bar, tick strip, segmented status, mini bars.

### `reach-series`

- A native band series.
- One typed custom series that keeps legend, toggle and tooltip.
- `paint` per datum on dot and bar, closed to tones.
- A public `axes` switch with y ticks and side.
- The adapter stops narrowing engine fields; `regression` joins the allowlist.
- Recipes for lollipop, trend line and threshold recolour.
- Closes: band, lollipop, trend, tile and cell charts.

### `reach-frame`

- One head under all four frames: a badge, a fact-list subtitle, up to three actions of the one action shape.
- Typed regions: counted tabs, a stat strip inside the inset, a footer status line or legend, a split body with a
  chart pane.
- `LegendEntry.value`; `Lozenge` with dot and icon.
- Closes: every header and region gap in section 2. Runs after the action shape in flight (`rc-actions`).

### `reach-controls`

- A typed binding that every control home publishes, replacing `cloneElement`.
- `defineControlKind`, declared once per app.
- `as` as a closed union, with `tabs` and `tiles` drawn from the facet counts.
- `DateStepper` extracted from `Schedule`.
- A card field may be a range.
- Numbered pages and `pageSizes` on the pager.
- A close guard for a dirty form in a panel.
- Closes: tiles as filters, counted tabs, the date stepper, composite controls in a form.

### `reach-table-types`

- The column id carried in the type, so `group.by`, `sort`, the filter model and the codec fail at compile time.
- A header as `{ label, sub, tone }`, a cell tone and a row state.
- Closes: the day matrix header, tinted cells, muted rows, the string ids.

### `reach-focus`

- A focus scope on an external store, so a row subscribes to its own item.
- Lists map by id. A benchmark at 2,000 rows.
- Closes: finding 6.

### `reach-shell`

- A section nav column and a top layout from the same `defineNav`.
- Route-backed `InnerNav`.
- A link prop that refuses a bare internal path.
- Closes: finding 7 and the link hole.

### `reach-guidance`

- The ladder in rules and skills: shipped part, then seam, then a frame built from `Card`, `CardBand` and
  `Inset`, then report.
- `basalt-ui docs <name>` and `parts --json` from the shipped docs.
- `llms.txt` checked against the version.
- Closes: findings 3 and 9.

### `reach-reference-pages`

- The ten references rebuilt in the playground from the public exports: lint clean, with URL state and a phone
  layout.
- Every workaround is a finding.

**Not adding**, with the reason:

- Pie, donut, sankey and ridgeline kinds: no repeated demand in the consumer census; a one-off is a bespoke directory.
- Node slots, `className` or free colour on frames, series or cells: typed data is what lets the lint and the
  loading phases hold.
- A block library, a Radix twin, eight styles, an MCP server. A CLI over the shipped docs does the lookup.
- Gantt, spreadsheet cell editing with a fill handle, a boolean filter tree, colour and emoji pickers, phone input:
  no named consumer. Sixteen of ReUI's 87 component categories have no basalt part; these stay out until an app
  names one.

## 7. Owner calls

1. **Timing.** Before 3.0.0, or as 3.x minors after it. A breaking change ships as a `feat` in 3.x either way. My
   tendency: the first six rows, the guidance row and the reference pages run before trial 3 (the dashboard built
   from the packed package, plan rows `rc-trial-*`), so the trial tests the surface that ships. Focus and shell
   follow after the release.
2. **Status colour in cells and rows.** A cell tint and a muted row reverse "never in a row tint"
   (`references/table.md:53`). A tone per bar reverses "dim ink, one lit" on `MiniBars`. My tendency: allow both,
   closed to the tone set, with the quiet-success rule from section 4.
3. **The card caps.** My tendency: the header keeps two controls and gains up to three action buttons; a toolbar
   region is uncapped; the footer keeps two facts and may also carry the legend.
4. **The doctrine.** "A gap is reported, not rebuilt" becomes the ladder of `reach-guidance`. This is the largest
   reversal. The reference pages row shows whether an agent handles the freedom without slop.

## 8. Method

| Study                                                        | Scope                                                                                           |
| ------------------------------------------------------------ | ----------------------------------------------------------------------------------------------- |
| `grid-advanced`                                              | 30 data grid blocks, 12 opened                                                                  |
| `grid-features`                                              | 40 data grid blocks, 25 opened                                                                  |
| `charts`                                                     | 54 chart blocks, 27 opened                                                                      |
| `cards-stats`                                                | 112 card, stats, dashboard, list, timeline, empty-state and profile blocks, 24 opened           |
| `shell-forms`                                                | 152 shell, navbar, sheet, dialog, settings, form, wizard, onboarding and auth blocks, 17 opened |
| `planning`                                                   | 41 schedule, calendar, gantt, kanban, flow, whiteboard and editor blocks, 15 opened             |
| `solutions`                                                  | 104 whole-screen and AI blocks, 15 opened                                                       |
| `reui-source-grid`, `reui-source-system`                     | the MIT repo: data grid, filters, primitives, styles, lint, agent layer                         |
| `basalt-tables`, `-charts`, `-cards`, `-controls`, `-wiring` | this tree against the ten references                                                            |

Fourteen read-only studies: seven browser teardowns of the public block previews (533 blocks: 135 opened, the rest
read from their public briefs; 421 screenshots), two reads of the MIT source, five reads of this tree against ten
reference screenshots the owner picked. Each teardown ran at 1600x1000 in dark, with three blocks per cluster at
390x844 and in light. The reports and screenshots stay outside git in `~/.local/state/basalt-reui`.

## 9. Not checked

- ReUI's paid block source. Everything about the blocks comes from the live previews and the public briefs.
- Nothing in this tree was built, rendered or linted for the study. Every "ships" and "blocked" comes from reading
  types, lint rules and playground pages.
- Speed: no trace or Lighthouse run on either side; the machine was loaded.
- Keyboard drag, undo and fill in ReUI's spreadsheet blocks; loading, empty and error states of most blocks.
- `queryClient.query()` against the installed Query, and `createSyncedState` internals, which the state review in
  flight covers.
