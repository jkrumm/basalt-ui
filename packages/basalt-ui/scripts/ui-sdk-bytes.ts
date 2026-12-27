/**
 * What one group's move from Base UI to UI SDK adds to a page's first load, and the stop at 15 %
 * (docs/research/ui-sdk-map.md, "How a group moves"). Leaves with Base UI.
 *
 * growth = basalt's own code now minus before (the group's modules, both libraries external)
 *        + UI SDK's entries minus Base UI's (each library alone)
 *
 * Each library is counted alone because a page pays for both foundations until the last popup group has
 * moved: 40 to 60 kB that are no group's own. Gzip bytes of the entry chunk and its static imports, in
 * the build the byte budgets use, minus their React baseline, so a React bump moves no stored "before".
 *
 * Usage: bun packages/basalt-ui/scripts/ui-sdk-bytes.ts <group>            print the growth, exit 1 over the stop
 *        bun packages/basalt-ui/scripts/ui-sdk-bytes.ts <group> --before   record "before": on the commit the move starts from
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

import { gzipBytes } from './check-budgets/provider-v3'
import type { AppBundle } from './check-budgets/provider-v3'
import { base0Gzip, bundleSource, SRC } from './check-budgets/ui-bundle'

/** The ceiling of `ui-page-25` (check-budgets/areas/ui.ts) when the move began: a later raise does not widen the stop. */
export const PAGE_BYTES = 199_847
export const STOP_PERCENT = 15

