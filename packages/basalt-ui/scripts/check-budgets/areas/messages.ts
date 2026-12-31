/**
 * Area: messages — the language packs, `./messages/{de,es,fr,pt-br,zh-hans}` (Issue 3945). An app
 * ships a pack only when it imports one: the first row builds every barrel an English app can take
 * and counts the pack modules in its graph. Seeds: the first complete build plus 5 percent, rounded
 * up to 0.5 KB (quality-contract section 6), ratcheted down only.
 */
import type { RowDef } from '../lib'
import { bundleSource, measureSource, reExportAll } from '../ui-bundle'

const PACKS = ['de', 'es', 'fr', 'pt-br', 'zh-hans'] as const
const CEILINGS: Readonly<Record<(typeof PACKS)[number], number>> = {
  de: 9911,
  es: 9913,
  fr: 10047,
  'pt-br': 9806,
  'zh-hans': 10484,
}

const BARRELS = ['index', 'shell/index', 'table/index', 'page/index', 'charts/index', 'cards/index']

const english = reExportAll(
  Object.fromEntries(BARRELS.map((path) => [path.replace('/index', ''), path])),
)

export const rows: readonly RowDef[] = [
  {
    id: 'messages-in-english-app',
    order: 600,
    label: 'message packs in an English app (modules in the graph of the main barrels)',
    ceiling: 0,
    measure: async () => {
      const { graph } = await bundleSource(english)
      const packs = graph.filter((id) => /\/src\/messages\/(de|es|fr|pt-br|zh-hans)\.ts$/.test(id))
      return { value: packs.length, detail: packs }
    },
  },
  ...PACKS.map((name, i): RowDef => ({
    id: `messages-${name}`,
    unit: 'bytes',
    order: 601 + i,
    label: `messages/${name}, the whole pack (gzip B minus base0)`,
    ceiling: CEILINGS[name],
    measure: () => measureSource(reExportAll({ pack: `messages/${name}` })),
  })),
]
