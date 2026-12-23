/**
 * Area: page — the `./page` subpath, G2 freeze (docs/v3/ARCHITECTURE.md section 3). Value symbols are
 * exact (a new one is a row here and a named consumer); the byte row is the first complete build plus
 * 5 percent, rounded up to 0.5 KB (quality-contract section 6), ratcheted down only. `../ui-bundle`
 * measures it (gzip B minus `base0`, peers bundled, whole barrel). The authored-file line budget for
 * the v3 paths of every G2 layer lives in `./shell`.
 */
import type { RowDef } from '../lib'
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
    unit: 'bytes',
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
