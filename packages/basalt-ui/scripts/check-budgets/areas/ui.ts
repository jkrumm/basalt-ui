/**
 * Area: ui — the `./ui/*` modules' size (docs/v3/ARCHITECTURE.md section 3, quality-contract section 6).
 * G1 freeze. Every ceiling is the first complete build, measured by `../ui-bundle` (React `createRoot`
 * plus the modules, peers bundled, Vite production, `gzipSync` over every chunk, minus `base0`),
 * plus 5 percent, rounded up to 0.5 KB; it ratchets down only. Bytes, 1 KB = 1000 B.
 */
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

import type { Raises, RowDef } from '../lib'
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
  dialog: 34500, // 34310 B with the built-in strings in the message catalogue (Issue 3945)
  field: 15000, // 13972 B
  input: 10000, // 9326 B
  kbd: 5500, // 5000 B
  menu: 92500, // 92351 B with the built-in strings in the message catalogue (Issue 3945); 92400 -> 92500 (Issue 4315): the retry hint of a frame whose Retry a sibling draws (`common.retryOn`)
  // 10500 -> 12100 (Issue 3614): 12026 B measured, +~1.5 KB gz: the target tick, the segments and parts forms and their share of the focus store.
  meter: 12500, // 12403 B with `segment` in the cn theme (Issue 4250)
  num: 7000, // 6236 B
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
    order: 310 + i,
    label: `ui/${name} (gzip B minus base0, peers bundled)`,
    ceiling,
    measure: () => measureSource(page([name])),
  })),
  {
    id: 'ui-value-exports',
    order: 350,
    label: 'ui value exports, every src/ui .tsx module (exact; SLOTS is pinned)',
    // 283 measured. Exact: a new value export is a row here and a consumer named for it; a lower
    // number ratchets the ceiling down in the same commit.
    ceiling: 288,
    measure: valueExports,
  },
]

