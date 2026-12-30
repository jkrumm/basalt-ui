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
  accordion: 27904,
  alert: 6000,
  badge: 8131,
  button: 21533,
  card: 44032,
  checkbox: 32516,
  collapsible: 23828,
  combobox: 166048,
  'control-group': 6000,
  'copy-button': 23058,
  'date-picker': 168307,
  'confirm-dialog': 73631,
  dialog: 75166,
  'document-list': 25398,
  'document-tabs': 190818,
  field: 25505,
  input: 22878,
  kbd: 5500,
  lightbox: 75842,
  menu: 136107,
  meter: 26414,
  num: 7063,
  'native-select': 6000,
  'number-field': 35464,
  'password-input': 26894,
  popover: 125116,
  progress: 22276,
  'radio-group': 34210,
  'remote-pad': 22663,
  resizable: 25932,
  'scroll-area': 6000,
  segmented: 28512,
  select: 199499,
  separator: 18049,
  sheet: 104320,
  skeleton: 7631,
  slider: 35436,
  'smart-input': 75434,
  'sortable-list': 18340,
  status: 5500,
  'suggest-input': 26000,
  switch: 25224,
  table: 6000,
  tabs: 93864,
  textarea: 21787,
  toast: 43071,
  toolbar: 26022,
  tooltip: 54348,
  tree: 226052,
  'virtual-list': 20259,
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
    ceiling: 264769,
    measure: () => measureSource(page(TEN)),
  },
  {
    id: 'ui-page-25',
    unit: 'bytes',
    order: 301,
    label: 'ui 25-part argo-shaped page (gzip B minus base0, src/ui, peers bundled)',
    ceiling: 362302,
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
    ceiling: 325,
    measure: valueExports,
  },
]
