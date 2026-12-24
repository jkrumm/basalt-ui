/**
 * Area: ui — the `./ui/*` modules' size (docs/v3/ARCHITECTURE.md section 3, quality-contract section 6).
 * G1 freeze. Every ceiling is the first complete build, measured by `../ui-bundle` (React `createRoot`
 * plus the modules, peers bundled, Vite production, `gzipSync` over every chunk, minus `base0`),
 * plus 5 percent, rounded up to 0.5 KB; it ratchets down only. Bytes, 1 KB = 1000 B.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import type { RowDef } from '../lib'
import { SRC, measureSource, reExportAll } from '../ui-bundle'

const TEN = [
  'button',
  'input',
  'select',
  'dialog',
  'tabs',
  'tooltip',
  'checkbox',
  'switch',
  'badge',
  'card',
]
const REST_OF_25 = [
  'menu',
  'popover',
  'combobox',
  'accordion',
  'alert',
  'field',
  'progress',
  'radio-group',
  'scroll-area',
  'separator',
  'sheet',
  'skeleton',
  'slider',
  'textarea',
  'toast',
]

const page = (names: readonly string[]): string =>
  reExportAll(Object.fromEntries(names.map((n) => [n.replaceAll('-', '_'), `ui/${n}`])))

/** Per primitive: that module's whole export surface over `base0` (a regression catch for a wrapper). */
const PER_PRIMITIVE: Readonly<Record<string, number>> = {
  accordion: 15000, // 14195 B
  alert: 6000, // 5300 B
  badge: 7800, // 7721 B with the built-in strings in the message catalogue (Issue 3945); before: 7564 B: the format door's `digits`, `signed` and `list` (Issue 3946); 7414 B: CountBadge prints through useFormat (Issue 3950); 5625 B before
  button: 9500, // 8574 B
  card: 18300, // 17906 B with the error dot and the card phase printed only when the page passes one (Issue 4250); 18000 -> 18300 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
  checkbox: 15500, // 15025 B, with the card and tile variants and `ChoiceCard`
  collapsible: 13000, // 11967 B
  combobox: 100900, // 100738 B with the built-in strings in the message catalogue (Issue 3945); 100800 -> 100900 (Issue 4315): `common.retryOn` joins the shared table
  'control-group': 6000, // 5672 B
  'copy-button': 12000, // 10982 B, the message catalog for its name
  'date-picker': 101800, // 101623 B with the built-in strings in the message catalogue (Issue 3945)
  'confirm-dialog': 32000, // 31813 B: the alert dialog, the button and the message catalogue it reads
  dialog: 34500, // 34310 B with the built-in strings in the message catalogue (Issue 3945)
  'document-list': 14000, // 13064 B: the two lists, the Badge, the Button and the page.restore message
  'document-tabs': 117000, // 111076 B: the strip, the Tabs it builds on, the overflow Menu and the Button
  field: 15000, // 13972 B
  input: 10000, // 9326 B
  kbd: 5500, // 5000 B
  lightbox: 33500, // 32002 B: the viewer, the Dialog title and close it composes, and the Button
  menu: 92500, // 92351 B with the built-in strings in the message catalogue (Issue 3945); 92400 -> 92500 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
  // 10500 -> 12100 (Issue 3614): 12026 B measured, +~1.5 KB gz: the target tick, the segments and parts forms and their share of the focus store.
  meter: 12500, // 12403 B with `segment` in the cn theme (Issue 4250)
  num: 7000, // 6236 B
  'native-select': 6000, // 5409 B
  'number-field': 18000, // 16912 B
  'password-input': 14000, // 12984 B, the message catalog for the reveal button's name
  popover: 77200, // 77037 B with the built-in strings in the message catalogue (Issue 3945); 77100 -> 77200 (Issue 4315): `common.retryOn` joins the shared table
  progress: 10500, // 9676 B
  'radio-group': 18500, // 17153 B
  'remote-pad': 10500, // 9998 B
  resizable: 23500, // 22370 B, react-resizable-panels bundled
  'scroll-area': 6000, // 5254 B
  segmented: 15000, // 14087 B
  select: 104300, // 104128 B with the built-in strings in the message catalogue (Issue 3945)
  separator: 7500, // 6767 B
  sheet: 52700, // 52562 B with the built-in strings in the message catalogue (Issue 3945); 52600 -> 52700 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
  skeleton: 7200, // 7102 B: the format door's `digits`, `signed` and `list` (Issue 3946); 6522 B
  slider: 21000, // 19636 B
  'smart-input': 45500, // 43130 B: the Base UI popover of the completion list and the shared option row
  'sortable-list': 18000, // 16970 B with the drag engine it loads on first registration
  status: 5500, // 4999 B
  switch: 11500, // 10848 B
  table: 6000, // 5240 B
  tabs: 23100, // 23002 B with `segment` in the cn theme and the chosen tab on its token (Issue 4250)
  textarea: 10000, // 9313 B
  toast: 18500, // 18335 B with the built-in strings in the message catalogue (Issue 3945)
  toolbar: 14000, // 12982 B
  tooltip: 39000, // 37123 B
  tree: 139700, // 139592 B with a menu item naming its chord as aria-keyshortcuts (Issue 4250)
  'virtual-list': 15000, // 13886 B
}

