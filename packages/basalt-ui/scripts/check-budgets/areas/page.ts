/**
 * Area: page — the `./page` subpath, G2 freeze (docs/v3/ARCHITECTURE.md section 3). Value symbols are
 * exact (a new one is a row here and a named consumer); the byte row is the first complete build plus
 * 5 percent, rounded up to 0.5 KB (quality-contract section 6), ratcheted down only. `../ui-bundle`
 * measures it (gzip B minus `base0`, peers bundled, whole barrel). The authored-file line budget for
 * the v3 paths of every G2 layer lives in `./shell`.
 */
import type { Raises, RowDef } from '../lib'
import { readSurface } from '../lib'
import { measureSource, reExportAll } from '../ui-bundle'

export const rows: readonly RowDef[] = [
  {
    id: 'page-symbols',
    order: 440,
    label: 'public value symbols, ./page (exact, export-surface shard)',
    // 28 -> 29 (Issue 3745): 29 measured.
    // 29 -> 33 (Issue 4444): the run queue, its button and its list.
    ceiling: 33, // Issue 3106 (shell nav): `FavoriteToggle`, `useFavorite`; Issue 2995 (settings grammar): `SettingsLayout`; v3 dock: `Dock`; v3 peek: `Peek`; Issue 3087: `PropertyList`
    measure: () => readSurface()['./page']?.length ?? 0,
  },
  {
    id: 'page-subpath',
    order: 441,
    label: 'page, whole barrel (gzip B minus base0, src/page, peers bundled)',
    // 107199 B measured.
    // 113000 -> 114000 (v3 dock): `Dock` and the shared record-panel parts join the barrel (113303 B measured with them).
    // 114000 -> 115500 (v3 peek width): the width handle (peek-handle.tsx) joins the barrel.
    // 115500 -> 115600 (Issue 2784): the summary's error arm says its cause and keeps a Retry.
    // 115600 -> 115700 (Issue 2835): 115612 B measured; the summary's Retry reads `home.retry` instead of a hard-coded word.
    // 115700 -> 115800 (Issue 2851): 115757 B measured; `Page fill` drops the gutter and `SplitPage` insets its panes in a fill page.
    // 115800 -> 116500 (Issue 2853): PageBar's action groups are the public `ButtonGroup`, and
    // every control in the barrel reads the group scope (`core/control-scope`).
    // 116500 -> 117000 (Issue 2940): 116707 B measured; the Dialog sizes, header actions and wash backdrop.
    // 117000 -> 117400 (Issue 2995): `SettingsLayout`, the pane frame that scrolls to a linked row and marks it.
    // 117400 -> 125700 (Issue 2939): the one panel anatomy (typed actions with a More menu, previous and next, the
    // avatar lead), Peek's window (drag, eight edges, the minimised chip), its page presentation and Open as menu, the
    // width stores and the phone's bottom sheet.
    // 125700 -> 129000 (Issue 2938): 128756 B measured; the PageBar view row: the search box (`ui/input`), counted pill tabs, the layout toggle and the settings button.
    // 129000 -> 132000 (Issue 3087): 131625 B measured; PageBar draws a record identity (`EntityTitle`, `Avatar`) and `PropertyList` edits a row in place (`Input`, `NativeSelect`).
    // 132000 -> 137000 (Issue 3106): 136381 B measured; the favorite star, its context and default store, and the star on the page bar and the panel header.
    // 137000 -> 140500 (Issue 3206): 140222 B measured; the Sheet behind Peek and the aside carries Base UI's VirtualKeyboardProvider, a grabber and snap points.
    // 140500 -> 147300 (Issue 3207): 146833 B measured; the Dock and the pickers in the barrel present as a sheet on a phone.
    // 147300 -> 148400 (Issue 3297): 148307 B measured; Peek's drawer presentation, the drawer height store and the sheet's fit before paint.
    // 148400 -> 149600 (Issue 3484): 149428 B measured; the corner panel, the Open as glyphs and the unsaved-edits guard with its confirm, a PageAside host included.
    // 149600 -> 150500 (Issue 3491): 150275 B measured; inner-nav menus draw the one `Action` through the shared menu rows (`core/action-menu-items`).
    // 150500 -> 157700 (Issue 3649): 157505 B measured; the inner nav and the tab bar open a menu, its popup a lazy chunk this row counts.
    // 157700 -> 159300 (Issue 3745): 159209 B measured; the search field key hint and attached button, `controlProperty`, and the leave guard chained per panel with its confirm.
    // 159300 -> 159900 (Issue 3760): 159790 B measured; PropertyList reads a typed number as the locale writes it, and filter text takes the provider's format.
    // 159900 -> 160100 (Issue 3978): 160006 B measured; tabs, menus and the frame head read a lazy label at the provider's locale.
    // 160100 -> 160300 (Issue 3946): 160117 B measured; the format door's `digits`, `signed` and `list` (Issue 3946).
    // 161400 with the final review's fixes (161384 measured, Issue 4250).
    // 161400 -> 161500 (Issue 4307): 161414 B measured; an overlay's title and description are lazy labels read at the provider's locale.
    // 161700 -> 163900 (Issue 4444): 163863 B measured; the run queue, RunButton and RunList.
    ceiling: 163900, // 161500 -> 161700 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
    measure: () => measureSource(reExportAll({ page: 'page/index' })),
  },
]