export const raises: Raises = {
  'ui-prim-toast': [
    {
      from: 18400,
      to: 18500,
      consumer:
        "`basalt-ui/bridge.css` (Issue 4411): cn() merges the restored Tailwind steps and shadcn names in their own groups, so the software-factory console's `text-muted-foreground text-2xl` keeps its color",
      repo: 'software-factory',
    },
    {
      from: 18000,
      to: 18400,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 18335 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-skeleton': [
    {
      from: 7000,
      to: 7200,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-tree': [
    {
      from: 139300,
      to: 139700,
      consumer:
        'a menu item names its chord as aria-keyshortcuts instead of in its name, and the card phase gate (Issue 4250)',
      repo: 'basalt-ui',
    },
    {
      from: 138400,
      to: 139300,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 139257 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 138200,
      to: 138400,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 138100,
      to: 138200,
      consumer:
        "Issue 3950: a Tree row's count badge prints in the provider's locale, so a tree under de reads 1.200",
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-badge': [
    {
      from: 7700,
      to: 7800,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 7721 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 7500,
      to: 7700,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 6000,
      to: 7500,
      consumer:
        "Issue 3950: CountBadge prints its count and its cap in the provider's locale, so a page under de reads 1.200; apps/playground-astro/src/parts/ui/badge.tsx draws it",
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-tabs': [
    {
      from: 23000,
      to: 23100,
      consumer:
        'cn() merges the `segment` color as a theme color, so `bg-segment` on the chosen segment and tab is deduped like `bg-secondary` (Issue 4250)',
      repo: 'basalt-ui',
    },
    {
      from: 22000,
      to: 23000,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 22999 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 21800,
      to: 22000,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 17500,
      to: 21800,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-meter': [
    {
      from: 12400,
      to: 12500,
      consumer:
        'the cn() theme list (core/cn-theme.ts) every primitive bundles gained the `segment` color, so the meter page carries a few more bytes; the meter itself draws no segment (Issue 4250)',
      repo: 'basalt-ui',
    },
    {
      from: 12300,
      to: 12400,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 12400 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 12100,
      to: 12300,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 10500,
      to: 12100,
      consumer:
        'the small marks take data (plan row reach-marks, Issue 3614): the playground drew a tracker, a bullet bar, a tick strip, a segmented status, a proportion bar, mini bars with a delta and a sparkline with a threshold, each in a table cell and a stat tile, which a cell could only draw by hand',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-popover': [
    {
      from: 77100,
      to: 77200,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 76150,
      to: 77100,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 77037 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 76100,
      to: 76150,
      consumer:
        'plan row reach-fix-cells (Issue 4029): `Format.duration` takes `compact` (`3m 49s`) for a column or a walked reading, and the formatter is in every primitive that prints a number',
      repo: 'basalt-ui',
    },
    {
      from: 73700,
      to: 76100,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 73000,
      to: 73700,
      consumer:
        "plan row rc-panels (Issue 3754): SheetContent takes typed DialogAction[] and draws them with Button, as DialogContent does, so the sheet and every part that loads it carry Button; apps/playground's overlay and record pages draw the header actions",
      repo: 'basalt-ui',
    },
    {
      from: 72500,
      to: 73000,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 47000,
      to: 72500,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-menu': [
    {
      from: 92400,
      to: 92500,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 91600,
      to: 92400,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 92351 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 91400,
      to: 91600,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 89000,
      to: 91400,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 88400,
      to: 89000,
      consumer:
        "plan row rc-panels (Issue 3754): SheetContent takes typed DialogAction[] and draws them with Button, as DialogContent does, so the sheet and every part that loads it carry Button; apps/playground's overlay and record pages draw the header actions",
      repo: 'basalt-ui',
    },
    {
      from: 87900,
      to: 88400,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 62500,
      to: 87900,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-dialog': [
    {
      from: 34400,
      to: 34500,
      consumer:
        "`basalt-ui/bridge.css` (Issue 4411): cn() merges the restored Tailwind steps and shadcn names in their own groups, so the software-factory console's `text-muted-foreground text-2xl` keeps its color",
      repo: 'software-factory',
    },
    {
      from: 33550,
      to: 34400,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 34310 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 33500,
      to: 33550,
      consumer:
        'plan row reach-fix-cells (Issue 4029): `Format.duration` takes `compact` (`3m 49s`) for a column or a walked reading, and the formatter is in every primitive that prints a number',
      repo: 'basalt-ui',
    },
    {
      from: 32200,
      to: 33500,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 32000,
      to: 32200,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-date-picker': [
    {
      from: 101700,
      to: 101800,
      consumer:
        "`basalt-ui/bridge.css` (Issue 4411): cn() merges the restored Tailwind steps and shadcn names in their own groups, so the software-factory console's `text-muted-foreground text-2xl` keeps its color",
      repo: 'software-factory',
    },
    {
      from: 100800,
      to: 101700,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 101623 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 100600,
      to: 100800,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 98300,
      to: 100600,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 98200,
      to: 98300,
      consumer:
        "plan row rc-panels (Issue 3754): SheetContent takes typed DialogAction[] and draws them with Button, as DialogContent does, so the sheet and every part that loads it carry Button; apps/playground's overlay and record pages draw the header actions",
      repo: 'basalt-ui',
    },
    {
      from: 98100,
      to: 98200,
      consumer:
        'the sign-out fix (Issue 3734): clearOwner removes the mirror of a createSyncedState with its own storage; the registry is in persisted.ts, which every ui row bundles',
      repo: 'basalt-ui',
    },
    {
      from: 97700,
      to: 98100,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 73500,
      to: 97700,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
  ],
  'ui-page-ten': [
    {
      from: 138800,
      to: 139100,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 138600,
      to: 138800,
      consumer:
        "the final review (Issue 4250): a card phase printed only when the page passes one, the error dot on every frame, the chosen segment on its own token, an input unit at the value's size",
      repo: 'basalt-ui',
    },
    {
      from: 138500,
      to: 138600,
      consumer:
        'reach-fix-frames (Issue 4031): every frame reads empty by one rule, a one-line error arm and a failed pane name their frame, StatCard keys its chart in a footer legend, ChartCard sets its figure beside the chart and can be a link',
      repo: 'basalt-ui',
    },
    {
      from: 137800,
      to: 138500,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 138473 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 137600,
      to: 137800,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 136300,
      to: 137600,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 135600,
      to: 136300,
      consumer:
        "plan row rc-fixes (Issue 3755, the owner's decision of 2026-11-30, one info glyph): a frame head draws InfoHint, which opens on hover, keyboard focus and tap as a column's does, titles its panel and names itself from the base message table",
      repo: 'basalt-ui',
    },
    {
      from: 133550,
      to: 135600,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
    {
      from: 129900,
      to: 129950,
      consumer:
        'the sign-out fix (Issue 3734): clearOwner removes the mirror of a createSyncedState with its own storage; the registry is in persisted.ts, which every ui row bundles',
      repo: 'basalt-ui',
    },
    {
      from: 129950,
      to: 133550,
      consumer:
        'plan row reach-frame (Issue 3650, Spec artifact_01a22956): one head and typed regions under StatCard, ChartCard, DataPanel and the hand-built CardBand (a badge, subtitle facts, up to three actions with a toggle and a check menu, counted tabs, a stat strip, a chart pane, a status footer that may carry the legend), so a dashboard card is built from the shipped frame instead of a hand-written header',
      repo: 'basalt-ui',
    },
    {
      from: 129500,
      to: 129900,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 104300,
      to: 129500,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
    {
      from: 104100,
      to: 104300,
      consumer:
        'the mobile foundation (owner direction 2026-11-24, Issue 3206): a bottom Sheet with a grabber, snap points and the Base UI VirtualKeyboardProvider that lifts a form above the software keyboard, a shell keyboard inset and pressed styles on touch',
      repo: 'basalt-ui',
    },
    {
      from: 86000,
      to: 104100,
      consumer:
        'one list engine behind Select, Combobox and the command palette (plan row bench-list-engine, Issue 3102): groups as data, the rich option row with an avatar, a loader with loading, empty and error rows, a create row, and a searchable Select on Base UI Combobox; the mention list and the model picker of bench-chat-parts draw it',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-combobox': [
    {
      from: 100800,
      to: 100900,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 100000,
      to: 100800,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 100738 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 99800,
      to: 100000,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 97400,
      to: 99800,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 96900,
      to: 97400,
      consumer:
        "plan row rc-panels (Issue 3754): SheetContent takes typed DialogAction[] and draws them with Button, as DialogContent does, so the sheet and every part that loads it carry Button; apps/playground's overlay and record pages draw the header actions",
      repo: 'basalt-ui',
    },
    {
      from: 96300,
      to: 96900,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 68500,
      to: 96300,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
    {
      from: 61500,
      to: 68500,
      consumer:
        'one list engine behind Select, Combobox and the command palette (plan row bench-list-engine, Issue 3102): groups as data, the rich option row with an avatar, a loader with loading, empty and error rows, a create row, and a searchable Select on Base UI Combobox; the mention list and the model picker of bench-chat-parts draw it',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-select': [
    {
      from: 104200,
      to: 104300,
      consumer:
        "`basalt-ui/bridge.css` (Issue 4411): cn() merges the restored Tailwind steps and shadcn names in their own groups, so the software-factory console's `text-muted-foreground text-2xl` keeps its color",
      repo: 'software-factory',
    },
    {
      from: 103400,
      to: 104200,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 104128 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 103200,
      to: 103400,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 100900,
      to: 103200,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 100400,
      to: 100900,
      consumer:
        "plan row rc-panels (Issue 3754): SheetContent takes typed DialogAction[] and draws them with Button, as DialogContent does, so the sheet and every part that loads it carry Button; apps/playground's overlay and record pages draw the header actions",
      repo: 'basalt-ui',
    },
    {
      from: 100300,
      to: 100400,
      consumer:
        'the sign-out fix (Issue 3734): clearOwner removes the mirror of a createSyncedState with its own storage; the registry is in persisted.ts, which every ui row bundles',
      repo: 'basalt-ui',
    },
    {
      from: 99900,
      to: 100300,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 72000,
      to: 99900,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
    {
      from: 54500,
      to: 72000,
      consumer:
        'one list engine behind Select, Combobox and the command palette (plan row bench-list-engine, Issue 3102): groups as data, the rich option row with an avatar, a loader with loading, empty and error rows, a create row, and a searchable Select on Base UI Combobox; the mention list and the model picker of bench-chat-parts draw it',
      repo: 'basalt-ui',
    },
  ],
  'ui-page-25': [
    {
      from: 186000,
      to: 186300,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 185800,
      to: 186000,
      consumer:
        "the final review (Issue 4250): a card phase printed only when the page passes one, the error dot on every frame, the chosen segment on its own token, an input unit at the value's size",
      repo: 'basalt-ui',
    },
    {
      from: 185700,
      to: 185800,
      consumer:
        'reach-fix-frames (Issue 4031): every frame reads empty by one rule, a one-line error arm and a failed pane name their frame, StatCard keys its chart in a footer legend, ChartCard sets its figure beside the chart and can be a link',
      repo: 'basalt-ui',
    },
    {
      from: 185000,
      to: 185700,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 185658 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 184800,
      to: 185000,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 184700,
      to: 184800,
      consumer:
        "plan row reach-i18n-labels (Issue 3978, the owner's note of 2026-11-30 that his apps run in English, German, Spanish and Chinese): a label an app writes may be a function of the locale, read with the provider's",
      repo: 'basalt-ui',
    },
    {
      from: 183700,
      to: 184700,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 183200,
      to: 183700,
      consumer:
        "plan row rc-fixes (Issue 3755, the owner's decision of 2026-11-30, one info glyph): a frame head draws InfoHint, which opens on hover, keyboard focus and tap as a column's does, titles its panel and names itself from the base message table",
      repo: 'basalt-ui',
    },
    {
      from: 181200,
      to: 183200,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
    {
      from: 181000,
      to: 181200,
      consumer:
        'the small marks take data (plan row reach-marks, Issue 3614): the playground drew a tracker, a bullet bar, a tick strip, a segmented status, a proportion bar, mini bars with a delta and a sparkline with a threshold, each in a table cell and a stat tile, which a cell could only draw by hand',
      repo: 'basalt-ui',
    },
    {
      from: 177300,
      to: 181000,
      consumer:
        'plan row reach-frame (Issue 3650, Spec artifact_01a22956): one head and typed regions under StatCard, ChartCard, DataPanel and the hand-built CardBand (a badge, subtitle facts, up to three actions with a toggle and a check menu, counted tabs, a stat strip, a chart pane, a status footer that may carry the legend), so a dashboard card is built from the shipped frame instead of a hand-written header',
      repo: 'basalt-ui',
    },
    {
      from: 176800,
      to: 177300,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 170500,
      to: 176800,
      consumer:
        'the mobile overlays (owner direction 2026-11-24, Issue 3207): Select, Menu, Combobox, Popover and DatePicker open as a bottom Sheet on a phone through one presenter; the sheet is a lazy chunk this row counts and an app loads only on the first phone open',
      repo: 'basalt-ui',
    },
    {
      from: 167300,
      to: 170500,
      consumer:
        'the mobile foundation (owner direction 2026-11-24, Issue 3206): a bottom Sheet with a grabber, snap points and the Base UI VirtualKeyboardProvider that lifts a form above the software keyboard, a shell keyboard inset and pressed styles on touch',
      repo: 'basalt-ui',
    },
    {
      from: 158800,
      to: 167300,
      consumer:
        'one list engine behind Select, Combobox and the command palette (plan row bench-list-engine, Issue 3102): groups as data, the rich option row with an avatar, a loader with loading, empty and error rows, a create row, and a searchable Select on Base UI Combobox; the mention list and the model picker of bench-chat-parts draw it',
      repo: 'basalt-ui',
    },
    {
      from: 158600,
      to: 158800,
      consumer:
        'counted tabs (plan row bench-record-parts, Issue 3109): `TabsTrigger` takes a count, an attention tone and a tone dot, the badge PageBar tabs draw, which the 25-part page bundles',
      repo: 'basalt-ui',
    },
    {
      from: 157700,
      to: 158600,
      consumer:
        'choice cards (plan row bench-form-parts, Issue 2996): `RadioGroup` and `CheckboxGroup` gain the card and tile variants over `ChoiceCard`, which the 25-part page draws',
      repo: 'basalt-ui',
    },
    {
      from: 157500,
      to: 157700,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md decision 6): one panel anatomy for Peek, Dock, PageAside and a right Sheet, each resizable with the width remembered, and a record that opens as a side panel, a window or the page, with previous and next (Issue 2939)',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-checkbox': [
    {
      from: 15000,
      to: 15500,
      consumer:
        'choice cards (plan row bench-form-parts, Issue 2996): CheckboxGroup and RadioGroup draw their options as ChoiceCard with a trailing value and a preview, which the checkbox primitive bundles',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-card': [
    {
      from: 18000,
      to: 18300,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 17900,
      to: 18000,
      consumer:
        'the error arm draws its dot and a ready card prints its phase only when the page passed one (Issue 4250)',
      repo: 'basalt-ui',
    },
    {
      from: 17800,
      to: 17900,
      consumer:
        'reach-fix-frames (Issue 4031): every frame reads empty by one rule, a one-line error arm and a failed pane name their frame, StatCard keys its chart in a footer legend, ChartCard sets its figure beside the chart and can be a link',
      repo: 'basalt-ui',
    },
    {
      from: 17000,
      to: 17800,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 17736 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 16750,
      to: 17000,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 16100,
      to: 16750,
      consumer:
        "plan row rc-fixes (Issue 3755, the owner's decision of 2026-11-30, one info glyph): a frame head draws InfoHint, which opens on hover, keyboard focus and tap as a column's does, titles its panel and names itself from the base message table",
      repo: 'basalt-ui',
    },
    {
      from: 15500,
      to: 16100,
      consumer:
        "plan row rc-context-menus (Issue 3649, the owner's voice note of 2026-11-29): right-click, long press and the menu key open our menu on every object of the app, with its actions and the standard items built by one helper",
      repo: 'basalt-ui',
    },
    {
      from: 10100,
      to: 15500,
      consumer:
        'plan row reach-frame (Issue 3650, Spec artifact_01a22956): one head and typed regions under StatCard, ChartCard, DataPanel and the hand-built CardBand (a badge, subtitle facts, up to three actions with a toggle and a check menu, counted tabs, a stat strip, a chart pane, a status footer that may carry the legend), so a dashboard card is built from the shipped frame instead of a hand-written header',
      repo: 'basalt-ui',
    },
    {
      from: 10000,
      to: 10100,
      consumer:
        'the wizard dialog (Issue 2940): the theme gains the `scrim-wash` color, four bytes over the old ceiling in every primitive that carries the class merger',
      repo: 'basalt-ui',
    },
  ],
  'ui-prim-sheet': [
    {
      from: 52600,
      to: 52700,
      consumer:
        'trial 3 (plan row rc-t3-parts, Issue 4315): a failed frame whose Retry a sibling draws says where it is, so a reader of the dashboard is never left with an error and no way to retry; the string joins the shared `common` table every part reads',
      repo: 'basalt-ui',
    },
    {
      from: 51800,
      to: 52600,
      consumer:
        "the built-in strings moved into the message catalogue (Issue 3945, 52562 B measured): the part reads its words by key, shared ones from the one `common` table, so the four language packs and an app's overrides reach every one",
      repo: 'basalt-ui',
    },
    {
      from: 51600,
      to: 51800,
      consumer:
        'plan row reach-i18n-guards (Issue 3946): basalt/format-home sends a figure or a list to the format door, which now takes digits, signed and list; apps/playground, apps/expression and apps/marketing print through them instead of toFixed and Intl',
      repo: 'basalt-ui',
    },
    {
      from: 49200,
      to: 51600,
      consumer:
        'the dirty-form guard in every panel kind (Issue 3745): Sheet and Dialog own a leave guard and ask through an AlertDialog confirm before a dirty form closes; the list overlays present as a Sheet on a phone, a lazy chunk this row counts',
      repo: 'basalt-ui',
    },
    {
      from: 48500,
      to: 49200,
      consumer:
        "plan row rc-panels (Issue 3754): SheetContent takes typed DialogAction[] and draws them with Button, as DialogContent does, so the sheet and every part that loads it carry Button; apps/playground's overlay and record pages draw the header actions",
      repo: 'basalt-ui',
    },
    {
      from: 48000,
      to: 48500,
      consumer:
        'the record drawer and the one-motion sheet (owner direction 2026-11-25, Issue 3297): a sheet fits its content before paint and keeps its height on the way out, a modeless drawer with a third snap, and the Peek drawer presentation for the table detail host',
      repo: 'basalt-ui',
    },
    {
      from: 45300,
      to: 48000,
      consumer:
        'the mobile foundation (owner direction 2026-11-24, Issue 3206): a bottom Sheet with a grabber, snap points and the Base UI VirtualKeyboardProvider that lifts a form above the software keyboard, a shell keyboard inset and pressed styles on touch',
      repo: 'basalt-ui',
    },
    {
      from: 44000,
      to: 45300,
      consumer:
        'the benchmark against Accordee (owner direction 2026-11-21, docs/v3/issues/bench/README.md decision 6): one panel anatomy for Peek, Dock, PageAside and a right Sheet, each resizable with the width remembered, and a record that opens as a side panel, a window or the page, with previous and next (Issue 2939)',
      repo: 'basalt-ui',
    },
  ],
  'ui-value-exports': [
    {
      from: 285,
      to: 288,
      consumer:
        '`RemotePad`, `remotePadVariants` and `remotePadParts` from `basalt-ui/ui/remote-pad` (Issue 4445): the home hub app draws a D-pad and key grid by hand in apps/hub/web/src/components/remote.tsx',
      repo: 'home',
    },
    {
      from: 283,
      to: 285,
      consumer:
        '`Tree`, `treeVariants`, `treeParts`, `TREE_DEFAULTS`, `TREE_COLORS` and `treePrefs` from `basalt-ui/ui/tree` (plan row reach-tree, Issue 3826): files, folders and records with rename, drag, filter and badges; apps/playground/src/routes/kit/tree.tsx and kit/tree-record.tsx draw them',
      repo: 'basalt-ui',
    },
    {
      from: 279,
      to: 283,
      consumer:
        '`ContextMenu`, `ContextMenuTrigger`, `ContextMenuContent` and `contextMenuParts` from `basalt-ui/ui/context-menu`: the owner\'s 2026-11-25 review asked for a right click on a part to open the same menu as its "..." button (Issue 3295); `DataTable` draws its row menu through it',
      repo: 'basalt-ui',
    },
    {
      from: 276,
      to: 279,
      consumer:
        "`Calendar` with `calendarVariants` and `calendarParts` from `basalt-ui/ui/calendar`: the owner's 2026-11-21 benchmark found no calendar (plan row bench-calendar, Issue 3103); the reference schedule's rail draws it as the mini month and `DatePicker` shares its grid",
      repo: 'basalt-ui',
    },
    {
      from: 275,
      to: 276,
      consumer:
        '`defaultRank` from `basalt-ui/ui/combobox`: the one ranking every list uses (Combobox, a searchable Select, the command palette), exported so an app can wrap it as its own `rank` (Issue 3102)',
      repo: 'basalt-ui',
    },
    {
      from: 256,
      to: 275,
      consumer:
        "`ChoiceCard`, `CheckboxMatrix`, `TagInput`, `OneTimeCode`, `SwatchPicker` (with `SWATCH_TOKENS`) and `QuickPicks`, each with its cva tables and part list, from `basalt-ui/ui/choice-card`, `checkbox-matrix`, `tag-input`, `one-time-code`, `swatch-picker` and `quick-picks`: the owner's 2026-11-21 benchmark found choice cards, a permission matrix, a tag input, a code field, a swatch picker and quick picks absent while every settings, wizard and sign-in screen of Accordee and Blueprint uses them (plan row bench-form-parts, Issue 2996); the playground's forms gallery shows them",
      repo: 'basalt-ui',
    },
    {
      from: 239,
      to: 252,
      consumer:
        "`ButtonGroup`, `ControlGroup`, `InputGroup`, `InputAddon` (with their four tables and `controlGroupParts`) from `basalt-ui/ui/control-group`, `CopyButton` and `copyButtonParts` from `basalt-ui/ui/copy-button`, `PasswordInput` and `passwordInputParts` from `basalt-ui/ui/password-input`: the owner's 2026-11-21 benchmark asked for Blueprint's joined controls (plan row bench-control-groups, Issue 2853); `PageBar` draws its action groups with `ButtonGroup` and the playground's forms pages show the rest",
      repo: 'basalt-ui',
    },
    {
      from: 252,
      to: 256,
      consumer:
        '`SortableList`, `sortableListVariants`, `sortableListParts` and `drag` from `basalt-ui/ui/sortable-list`: software-factory console settings order lists by hand (the list of sidebar links and of tabs) and its flow board drags cards through the engine adapter (Issue 2855)',
      repo: 'software-factory',
    },
    {
      from: 229,
      to: 239,
      consumer:
        '`Avatar`, `AvatarStack`, `EntityTitle`, `EntityChip`, their cva tables and part lists from `basalt-ui/ui/avatar` and `basalt-ui/ui/entity`: the table kinds, record header, presence stack and reference pages of the Accordee and Blueprint benchmark rows in this repo take their faces and linked-record chips from them (Issue 2852)',
      repo: 'basalt-ui',
    },
    {
      from: 226,
      to: 229,
      consumer:
        "`FileUpload`, `fileUploadVariants` and `fileUploadParts` from `basalt-ui/ui/file-upload`: the owner's second review of the playground (2026-11-19) asked for richer forms; the Forms gallery's settings form takes a logo and the inputs page shows the part (Issue 2428)",
      repo: 'basalt-ui',
    },
    {
      from: 222,
      to: 226,
      consumer:
        '`ResizablePanelGroup`, `ResizablePanel`, `ResizableHandle` and `resizableParts` from `basalt-ui/ui/resizable`: the software-factory console splits a page from its docked record panel with them (Issue 1958), and `react-resizable-panels` stays an optional peer of this module alone (Issue 1959)',
      repo: 'software-factory',
    },
    {
      from: 218,
      to: 222,
      consumer:
        "`PreviewCard`, `PreviewCardTrigger`, `PreviewCardContent` and `previewCardParts` from `basalt-ui/ui/preview-card`: the software-factory console shows a record summary on a link's hover, focus and tap through them, fed by the `kinds` its peek already declares (Issue 1957)",
      repo: 'software-factory',
    },
    {
      from: 215,
      to: 218,
      consumer:
        '`InfoHint`, `defineGlossary` and `infoHintParts` from `basalt-ui/ui/info-hint`: the software-factory console (apps/console/src/components/kit/info-hint.tsx) replaces its own hint over a generated glossary (Issue 1820)',
      repo: 'software-factory',
    },
  ],
}