/** Value exports of one `src/ui/<name>.tsx`, by the bundler's own export scan (types erased). */
function valueExports(): number {
  const transpiler = new Bun.Transpiler({ loader: 'tsx' })
  return readdirSync(join(SRC, 'ui'))
    .filter((f) => /^[a-z-]+\.tsx$/.test(f))
    .reduce(
      (sum, f) => sum + transpiler.scan(readFileSync(join(SRC, 'ui', f), 'utf8')).exports.length,
      0,
    )
}

export const rows: readonly RowDef[] = [
  {
    id: 'ui-page-ten',
    unit: 'bytes',
    order: 300,
    label: 'ui ten-primitive page (gzip B minus base0, src/ui, peers bundled)',
    // 81600 B measured. Informative target 95 KB (gap-perf 6.1); the seed is the measurement.
    // 86000 -> 104100 (Issue 3102): 103626 B measured; Select draws the shared option row and opens a searchable list on Base UI Combobox.
    // 104100 -> 104300 (Issue 3206): 104193 B measured; the Sheet carries Base UI's VirtualKeyboardProvider, a grabber and snap points.
    // 104300 -> 129500 (Issue 3207): 129084 B measured; Select and Dialog present as a sheet on a phone, the sheet a lazy chunk this row counts.
    // 129500 -> 129900 (Issue 3297): 129828 B measured; the sheet's fit before paint, its modeless drawer and the drawer snap.
    // 129900 -> 129950 (Issue 3734): 129919 B measured; clearOwner's registry of a synced state's own storage.
    // 129950 -> 133550 (Issue 3650): 133199 B measured before Issue 3734; the page's Card draws CardBand, the one frame head with its badge, actions and menu.
    // 133550 -> 135600 (Issue 3649): 135459 B measured; a tab's and a card's own menu.
    // 135600 -> 136300 (Issue 3755): 136087 B measured; CardBand draws the one InfoHint, which also opens on hover and focus.
    // 136300 -> 137600 (Issue 3745): 137502 B measured; the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts.
    // 137600 -> 137800 (Issue 3946): 137661 B measured; the format door's `digits`, `signed` and `list` (Issue 3946).
    // 138500 -> 138600 (Issue 4031): 138591 B measured; CardPhase reads empty by the one frame rule and its one-line error arm names its frame.
    // 138800 with the final review's fixes (138705 measured, Issue 4250).
    ceiling: 139100, // 138800 -> 139100 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
    measure: () => measureSource(page(TEN)),
  },
  {
    id: 'ui-page-25',
    unit: 'bytes',
    order: 301,
    label: 'ui 25-part argo-shaped page (gzip B minus base0, src/ui, peers bundled)',
    // 149718 B measured. Informative target 118 KB.
    // 157500 -> 157700 (Issue 2939): 157574 B measured; the Sheet draws the panel header, its footer band and width handle.
    // 157700 -> 158600 (Issue 2996): 158482 B measured; the page's Checkbox and RadioGroup also hold the card variant over `ChoiceCard`.
    // 158600 -> 158800 (Issue 3109): 158756 B measured; the Tabs trigger draws a count, an attention tone and a tone dot, which the page's Tabs carry.
    // 158800 -> 167300 (Issue 3102): 166769 B measured; Select and Combobox share the list engine, its option row and its state rows.
    // 167300 -> 170500 (Issue 3206): 170340 B measured; the Sheet carries Base UI's VirtualKeyboardProvider, a grabber and snap points.
    // 170500 -> 176800 (Issue 3207): 176353 B measured; the list overlays present as a sheet on a phone, the sheet a lazy chunk this row counts.
    // 176800 -> 177300 (Issue 3297): 177122 B measured; the sheet's fit before paint, its modeless drawer and the drawer snap.
    // 177300 -> 181000 (Issue 3650): 180800 B measured; the page's Card draws CardBand, the one frame head with its badge, actions and menu.
    // 181000 -> 181200 (Issue 3614): 181049 B measured; the page's Ring takes the words beside it.
    // 181200 -> 183200 (Issue 3649): 183077 B measured; a tab's and a card's own menu.
    // 183200 -> 183700 (Issue 3755): 183502 B measured; CardBand draws the one InfoHint, which also opens on hover and focus.
    // 183700 -> 184700 (Issue 3745): 184650 B measured; the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts.
    // 184700 -> 184800 (Issue 3978): 184715 B measured; the menus and tabs read a lazy label at the provider's locale.
    // 184800 -> 185000 (Issue 3946): 184865 B measured; the format door's `digits`, `signed` and `list` (Issue 3946).
    // 185700 -> 185800 (Issue 4031): 185786 B measured; CardPhase reads empty by the one frame rule and its one-line error arm names its frame.
    // 186000 with the final review's fixes (185910 measured, Issue 4250).
    ceiling: 186300, // 186000 -> 186300 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
    measure: () => measureSource(page([...TEN, ...REST_OF_25])),
  },
  ...Object.entries(PER_PRIMITIVE).map(([name, ceiling], i): RowDef => ({
    id: `ui-prim-${name}`,
    unit: 'bytes',
    order: 310 + i,
    label: `ui/${name} (gzip B minus base0, peers bundled)`,
    ceiling,
    measure: () => measureSource(page([name])),
  })),
  {
    id: 'ui-value-exports',
    order: 350,
    label: 'ui value exports, every src/ui .tsx module (exact; SLOTS is pinned)',
    // Exact: a new value export is a row here and a consumer named for it (a raise file); a lower
    // number ratchets the ceiling down in the same commit.
    ceiling: 288,
    measure: valueExports,
  },
]
