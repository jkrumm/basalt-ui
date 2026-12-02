/**
 * Area: table — the `./table` subpath's size (docs/v3/concepts/data-table.md, quality-contract
 * section 6), G1 freeze (table v0). Two rows: the engine fixture (the 10 registered features over
 * `createTableHook`) and our own code on top of it. Seed: first complete build plus 5 percent, rounded
 * up to 0.5 KB, ratcheted down only. Both gzip B minus `base0`, peers bundled.
 */
import { join } from 'node:path'

import type { Raises, RowDef } from '../lib'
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
    order: 430,
    label: 'table engine fixture, 10 features (gzip B minus base0, peers bundled)',
    // 23206 B measured (table-core 9.3.1 + React adapter, 2026-11-20); the pre-freeze guard in
    // src/table/core/features.bytes.test.ts reads 24500.
    ceiling: 24500,
    measure: engineBytes,
  },
  {
    id: 'table-own',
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

export const raises: Raises = {
  'table-own': [
    {
      from: 261500,
      to: 262000,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 261400,
      to: 261500,
      consumer:
        'a lazy header, info, sub line or boolean word is not read while a column is defined, so a table module imports before any catalogue is active (Issue 4307)',
      repo: 'basalt-ui',
    },
    {
      from: 262000,
      to: 262200,
      consumer:
        "trial 3's chart defaults (Issue 4313): a table row's sparkline reads a held run, which the page's focus draws as a band",
      repo: 'basalt-ui',
    },
    {
      from: 261000,
      to: 261400,
      consumer:
        'the table root marks its phase only when the page passed one, and the table error arm draws its dot (Issue 4250)',
      repo: 'basalt-ui',
    },
    {
      from: 260900,
      to: 261000,
      consumer:
        'Issue 4062: a walked spark on a phone card shrank its mark under the pointer (apps/playground /kit/reach/job-tiles at 390); the step is now its own element the card floats over the mark',
      repo: 'basalt-ui',
    },
    {
      from: 259900,
      to: 260900,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 260846 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 258600,
      to: 259900,
      consumer:
        'plan row reach-fix-cells (Issue 4029): the ten ReUI references drew these cells by hand or cut them, so the kinds take a toned change, a unit in the cell, a richer entity, select labels and a phone card that fits',
      repo: 'basalt-ui',
    },
    {
      from: 258400,
      to: 258600,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 257700,
      to: 258400,
      consumer:
        "plan row reach-i18n-labels (Issue 3978, the owner's note of 2026-11-30 that his apps run in English, German, Spanish and Chinese): a label an app writes may be a function of the locale, read with the provider's",
      repo: 'basalt-ui',
    },
    {
      from: 257600,
      to: 257700,
      consumer:
        "Issue 3950: the tag overflow chip prints its +N in the provider's locale, so a table under de reads 1.200",
      repo: 'basalt-ui',
    },
    {
      from: 257500,
      to: 257600,
      consumer:
        'Issue 3904: on a coarse pointer the segmented controls of the table toolbar and the board scrolled vertically and clipped their 44 px tap targets',
      repo: 'basalt-ui',
    },
    {
      from: 257300,
      to: 257500,
      consumer:
        "plan row rc-locale (Issue 3760, the owner's note of 2026-11-30 that many apps need German, Spanish and Chinese): every figure, parser and sort follows the provider's locale",
      repo: 'basalt-ui',
    },
    {
      from: 256700,
      to: 257300,
      consumer:
        'Issue 3745 (reach-controls): the pager draws numbered pages, a page window and its `pageSizes`, and the detail sheet owns its leave guard',
      repo: 'basalt-ui',
    },
    {
      from: 256500,
      to: 256700,
      consumer:
        "plan row rc-panels (Issue 3754): SheetContent takes typed DialogAction[] and draws them with Button, as DialogContent does, so the sheet and every part that loads it carry Button; apps/playground's overlay and record pages draw the header actions",
      repo: 'basalt-ui',
    },
    {
      from: 253000,
      to: 256500,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
    {
      from: 245500,
      to: 253000,
      consumer:
        'the small marks take data (plan row reach-marks, Issue 3614): the playground drew each small mark in a table cell (now /kit/projects), which c.spark and c.meter draw from data',
      repo: 'basalt-ui',
    },
    {
      from: 244000,
      to: 245500,
      consumer:
        'the day matrix page (now /kit/reach/service-visits): 21 generated day columns under their month, today marked, tinted visits, muted rows, a "No sales" row and the bulk bar with its total (Issue 3712)',
      repo: 'basalt-ui',
    },
    {
      from: 242800,
      to: 244000,
      consumer:
        "plan row reach-focus (Issue 3632): benchmark finding 6 of 2026-11-29, a hover on a chart linked to a 600-row table rendered every row (1,533 ms a step); a host and a table subscribe to the page's focus scope themselves, so a hover renders neither the page nor the table (src/charts/focus-bench.test.tsx)",
      repo: 'basalt-ui',
    },
    {
      from: 242000,
      to: 242800,
      consumer:
        'the own-cells page (apps/playground/src/routes/kit/cells.tsx): three cells no kind draws sort, filter by range and by multi, group with a reduce, print a footer and export (Issue 3613)',
      repo: 'basalt-ui',
    },
    {
      from: 239900,
      to: 242000,
      consumer:
        'plan row rc-actions (Issue 3491, Spec artifact_01a2275f): one Action shape for the row menu, the card menu, the bulk bar, the palette and the chord; a table row action shows in its "..." and right-click menus with its chord and runs from the palette and the chord on the row the reader is on',
      repo: 'basalt-ui',
    },
    {
      from: 237700,
      to: 239900,
      consumer:
        'The list-page block (blocks/list-page): its part record opens as a corner panel and edits in place, with the unsaved-edits guard',
      repo: 'basalt-ui',
    },
    {
      from: 236400,
      to: 237700,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 234400,
      to: 236400,
      consumer:
        'the owner review of 2026-11-25 (Issue 3295): a right click, a long press and Shift+F10 on a DataTable row open the row actions its "..." button lists, through the new ui/context-menu primitive and the trigger logic it shares with the cards',
      repo: 'basalt-ui',
    },
    {
      from: 233000,
      to: 234400,
      consumer:
        'the typed seams before the 3.0 freeze (plan row ga-seams, Issue 3262): Accordee-grade record search in the palette (PaletteSource rows, recents, actions), a routed record page that steps its list with k and j, and table layouts an app adds as specs',
      repo: 'basalt-ui',
    },
    {
      from: 226500,
      to: 233000,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover, DatePicker, the palette and the Dock present as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
    {
      from: 222600,
      to: 226200,
      consumer:
        'the mobile foundation (owner direction 2026-11-24, Issue 3206): a bottom Sheet with a grabber, snap points and the Base UI VirtualKeyboardProvider that lifts a form above the software keyboard, a shell keyboard inset and pressed styles on touch',
      repo: 'basalt-ui',
    },
    {
      from: 226200,
      to: 226500,
      consumer:
        "the owner's phone review of 2026-11-24 (Issue 3211): a table's phone projection read as a grid of label and value lines with no hierarchy; the default is a list row (title, two muted values, the answering value at the right edge), so the plan names the answering column and the two values",
      repo: 'basalt-ui',
    },
    {
      from: 222400,
      to: 222600,
      consumer:
        "a bulk bar over a list that is not a table (plan row bench-inbox-mail, Issue 3141): the mailbox block's selection floats a list-form `BulkBar` (a count and typed actions) at the list's foot",
      repo: 'basalt-ui',
    },
    {
      from: 212700,
      to: 222400,
      consumer:
        'one list engine behind Select, Combobox and the command palette (plan row bench-list-engine, Issue 3102): groups as data, the rich option row with an avatar, a loader with loading, empty and error rows, a create row, and a searchable Select on Base UI Combobox; the mention list and the model picker of bench-chat-parts draw it',
      repo: 'basalt-ui',
    },
    {
      from: 208500,
      to: 212700,
      consumer:
        "the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md, plan row bench-shell-nav, Issue 3106): a workspace switcher in the brand zone, a Favorites rail section the reader fills from a record's star and reorders (SortableList), and a rail the reader resizes",
      repo: 'basalt-ui',
    },
    {
      from: 207000,
      to: 208500,
      consumer:
        'the shipped parts raising design-check P1s on every page that uses them (Issue 3088): a board and a gallery draw their own loading, empty and error frames instead of the table head over skeleton rows',
      repo: 'basalt-ui',
    },
    {
      from: 186500,
      to: 207000,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md): one record set as a table, list, board or gallery chosen per view, the board and gallery loaded only when a view draws them (Issue 3065)',
      repo: 'basalt-ui',
    },
    {
      from: 182000,
      to: 186500,
      consumer:
        "the factory console's Projects table (plan row bench-table-reading, Issue 3061): a monitoring table in the reading look needs a stacked meter, fractions, a duration with a trend, a lamp, an age and header help, each a counted custom column until now",
      repo: 'basalt-ui',
    },
    {
      from: 180000,
      to: 182000,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md): a header at rest is an icon and a label with one menu, so every kind draws a header icon and the menu carries the sort and the moves the standing controls did (Issue 3017)',
      repo: 'basalt-ui',
    },
    {
      from: 179500,
      to: 180000,
      consumer:
        "choice cards (plan row bench-form-parts, Issue 2996): `Checkbox` and `RadioGroup` gain the card variant, and the table's select cell bundles the Checkbox module",
      repo: 'basalt-ui',
    },
    {
      from: 171300,
      to: 179500,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md decision 6): one panel anatomy for Peek, Dock, PageAside and a right Sheet, each resizable with the width remembered, and a record that opens as a side panel, a window or the page, with previous and next (Issue 2939)',
      repo: 'basalt-ui',
    },
    {
      from: 167600,
      to: 168000,
      consumer:
        "one control vocabulary (plan row bench-control-groups, Issue 2853): every control resolves its size and variant through the group scope, so the table's header editors and toolbar take a ControlGroup's size like any other control",
      repo: 'basalt-ui',
    },
    {
      from: 168000,
      to: 171300,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md): a Notes table needs person, tags, a due date as a distance, a link and an entity with a logo, each a counted custom column until now (Issue 2969)',
      repo: 'basalt-ui',
    },
    {
      from: 164100,
      to: 167600,
      consumer:
        "the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md decision 8): column resize, the row height as a view property and a reader's group-by and footer summaries, reversed from the kill list (Issue 2854)",
      repo: 'basalt-ui',
    },
    {
      from: 163800,
      to: 164100,
      consumer:
        "the expression cycle 18 contract (Issue 2785, Spec artifact_01a1fdd4): n87's and n91's meters printed a bare value and n92 wrote its ranges and causes as sibling text, so a Meter draws a caption, range ticks and a cause line, and the table's c.meter cells import that Meter",
      repo: 'basalt-ui',
    },
    {
      from: 163500,
      to: 163800,
      consumer:
        "the expression cycle 14 contract (Issue 2500, Spec artifact_01a1f6fb): n65's twelve friction reasons scrolled sideways at 390 and their cards ran ~1,500 px, as cycle 13's n62 windows table did, so a phone table keeps its name, answer and count as columns",
      repo: 'basalt-ui',
    },
    {
      from: 160500,
      to: 163500,
      consumer:
        "the owner's second review of the v3 playground (2026-11-19): richer form controls in the Forms gallery (apps/playground/src/routes/kit/forms), whose ui parts the table's filter editors import (Issue 2428)",
      repo: 'basalt-ui',
    },
    {
      from: 158500,
      to: 160500,
      consumer:
        "the owner's second review of the v3 playground /table (2026-11-19): a bordered grid look for working data beside the reading look, columns a reader moves and pins, kept in saved views (apps/playground/src/routes/table.tsx; Issue 2439)",
      repo: 'basalt-ui',
    },
    {
      from: 157200,
      to: 158500,
      consumer:
        "the owner's second review of the v3 playground /table (2026-11-19): sort, filter and menu in sight on every header, column icons, search that finds a status, a number or a date, and saved views named in the toolbar (apps/playground/src/routes/table.tsx; Issue 2418)",
      repo: 'basalt-ui',
    },
    {
      from: 156500,
      to: 157200,
      consumer:
        "the kit fixes of expression cycle 11 (Issue 2409): a DataTable in a half-width column (n45, n46, n47, n49, n50) turned into phone cards and a full-width one left a gap before its numbers, a framed table lost its head in empty and error (n33, n47, n48, n49) and a meter's value sat under its bar (n49)",
      repo: 'basalt-ui',
    },
    {
      from: 155000,
      to: 156500,
      consumer:
        "the owner's first review of the v3 playground /scenarios/expr-n32 (2026-11-18): a dependency tree hand-indented in a custom column; nested rows draw it, the playground's /kit/chain over one dataset (Issue 2314)",
      repo: 'basalt-ui',
    },
    {
      from: 126000,
      to: 155000,
      consumer:
        "the owner's first review of the v3 playground /table (2026-11-18): filters from the column header with range, date and enum editors, and a status column's categories the user rearranges (apps/playground/src/routes/table.tsx; Issue 2282)",
      repo: 'basalt-ui',
    },
    {
      from: 125000,
      to: 125800,
      consumer:
        "the table kit fixes of expression cycle 9: n36's phone card printed 'You' and 'Passed' with no label and n33's clipped card list gave no 'n of m shown' cue and its empty table's header row stopped short (apps/playground/src/scenarios/expr/n33, n36; Issue 2039)",
      repo: 'basalt-ui',
    },
    {
      from: 123100,
      to: 123500,
      consumer:
        "the open-row mark of `DataTable`: linewatch's outage table (web/src/components/outage-table.tsx) has a `detail` and no aside host, so the row its sheet shows is now drawn selected with `aria-current` (Issue 1541)",
      repo: 'linewatch',
    },
    {
      from: 111000,
      to: 123000,
      consumer:
        "the default detail sheet of `DataTable`: linewatch's outage table (web/src/components/outage-table.tsx) has a `detail` and no aside host, so a row tap opens the table's own sheet instead of nothing (Issue 1146)",
      repo: 'linewatch',
    },
    {
      from: 123000,
      to: 123100,
      consumer:
        "`detailById`: a table's `detailState` field that names a record the filters exclude opens it instead of clearing, the state cycle 3 orders page took it in the next cycle, and any app whose notification or share link names a record (Issue 1543)",
      repo: 'basalt-ui',
    },
    {
      from: 123500,
      to: 123900,
      consumer:
        "`DataTable focus`: expression cycle 3's n02 (apps/playground/src/scenarios/expr/n02) swapped its table beside the stage chart for a hand-built row list to link the two, losing sort and the phone card (X3 0)",
      repo: 'basalt-ui',
    },
    {
      from: 123900,
      to: 124200,
      consumer:
        "`useDataTable filters`: dogfood cycle 2's flow overview filtered its table by three page fields in 11 lines and wrote Clear filters in 5, the same code as the state cycle 3 orders page (dogfood-2.5)",
      repo: 'basalt-ui',
    },
    {
      from: 124200,
      to: 124600,
      consumer:
        "the table kit fixes of expression cycle 4: n13's recurring-charges table (apps/playground/src/scenarios/expr/n13) hand-formatted its money change, n09's job table printed its group name on every card, and a loading table drew six rows against 18 (Issue 1627)",
      repo: 'basalt-ui',
    },
    {
      from: 124600,
      to: 124800,
      consumer:
        "the table kit fixes of expression cycle 7: n11's and n26's tables in error said 'Could not load this.' where a chart card names its title, so the error row now reads 'Could not load <panel title or table label>.' (Issue 1872)",
      repo: 'basalt-ui',
    },
    {
      from: 124800,
      to: 125000,
      consumer:
        "`DataTable focusSeries` and `c.entity` `mono`: expression cycle 7's n26 (apps/playground/src/scenarios/expr/n26) lists the four hops its chart draws as lines and could not link them (X3 0 in every round), and n24's workflow ids and n23's monitor names had no mono face (Issue 1873)",
      repo: 'basalt-ui',
    },
    {
      from: 125800,
      to: 126000,
      consumer:
        "`DataTable focusItems` and `useDataTable bodyRows`: expression cycle 9's n34 (apps/playground/src/scenarios/expr/n34) lists go windows of its hourly tide chart and could not link them (X3 0), n33 joined findings to probes by a 25-line effect, and n36 drew six loading rows against eighteen (Issue 2038)",
      repo: 'basalt-ui',
    },
  ],
}
