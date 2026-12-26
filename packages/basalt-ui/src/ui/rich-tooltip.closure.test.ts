/**
 * A page that draws `RichTooltip` loads neither Base UI's Tooltip nor the popup before a hover or a
 * focus: they are not in the entry's static chunks, also where a screen loaded later draws
 * `Tooltip`. The control proves the walk sees them where `Tooltip` imports them statically.
 */
import { afterAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { SRC, bundleSource, reExportNamed } from '../../scripts/check-budgets/ui-bundle'

// Base UI's own `utils/popups/element` reads two attribute names from the tooltip's constants module,
// so every button loads it: it holds no tooltip code.
const POPUP =
  /@base-ui\/react\/tooltip\/(?!trigger\/TooltipTriggerDataAttributes\.)|core\/(?:rich-tooltip-popup|chord-keys)\.tsx/

type Chunk = {
  fileName: string
  moduleIds: readonly string[]
  isEntry: boolean
  imports: readonly string[]
}

/** The modules a build of one source loads up front, and those it only asks for later. */
async function closure(source: string): Promise<{ upFront: string[]; later: string[] }> {
  const { chunks } = await bundleSource(source)
  const all = chunks as unknown as readonly Chunk[]
  const queue = all.filter((c) => c.isEntry).map((c) => c.fileName)
  const reached = new Set(queue)
  for (const fileName of queue) {
    for (const next of all.find((c) => c.fileName === fileName)?.imports ?? []) {
      if (!reached.has(next)) queue.push(next)
      reached.add(next)
    }
  }
  const hits = (wanted: boolean): string[] =>
    all
      .filter((c) => reached.has(c.fileName) === wanted)
      .flatMap((c) => c.moduleIds)
      .filter((id) => POPUP.test(id.replaceAll('\\', '/')))
  return { upFront: hits(true), later: hits(false) }
}

const RICH = reExportNamed('ui/tooltip', ['RichTooltip'])
// The same page with a screen it loads later that draws `Tooltip`: how an app holds both.
const scratch = mkdtempSync(join(tmpdir(), 'rich-tooltip-closure-'))
afterAll(() => rmSync(scratch, { recursive: true, force: true }))
const SCREEN = join(scratch, 'screen.ts')
writeFileSync(SCREEN, `export { Tooltip } from '${join(SRC, 'ui/tooltip')}'\n`)
const BOTH = `${RICH}\nexport const later = () => import('${SCREEN}')`

describe('rich tooltip closure', () => {
  test('RichTooltip asks for Base UI Tooltip only on intent', async () => {
    const { upFront, later } = await closure(RICH)
    expect(upFront).toEqual([])
    expect(later.length).toBeGreaterThan(0)
  }, 60_000)

  test('a Tooltip loaded later does not bring Base UI Tooltip up front', async () => {
    expect((await closure(BOTH)).upFront).toEqual([])
  }, 60_000)

  // `RowList` asks for the tooltip lazily, through a module of its own (`cards/row-tooltip`).
  test('a RowList beside it does not bring Base UI Tooltip up front', async () => {
    const list = reExportNamed('cards/row-list', ['RowList'])
    expect((await closure(`${RICH}\n${list}`)).upFront).toEqual([])
  }, 60_000)

  test('control: Tooltip imports it up front', async () => {
    expect(
      (await closure(reExportNamed('ui/tooltip', ['Tooltip']))).upFront.length,
    ).toBeGreaterThan(0)
  }, 60_000)
})