const BEFORE_FILE = join(import.meta.dir, 'ui-sdk-bytes.json')
const LIBRARIES = [/^@base-ui\//, /^@ui-sdk\//]

type Group = {
  /** `@base-ui/react/*` entries the group leaves. */
  readonly base: readonly string[]
  /** `@ui-sdk/react/*` entries it takes. */
  readonly sdk: readonly string[]
  /** basalt's modules on them, under `src/`. */
  readonly modules: readonly string[]
}

const same = (entries: readonly string[], modules: readonly string[]): Group => ({
  base: entries,
  sdk: entries,
  modules,
})

export const GROUPS: Readonly<Record<string, Group>> = {
  select: same(['select'], ['ui/select']),
  combobox: same(['combobox', 'autocomplete'], ['ui/combobox']),
  menu: {
    base: ['menu', 'context-menu'],
    sdk: ['menu'],
    modules: ['ui/menu', 'ui/context-menu'],
  },
  popover: same(['popover', 'tooltip'], ['ui/popover', 'ui/tooltip', 'ui/smart-input']),
  toast: same(['toast'], ['ui/toast', 'page/toast-host']),
  drawer: same(['drawer'], ['ui/sheet']),
  tabs: same(
    ['tabs', 'accordion', 'collapsible'],
    ['ui/tabs', 'ui/accordion', 'ui/collapsible', 'ui/document-tabs'],
  ),
  buttons: {
    base: ['button', 'toggle', 'toggle-group', 'toolbar'],
    sdk: ['button', 'toggle', 'toolbar'],
    modules: ['ui/button', 'ui/copy-button', 'ui/segmented', 'ui/toolbar'],
  },
  checks: {
    base: ['checkbox', 'checkbox-group', 'radio', 'radio-group', 'switch', 'slider'],
    sdk: ['checkbox', 'radio', 'switch', 'slider'],
    modules: [
      'ui/checkbox',
      'ui/checkbox-matrix',
      'ui/radio-group',
      'ui/quick-picks',
      'ui/swatch-picker',
      'ui/switch',
      'ui/slider',
    ],
  },
  fields: {
    base: ['field', 'fieldset', 'form', 'input', 'number-field', 'otp-field'],
    sdk: ['field', 'input', 'textarea', 'number-input', 'otp-input'],
    modules: [
      'ui/field',
      'ui/input',
      'ui/textarea',
      'ui/tag-input',
      'ui/file-upload',
      'ui/password-input',
      'ui/number-field',
      'ui/one-time-code',
    ],
  },
  meters: same(['meter', 'progress', 'separator'], ['ui/meter', 'ui/progress', 'ui/separator']),
  dialog: same(['dialog', 'alert-dialog'], ['ui/dialog', 'ui/confirm-dialog', 'ui/lightbox']),
}

/** The four figures a growth is made of, in gzip bytes. */
export type Figures = {
  readonly before: number
  readonly after: number
  readonly baseUi: number
  readonly uiSdk: number
}

/** The growth, its share of the page, and whether the group stops. */
export function growthOf({ before, after, baseUi, uiSdk }: Figures) {
  const bytes = after - before + (uiSdk - baseUi)
  const percent = (bytes / PAGE_BYTES) * 100
  return { bytes, percent, stops: percent > STOP_PERCENT }
}

/** Gzip bytes of the entry chunk and what it imports statically; a lazy chunk is not first load. */
export function firstLoadBytes({ chunks, graph }: AppBundle): number {
  const byName = new Map(chunks.map((chunk) => [chunk.fileName, chunk]))
  const first = new Set<string>()
  const walk = (name: string): void => {
    const chunk = byName.get(name)
    if (chunk === undefined || first.has(name)) return
    first.add(name)
    chunk.imports.forEach(walk)
  }
  for (const chunk of chunks) if (chunk.isEntry) walk(chunk.fileName)
  return gzipBytes({ chunks: chunks.filter((chunk) => first.has(chunk.fileName)), graph })
}

const everything = (specifiers: readonly string[]): string =>
  specifiers.map((specifier, i) => `export * as m${i} from '${specifier}'`).join('\n')

const libraryBytes = async (library: string, entries: readonly string[]): Promise<number> =>
  firstLoadBytes(await bundleSource(everything(entries.map((entry) => `${library}/${entry}`)))) -
  (await base0Gzip())

const ownBytes = async ({ modules }: Group): Promise<number> =>
  firstLoadBytes(
    await bundleSource(everything(modules.map((path) => join(SRC, path))), LIBRARIES),
  ) - (await base0Gzip())

type Before = Readonly<Record<string, number>>
const readBefore = (): Before => JSON.parse(readFileSync(BEFORE_FILE, 'utf8')) as Before

async function measure(name: string, group: Group): Promise<Figures> {
  const before = readBefore()[name]
  if (before === undefined) throw new Error(`no "before" for ${name}: run it with --before first`)
  const [after, baseUi, uiSdk] = [
    await ownBytes(group),
    await libraryBytes('@base-ui/react', group.base),
    await libraryBytes('@ui-sdk/react', group.sdk),
  ]
  return { before, after, baseUi, uiSdk }
}

const signed = (n: number): string => (n < 0 ? String(n) : `+${n}`)

/** What the run prints and its exit code: 0 inside the stop, 1 over it, 2 for a wrong call. */
export async function run(
  args: readonly string[],
  figuresOf: (name: string, group: Group) => Promise<Figures> = measure,
): Promise<{ code: number; text: string }> {
  const [name = '', flag] = args
  const group = Object.hasOwn(GROUPS, name) ? GROUPS[name] : undefined
  if (group === undefined || args.length > 2 || (flag !== undefined && flag !== '--before')) {
    const names = Object.keys(GROUPS).join('|')
    return {
      code: 2,
      text: `usage: bun packages/basalt-ui/scripts/ui-sdk-bytes.ts <${names}> [--before]`,
    }
  }
  if (flag === '--before') {
    const own = await ownBytes(group)
    writeFileSync(BEFORE_FILE, `${JSON.stringify({ ...readBefore(), [name]: own }, null, 2)}\n`)
    return { code: 0, text: `${name}: before is ${own} B` }
  }
  const figures = await figuresOf(name, group)
  const { bytes, percent, stops } = growthOf(figures)
  const { before, after, baseUi, uiSdk } = figures
  return {
    code: stops ? 1 : 0,
    text: [
      `${name}: ${signed(bytes)} B first load, ${percent.toFixed(1)} % of the 25-part page (${PAGE_BYTES} B)`,
      `  basalt's own code ${before} -> ${after} B (${signed(after - before)})`,
      `  library: Base UI ${baseUi} -> UI SDK ${uiSdk} B (${signed(uiSdk - baseUi)})`,
      ...(stops
        ? [`  over the ${STOP_PERCENT} % stop: land nothing of the group, ask with these figures`]
        : []),
    ].join('\n'),
  }
}

if (import.meta.path === Bun.main) {
  const { code, text } = await run(process.argv.slice(2))
  console[code === 0 ? 'log' : 'error'](text)
  process.exit(code)
}
