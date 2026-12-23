/**
 * Area: table — the `./table` subpath's size (docs/v3/concepts/data-table.md, quality-contract
 * section 6), G1 freeze (table v0). Two rows: the engine fixture (the 10 registered features over
 * `createTableHook`) and our own code on top of it. Seed: first complete build plus 5 percent, rounded
 * up to 0.5 KB, ratcheted down only. Both gzip B minus `base0`, peers bundled.
 */
import { join } from 'node:path'

import type { RowDef } from '../lib'
import { PKG_ROOT } from '../lib'
import { BASE0, bundleApp, gzipBytes } from '../provider-v3'
import { measureSource, reExportNamed } from '../ui-bundle'

const ENGINE_FIXTURE = join(PKG_ROOT, 'scripts/fixtures/table-engine.tsx')

async function engineBytes(): Promise<number> {
  const [engine, base0] = [await bundleApp(ENGINE_FIXTURE), await bundleApp(BASE0)]
  return gzipBytes(engine) - gzipBytes(base0)
}

const DATA_TABLE = [
  reExportNamed('table/parts/data-table', ['DataTable']),
  reExportNamed('table/use-data-table', ['useDataTable']),
  reExportNamed('table/core/kinds', ['col']),
].join('\n')

export const rows: readonly RowDef[] = [
  {
    id: 'table-engine',
    unit: 'bytes',
    order: 430,
    label: 'table engine fixture, 10 features (gzip B minus base0, peers bundled)',
    // 23206 B measured (table-core 9.3.1 + React adapter, 2026-11-20); the pre-freeze guard in
    // src/table/core/features.bytes.test.ts reads 24500.
    ceiling: 24500,
    measure: engineBytes,
  },
  {
    id: 'table-own',
    unit: 'bytes',
    order: 431,
    label: 'table own code: DataTable + useDataTable + col, minus the engine fixture (gzip B)',
    // 105583 B measured (128760 for the three symbols, minus the 23177 engine). Seeded as it stands;
    // retiring the 2.x table internals the closure still reaches is what ratchets it down.
    // 111000 -> 123000 (Issue 1146): 121455 B measured, +15.9 KB gz for the default detail sheet. A row tap
    // with no `detail` host opens a Base UI Drawer (`ui/sheet`), so the drawer and its swipe code join
    // the table's closure; the auto sheet, the Details door and the view-store hook are the rest.
    // 123000 -> 123100 (Issue 1543): +~40 B gz for `detailById`, the detail door of a record the table has not loaded.
    // 123100 -> 123500 (Issue 1541): the open-row mark (`aria-current`, the selected row state) for a `detail`
    // table and for a page-owned `activeRowId`, ~90 B gz.
    // 123500 -> 123900 (Issue 1554): +~330 B gz for the `focus` bridge (row-focus.tsx) that maps a row
    // to a chart's focus item by id and clears it on pointer leave and blur.
    // 123900 -> 124200 (Issue 1631): +~250 B gz for `filters` (page fields with a row predicate, read by
    // `useDataTable`) and `labels` on `c.text`; 124144 B measured.
    // 124200 -> 124600 (Issue 1627): +~400 B gz for the money `delta` (`currency`), the `card: 'hidden'` marker and
    // the skeleton rows of a paged table, the kit fixes of expression cycle 4.
    // 124600 -> 124800 (Issue 1872): 124705 B measured, +110 B gz over master (124595) for the error row that names
    // its panel or table, the kit fixes of expression cycle 7.
    // 124800 -> 125000 (Issue 1873): 124816 B measured, +111 B gz over master (124705) for `focusSeries` (a row
    // that stands for a chart series) and the mono entity name, the contract fields of expression cycle 7.
    // 125000 -> 125800 (Issue 2039): 125524 B measured, +524 B gz over master (125000) for the phone card's labels,
    // the 'n of m shown' cue and the full-width root, the kit fixes of expression cycle 9.
    // 125800 -> 126000 (Issue 2038): 125780 B measured, +256 B gz over master (125524) for `focusItems` (a
    // row that holds chart items of another grain) and `bodyRows` (a first load's skeleton rows), the
    // contract fields of expression cycle 9.
    // 126000 -> 155000 (Issue 2282): 154504 B measured, +28.5 KB gz over master (126000 ceiling) for the header's
    // filter door and its editors (owner review 1): the column menu opens a popover with the kind's editor, so
    // Base UI Popover, Slider, NumberField and the toggle group (Segmented), the checklist and the category
    // order list join DataTable's closure. Not lazy-loaded: this row sums every emitted chunk, so a split
    // would move the bytes, not drop them, and the first open would wait on a fetch.
    // 155000 -> 156500 (Issue 2314): 155942 B measured for nested rows (owner review 1): `nested.parentOf`,
    // the tree item model, the indent and chevron lead, the treegrid row attributes and Right/Left keys.
    // 156500 -> 157200 (Issue 2409): 157138 B measured, +~640 B gz for the 720 px card step, the trailing
    // filler column, the framed table's head in empty and error and the one-line meter, the kit fixes of
    // expression cycle 11.
    // 157200 -> 158500 (Issue 2418): 158030 B measured, +~890 B gz over master (157138) for the header at rest
    // (owner review 2): the filter button and the menu shown at rest, `headerIcon` and the cells' `icon`, search
    // over every column's shown text, and the toolbar's current view with Save beside it.
    // 158500 -> 160500 (Issue 2439): 160334 B measured, +~2300 B gz over master (158030) for the grid look
    // (owner review 2): `look: 'grid'` with its cell keyboard, movable columns (the Display list's drag and
    // keys, the menu's Move left and Move right) and a reader's pins, all in the display state and saved views.
    // 160500 -> 163500 (Issue 2428): 163022 B measured, +~2.7 KB gz over master (160334) from the ui parts the header's filter editors
    // share (owner review 2 forms): Combobox's create row, Select options with an icon and a description,
    // Input's start and end, the Button spinner, the read-only looks.
    // 163500 -> 163800 (Issue 2500): 163623 B measured, +~120 B gz for `phone: 'columns'`, the plan's kept
    // columns and the details door for the columns a phone row leaves (expression cycle 14 contract).
    // 163800 -> 164100 (Issue 2785): 163919 B measured, +~120 B gz from `Meter`, which `c.meter` cells draw:
    // its `caption`, `ticks` and `cause` (expression cycle 18 contract).
    // 164100 -> 167600 (Issue 2854): 167517 B measured after review fixes (167192 at first landing), +~3.3 KB gz over master (163919) for the view lane
    // (bench-table-view): the header's resize separator, a reader's group-by and footer summaries (the column
    // menu's labelled summary group, the footer's stepping cells), the body row height, row numbers and the
    // pinned edge, all in the display state and saved views. A submenu with radio items cost 1.85 KB more and went.
    // 167600 -> 168000 (Issue 2853): +~250 B gz: the table's Button, Input, Select and
    // Combobox read the control group scope (`core/control-scope`), so a group sets their size.
    // 168000 -> 171300 (Issue 2969): +~3.3 KB gz for the record kinds (bench-table-kinds): `person` and `people`
    // (the Avatar and AvatarStack cells), `tags` (the measured fold to +N), `countdown` (day maths, three
    // messages), `link` (the safe-URL rule), an entity's image and ref, the typed title and a quiet text, plus
    // any-of over a list cell and the open option list.
    // 171300 -> 179500 (Issue 2939): 179238 B measured; under a shell a row opens its record in a non-modal `Peek` (side panel,
    // window or page, previous and next through the rows) instead of the modal sheet, so the Peek, its window and
    // the panel anatomy join the table's closure.
    // 179500 -> 180000 (Issue 2996): 179831 B measured, +~330 B gz: the table's select cell draws `Checkbox`, whose module now also holds the card variant.
    // 180000 -> 182000 (Issue 3017): +~1.1 KB gz for the table at rest (bench-table-rest): sixteen kind icons
    // drawn as inline SVG, the one header menu with its sort radio group and moves to either end, and the
    // inline select's F2 and Enter doors.
    // 182000 -> 186500 (Issue 3061): 186199 B measured over the saved views, +~3.2 KB gz for the reading look of a monitoring row
    // (bench-table-reading): the stacked meter, the meter and number fractions, the duration writer, the trend
    // arrow and its words, the age slot, the lamp, the spark total, the header help mark (InfoHint) and a folded
    // grouping.

    // 186500 -> 207000 (Issue 3065): 206177 B measured over the reading look, +~20 KB gz for the view layouts (bench-view-layouts):
    // the board (`Board`, `KanbanCard` and its menu, the drop with rollback) and the gallery (`CardGrid` of card
    // faces) are lazy chunks of `DataTable`, fetched only when a view draws them; this row sums every chunk,
    // so they count here while a table-only page loads none of them. The list is CSS on the table markup.

    // 207000 -> 208500 (Issue 3088): 207019 B measured, +~1.5 KB gz for the board and gallery frames (`LayoutPhase`: skeleton
    // lanes and cards, the arm's message with no table head above it), eager so a first load is never blank.
    // 208500 -> 212700 (Issue 3106): 212200 B measured; the table reads the page barrel's parts, which gained the favorite star.
    // 212700 -> 222400 (Issue 3102): 221902 B measured; the table's selects draw the shared list engine.
    // 222400 -> 222600 (Issue 3141, bench-inbox-mail): 222412 B measured; `BulkBar` gains its list form (a count and typed actions, no table).
    // 222600 -> 226200 (Issue 3206): 225987 B measured; the detail Sheet carries Base UI's VirtualKeyboardProvider, a grabber and snap points.
    // 226200 -> 226500 (Issue 3211): +286 B gz for the phone list row: the plan's answering column and the two meta places the stylesheet reads.
    // 226500 -> 233000 (Issue 3207): 232644 B measured; the table closure carries Select and Menu, which present as a sheet on a phone.
    // 233000 -> 234400 (Issue 3262): 233991 B measured; layout specs an app adds (resolved beside the built-ins, drawn inside the table's frame), the progress kind and a searchable custom column.
    // 234400 -> 236400 (Issue 3295): 236107 B measured; a right click, a long press and Shift+F10 on a row open its "..." actions (ui/context-menu and the shared trigger).
    // 236400 -> 237700 (Issue 3297): 237368 B measured; the detail host opens a record drawer (a modeless snapped sheet, or Peek's drawer) and the sheet's fit before paint.
    // 237700 -> 239900 (Issue 3484): 239742 B measured; the corner panel and the unsaved-edits guard (its confirm, the row switch) in the detail host, and the live record body, a PageAside host included.
    // 239900 -> 242000 (Issue 3491): 241782 B measured; row actions register for the palette and their chords (`core/live-actions`), and the row menus print the chord per platform (`ChordKeys`).
    // 242000 -> 242800 (Issue 3613): 242708 B measured; `c.cell`, the own-cell seam with its sort, filter, reduce, group and export text, and the CellStack and CellMeta parts.
    // 242800 -> 244000 (Issue 3632): 243926 B measured, +~1.2 KB over master (242708); the table's link to a chart's focus registers each row with
    // the focus store (`core/focus-store`), which paints it, and one `focus` prop takes `id`, `holds` and `series`.
    // 244000 -> 245500 (Issue 3712): 245369 B measured, +~1.4 KB over master (243926); `c.run` and its group row, two-line and toned headers, the current column, cell tint, row state and the bulk bar in the toolbar's row with its selection total.
    // 245500 -> 253000 (Issue 3614): 252869 B measured, +~7.4 KB gz: c.spark draws its data itself, so the Sparkline and MiniBars parts join the table's closure, with the cell's walked reading and the meter's target, segments and parts.
    // 253000 -> 256500 (Issue 3649): 256336 B measured; rows, gallery and board cards, header cells and view tabs open a menu with the standard items.
    // 256500 -> 256700 (Issue 3754): 256501 B measured; the detail sheet's SheetContent draws typed header actions with Button.
    // 256700 -> 257300 (Issue 3745): 257214 B measured; the pager draws numbered pages, a page window and its `pageSizes`, and the detail sheet owns its leave guard.
    // 257300 -> 257500 (Issue 3760): 257339 B measured; text sorts compare in the provider's locale.
    // 257500 -> 257600 (Issue 3904): 257556 B measured; `Segmented` draws its track around a scroll box that is as
    // tall as the options' coarse hit target.
    // 257600 -> 257700 (Issue 3950): 257614 B measured; the tag overflow chip prints its count through useFormat.
    // 257700 -> 258400 (Issue 3978): 258339 B measured; a column's lazy header, info and boolean labels are read at the provider's locale (`specAt`).
    // 258400 -> 258600 (Issue 3946): 258457 B measured; the format door's `digits`, `signed` and `list` (Issue 3946).
    // 258600 -> 259900 (Issue 4029): 259765 B measured; cells take a toned delta, a compact figure, a unit in the cell, entity tags and two lines, select labels and own words for a countdown.
    // 260900 -> 261000 (Issue 4062): 260935 B measured; a walked spark's step is its own element, so a phone card floats it.
    // 261400 with the final review's fixes (261349 measured, Issue 4250).
    // 261400 -> 261500 (Issue 4307): 261424 B measured; a lazy header, info, sub line or boolean word is not read while a column is defined.
    // 261500 -> 262000 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
    // 262000 -> 262200 (Issue 4313): +~120 B gz for a row's spark that reads a held run (`useMarkSpan`).
    ceiling: 262200,
    measure: async () => (await measureSource(DATA_TABLE)) - (await engineBytes()),
  },
]
