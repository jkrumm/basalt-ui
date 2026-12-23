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
  de: 9000, // 8429 B
  es: 9000, // 8363 B
  fr: 9500, // 8628 B
  'pt-br': 9500, // 8659 B
  'zh-hans': 9500, // 9042 B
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
