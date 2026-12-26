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
  accordion: 15000,
  alert: 6000,
  badge: 8131,
  button: 9500,
  card: 44032,
  checkbox: 15500,
  collapsible: 13000,
  combobox: 103021,
  'control-group': 6000,
  'copy-button': 12000,
  'date-picker': 112600,
  'confirm-dialog': 32000,
  dialog: 34982,
  'document-list': 14000,
  'document-tabs': 125857,
  field: 15000,
  input: 10000,
  kbd: 5500,
  lightbox: 34000,
  menu: 93922,
  meter: 13765,
  num: 7063,
  'native-select': 6000,
  'number-field': 18000,
  'password-input': 14000,
  popover: 78229,
  progress: 10714,
  'radio-group': 18500,
  'remote-pad': 10601,
  resizable: 23500,
  'scroll-area': 6000,
  segmented: 15000,
  select: 106204,
  separator: 7500,
  sheet: 54114,
  skeleton: 7631,
  slider: 21000,
  'smart-input': 45500,
  'sortable-list': 18340,
  status: 5500,
  switch: 11500,
  table: 6000,
  tabs: 46314,
  textarea: 10000,
  toast: 19058,
  toolbar: 14000,
  tooltip: 44158,
  tree: 154858,
  'virtual-list': 15000,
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
    ceiling: 149246,
    measure: () => measureSource(page(TEN)),
  },
  {
    id: 'ui-page-25',
    unit: 'bytes',
    order: 301,
    label: 'ui 25-part argo-shaped page (gzip B minus base0, src/ui, peers bundled)',
    ceiling: 199585,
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
    label: 'ui value exports, every src/ui .tsx module (exact)',
    // Exact: a new value export is a row here and a consumer named for it (a raise file); a lower
    // number ratchets the ceiling down in the same commit.
    ceiling: 313,
    measure: valueExports,
  },
]
