import { afterAll, describe, expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

import { drawGraph, importedNames, partUsers } from './part-users'

const root = mkdtempSync(join(tmpdir(), 'part-users-'))
afterAll(() => rmSync(root, { recursive: true, force: true }))

function put(path: string, text: string): string {
  const full = join(root, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, text)
  return full
}

const names = (text: string, file = 'a.tsx') => [...importedNames(file, text)].toSorted()

describe('importedNames', () => {
  test('a static import counts under its exported name, a type does not', () => {
    const text = `import { Bars as B, type BarsProps } from 'basalt-ui/charts'
import type { Page } from 'basalt-ui/page'
export { Card } from 'basalt-ui/ui/card'
import { Other } from 'basalt-ui-mail'`
    expect(names(text)).toEqual(['Bars', 'Card'])
  })

  test('a lazy import counts, in each form', () => {
    const text = `const A = lazy(() => import('basalt-ui/content').then((m) => ({ default: m.DocumentViewer })))
const B = lazy(() => import('basalt-ui/content').then(({ DiffView }) => ({ default: DiffView })))
const { FlowCanvas } = await import('basalt-ui/flow')
const mod = await import('basalt-ui/data')
mod.useNow()
;(await import('basalt-ui/format')).createFormat()`
    expect(names(text)).toEqual(
      ['DiffView', 'DocumentViewer', 'FlowCanvas', 'createFormat', 'useNow'].toSorted(),
    )
  })

  test('a generic arrow in a .ts file hides nothing after it', () => {
    const text = `const id = <T>(x: T) => x\nexport const load = async () => (await import('basalt-ui/data')).useNow`
    expect(names(text, 'a.ts')).toEqual(['useNow'])
  })

  test('a namespace import, an astro frontmatter and an mdx import count; a fenced one does not', () => {
    expect(
      names(`import * as ui from 'basalt-ui/page'\nconst a = <ui.Page />\nui.Section`),
    ).toEqual(['Page', 'Section'])
    expect(
      names(`---\nimport { SiteTabs } from 'basalt-ui/static'\n---\n<p>it's</p>`, 'a.astro'),
    ).toEqual(['SiteTabs'])
    const fence = '```'
    const mdx = `import { SiteForm } from 'basalt-ui/static'\n${fence}ts\nimport { Gone } from 'basalt-ui'\n${fence}\n`
    expect(names(mdx, 'a.mdx')).toEqual(['SiteForm'])
  })
})

describe('an Astro part', () => {
  test('a default import of its file counts under its name', () => {
    const text = `---\nimport SiteSearch from 'basalt-ui/astro/SiteSearch.astro'\n---\n<SiteSearch />`
    expect(names(text, 'a.astro')).toEqual(['SiteSearch'])
    const nested = `---\nimport DataTable from 'basalt-ui/astro/mdx/DataTable.astro'\n---`
    expect(names(nested, 'b.astro')).toEqual(['DataTable'])
  })
})

describe('drawGraph', () => {
  test('a bare lazy loader draws what its module draws, and the drawing file is named', () => {
    put('lazy/src/sheet.tsx', 'export function Sheet() {\n  return null\n}\n')
    put(
      'lazy/src/popup.tsx',
      "import { Sheet } from './sheet'\nexport default function Popup() {\n  return <Sheet />\n}\n",
    )
    const rail = put(
      'lazy/src/rail.tsx',
      "const Popup = chunk(() => import('./popup'))\nexport const Rail = () => <Popup />\n",
    )
    const entry = put(
      'lazy/src/index.ts',
      "export { Rail } from './rail'\nexport { Sheet } from './sheet'\n",
    )
    const sheet = drawGraph([[entry, ['Rail', 'Sheet']]]).get('Sheet')
    expect(sheet?.drawnBy).toEqual(['Rail'])
    expect(sheet?.drawnIn['Rail']).toBe(join(dirname(rail), 'popup.tsx'))
  })

  test('a bare loader of a star barrel draws what the barrel re-exports', () => {
    put('star/src/sheet.tsx', 'export function Sheet() {\n  return null\n}\n')
    put('star/src/parts/index.ts', "export * from '../sheet'\n")
    put('star/src/rail.tsx', "export const Rail = () => chunk(() => import('./parts'))\n")
    const entry = put(
      'star/src/index.ts',
      "export { Rail } from './rail'\nexport { Sheet } from './sheet'\n",
    )
    expect(drawGraph([[entry, ['Rail', 'Sheet']]]).get('Sheet')?.drawnBy).toEqual(['Rail'])
  })

  test('a part drawn only inside another part is listed under that part', () => {
    put('pkg/src/card/inner.tsx', 'export function Legend() {\n  return null\n}\n')
    put(
      'pkg/src/card/frame.tsx',
      "import { Legend } from './inner'\nexport const Frame = () => <Legend />\n",
    )
    put(
      'pkg/src/card/card.tsx',
      "import { Frame } from './frame'\nexport function ChartCard() {\n  return <Frame />\n}\n",
    )
    const entry = put(
      'pkg/src/index.ts',
      "export { ChartCard } from './card/card'\nexport { Legend } from './card/inner'\n",
    )
    const parts = drawGraph([[entry, ['ChartCard', 'Legend']]])
    expect(parts.get('Legend')?.drawnBy).toEqual(['ChartCard'])
    expect(parts.get('ChartCard')?.drawnBy).toEqual([])
    expect(parts.get('ChartCard')?.lines).toBe(4)
  })
})

describe('partUsers', () => {
  test('a missing checkout is named, a present one is scanned', () => {
    put('side/app/src/view.tsx', "import { Bars } from 'basalt-ui/charts'\n")
    const report = partUsers({
      names: ['Bars', 'Lines'],
      checkoutsDir: join(root, 'side'),
      checkouts: ['app', 'absent'],
      parts: new Map(),
    })
    expect(report.missing).toEqual(['absent'])
    expect(report.users['Bars']?.apps).toEqual(['app:src/view.tsx'])
    expect(report.users['Lines']?.apps).toEqual([])
  })
})