export const raises: Raises = {
  'page-subpath': [
    {
      from: 161700,
      to: 163900,
      consumer:
        '`createRunQueue`, `RunButton`, `RunList`, `useRuns` from `./page` (Issue 4444): the home hub web app hand-builds a run store, a command button and a run list (apps/hub/web/src/lib/actions.ts, components/action-button.tsx, components/run-list.tsx) for TV commands that take 20 to 40 s',
      repo: 'home',
    },
    {
      from: 161500,
      to: 161700,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 161400,
      to: 161500,
      consumer:
        "an overlay's title and description are lazy labels read at the provider's locale (Issue 4307)",
      repo: 'basalt-ui',
    },
    {
      from: 161100,
      to: 161400,
      consumer:
        'the final review (Issue 4250): the error dot on every frame, the chosen segment on its own token in the page bar layout toggle',
      repo: 'basalt-ui',
    },
    {
      from: 160300,
      to: 161100,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 161002 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 160100,
      to: 160300,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 159900,
      to: 160100,
      consumer:
        "plan row reach-i18n-labels (Issue 3978, the owner's note of 2026-11-30 that his apps run in English, German, Spanish and Chinese): a label an app writes may be a function of the locale, read with the provider's",
      repo: 'basalt-ui',
    },
    {
      from: 159300,
      to: 159900,
      consumer:
        "plan row rc-locale (Issue 3760, the owner's note of 2026-11-30 that many apps need German, Spanish and Chinese): every figure, parser and sort follows the provider's locale",
      repo: 'basalt-ui',
    },
    {
      from: 157700,
      to: 159300,
      consumer:
        'Issue 3745 (reach-controls): the search field key hint and attached button, `controlProperty`, and the leave guard chained per panel with its confirm',
      repo: 'basalt-ui',
    },
    {
      from: 150500,
      to: 157700,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
    {
      from: 149600,
      to: 150500,
      consumer:
        'plan row rc-actions (Issue 3491, Spec artifact_01a2275f): one Action shape for the row menu, the card menu, the bulk bar, the palette and the chord; a table row action shows in its "..." and right-click menus with its chord and runs from the palette and the chord on the row the reader is on',
      repo: 'basalt-ui',
    },
    {
      from: 148400,
      to: 149600,
      consumer:
        'The list-page block (blocks/list-page): its part record opens as a corner panel and edits in place, with the unsaved-edits guard',
      repo: 'basalt-ui',
    },
    {
      from: 147300,
      to: 148400,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 140500,
      to: 147300,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover, DatePicker, the palette and the Dock present as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
    {
      from: 137000,
      to: 140500,
      consumer:
        'the mobile foundation (owner direction 2026-11-24, Issue 3206): a bottom Sheet with a grabber, snap points and the Base UI VirtualKeyboardProvider that lifts a form above the software keyboard, a shell keyboard inset and pressed styles on touch',
      repo: 'basalt-ui',
    },
    {
      from: 132000,
      to: 137000,
      consumer:
        "the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md, plan row bench-shell-nav, Issue 3106): a workspace switcher in the brand zone, a Favorites rail section the reader fills from a record's star and reorders (SortableList), and a rail the reader resizes",
      repo: 'basalt-ui',
    },
    {
      from: 129000,
      to: 132000,
      consumer:
        "the reference supplier record page (Issue 3087, packages/basalt-ui/blocks/record-page/RecordPage.tsx): the band carries the record's face, subtitle and tag (PageBar identity), and its contact, lead time and terms edit in place (PropertyList)",
      repo: 'basalt-ui',
    },
    {
      from: 125700,
      to: 129000,
      consumer:
        'the PageBar view row (Issue 2938): a list page puts its counted tabs, search, filters, layout toggle, view settings and one primary in one row, so the bar draws a search box (Base UI Input) and the toggle itself',
      repo: 'basalt-ui',
    },
    {
      from: 117400,
      to: 125700,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md decision 6): one panel anatomy for Peek, Dock, PageAside and a right Sheet, each resizable with the width remembered, and a record that opens as a side panel, a window or the page, with previous and next (Issue 2939)',
      repo: 'basalt-ui',
    },
    {
      from: 117000,
      to: 117400,
      consumer:
        '`SettingsLayout` (plan row bench-form-rows, Issue 2995): the pane frame and its row scroll and mark join the barrel',
      repo: 'basalt-ui',
    },
    {
      from: 116500,
      to: 117000,
      consumer:
        'the wizard dialog (Issue 2940): `Dialog` gains the `wide` and `split` sizes, a header meta line and typed actions, and the overlay host forwards the sizes',
      repo: 'basalt-ui',
    },
    {
      from: 115800,
      to: 116500,
      consumer:
        "PageBar's grouped actions (plan row bench-control-groups, Issue 2853): the private fused fieldset became the public `ButtonGroup`, with its stacking order for hover and focus, and the page's controls take a group's size and variant",
      repo: 'basalt-ui',
    },
    {
      from: 115700,
      to: 115800,
      consumer:
        'the AppShell work surface (Issue 2851): a list or split page fills the surface edge to edge, so `Page fill` drops its gutter and `SplitPage` takes the inset into its own panes',
      repo: 'basalt-ui',
    },
    {
      from: 115600,
      to: 115700,
      consumer:
        "a localised app's `PageSummary` error arm (Issue 2835): its Retry printed English whatever `home.retry` said; the button now takes the message the query state prints",
      repo: 'basalt-ui',
    },
    {
      from: 115500,
      to: 115600,
      consumer:
        "n87's and n91's `PageSummary` over a source only the summary reads (Issue 2784): its error arm held the headline's line empty with no cause and no Retry",
      repo: 'basalt-ui',
    },
    {
      from: 114000,
      to: 115500,
      consumer:
        "the `Peek` width handle (`defaultWidth`, `onWidthChange` and the drag and key handle on its start edge): the software-factory console's record panel takes it and saves the width the reader chose",
      repo: 'software-factory',
    },
    {
      from: 113000,
      to: 114000,
      consumer:
        '`Dock` from `./page`: the software-factory console, the `Peek` consumer (Issue 1819), pins a peeked record into a docked panel that stays beside every page; rung 3 of that ladder (Issue 1958)',
      repo: 'software-factory',
    },
  ],
  'page-symbols': [
    {
      from: 29,
      to: 33,
      consumer:
        '`createRunQueue`, `RunButton`, `RunList`, `useRuns` from `./page` (Issue 4444): the home hub web app hand-builds a run store, a command button and a run list (apps/hub/web/src/lib/actions.ts, components/action-button.tsx, components/run-list.tsx) for TV commands that take 20 to 40 s',
      repo: 'home',
    },
    {
      from: 28,
      to: 29,
      consumer:
        'Issue 3745 (reach-controls): `controlProperty`, a property row edited by a declared control kind (the reference record page rating row)',
      repo: 'basalt-ui',
    },
    {
      from: 26,
      to: 28,
      consumer: 'the playground supplier page and peek layer draw the favorite star (Issue 3106)',
      repo: 'basalt-ui',
    },
    {
      from: 25,
      to: 26,
      consumer:
        '`PropertyList` from `./page` (Issue 3087): the reference supplier record page (packages/basalt-ui/blocks/record-page/RecordPage.tsx) edits its contact, lead time and terms in place; the label and value rows were read-only Facts',
      repo: 'basalt-ui',
    },
    {
      from: 24,
      to: 25,
      consumer:
        '`SettingsLayout` from `./page` (plan row bench-form-rows, Issue 2995): the settings pane frame, a centred column that scrolls to a linked row and marks it once; the playground settings page is its consumer',
      repo: 'basalt-ui',
    },
    {
      from: 23,
      to: 24,
      consumer:
        '`Dock` from `./page`: the software-factory console, the `Peek` consumer (Issue 1819), pins a peeked record into a docked panel that stays beside every page; rung 3 of that ladder (Issue 1958)',
      repo: 'software-factory',
    },
    {
      from: 22,
      to: 23,
      consumer:
        '`Peek` from `./page`: software-factory console components/kit/peek.tsx hand-builds the non-modal record panel its lists open through one click handler',
      repo: 'software-factory',
    },
    {
      from: 21,
      to: 22,
      consumer:
        "`Facts` from `./page`: the dogfood cycle's issue inspector hand-built the label and value `dl` in its `PageAside`; every inspector body is such a list",
      repo: 'basalt-ui',
    },
  ],
}
