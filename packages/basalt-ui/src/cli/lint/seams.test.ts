/**
 * The seam counter (rc-escapes). `test/fixtures/seams/every-seam.tsx` holds one use of every seam
 * the contract names: the expected list here is written out, so a kind dropped from `SEAMS` or a
 * detector dropped from the plugin fails. The other cases are what is not a seam.
 */
import { afterEach, describe, expect, it } from 'bun:test'
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { countSeams, SEAMS } from './seams'
import type { SeamKind } from './seams'

const OXLINT = fileURLToPath(new URL('../../../../../node_modules/.bin/oxlint', import.meta.url))
const EVERY = fileURLToPath(new URL('../../../test/fixtures/seams/every-seam.tsx', import.meta.url))

const NAMED: readonly SeamKind[] = [
  'cell',
  'control-kind',
  'custom-field',
  'custom-marks',
  'custom-series',
  'filter-slot',
  'form-control',
  'frame-body',
  'frame-region',
  'hand-frame',
  'shell-custom',
  'tree-row',
]

const dirs: string[] = []
afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true })
})

function install(): string {
  const dir = mkdtempSync(join(tmpdir(), 'basalt-seams-test-'))
  dirs.push(dir)
  mkdirSync(join(dir, 'node_modules/.bin'), { recursive: true })
  symlinkSync(OXLINT, join(dir, 'node_modules/.bin/oxlint'))
  return dir
}

/** The kinds counted in one source, sorted. */
function kinds(source: string): SeamKind[] {
  const dir = install()
  mkdirSync(dirname(join(dir, 'src/a.tsx')), { recursive: true })
  writeFileSync(join(dir, 'src/a.tsx'), source)
  return countSeams({ root: dir, manifest: null, roots: [['src', 'app']] }, ['src/a.tsx'])
    .map((use) => use.kind)
    .toSorted()
}

describe('countSeams', () => {
  it('sees every seam the contract names, once each', () => {
    const dir = install()
    mkdirSync(join(dir, 'src'))
    copyFileSync(EVERY, join(dir, 'src/every-seam.tsx'))
    const uses = countSeams({ root: dir, manifest: null, roots: [['src', 'app']] }, [
      'src/every-seam.tsx',
    ])
    expect(uses.map((use) => use.kind).toSorted()).toEqual([...NAMED])
    expect(Object.keys(SEAMS).toSorted()).toEqual([...NAMED])
    expect(new Set(uses.map((use) => use.file))).toEqual(new Set(['src/every-seam.tsx']))
  })

  it('counts by what is called: aliases, hoisted functions and destructured cells', () => {
    const source = `
import { col as columns } from 'basalt-ui/table'
import { CartesianChart as Chart } from 'basalt-ui/charts'
import { filterSlot as slots } from 'basalt-ui/controls'
const c = columns<Row>()
const alias = c
export const a = [c.cell('a', {}), alias.cell('b', {}), columns<Row>().cell('c', {})]
const { cell } = columns<Row>()
export const d = cell('d', {})
export const e = later.cell('e', {})
const later = c
export const f = <Chart marks={hoisted} />
export const g = <Chart {...(on && { marks: hoisted })} />
const shared = { marks: hoisted }
const nested = { ...shared }
export const i = <Chart {...nested} />
export const j = <Chart {...(off ? {} : { marks: hoisted })} />
export const k = <Chart {...(on ? { marks: hoisted } : { marks: undefined })} />
const picked = on ? { marks: hoisted } : {}
export const l = <Chart {...picked} />
export const m = <Chart {...(picked ?? {})} />
export const n = <Chart {...({ marks: hoisted } || other)} />
function helper() { return { marks: hoisted } }
export const o = <Chart {...helper()} />
const memo = useMemo(() => ({ marks: hoisted }), [])
export const p = <Chart {...memo} />
const named = useMemo(helper, [])
export const r = <Chart {...named} />
const build = useCallback(() => ({ marks: hoisted }), [])
export const s2 = <Chart {...build()} />
function loops() { return { ...loops() } }
export const q = <Chart {...loops()} />
function A() { const props = { marks: hoisted }; return <Chart {...props} /> }
function B() { const props = {}; return <Chart {...props} /> }
export const h = slots.custom(handle, 'H', render)
export const s = { mark: 'custom' as const, key: 's' }
`
    expect(kinds(source)).toEqual([
      'cell',
      'cell',
      'cell',
      'cell',
      'cell',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-marks',
      'custom-series',
      'filter-slot',
    ])
  })

  it('reads no seam from another object, a comparison, a string or a comment', () => {
    const source = `
import { field } from 'basalt-ui/router'
import { tableCodec } from 'basalt-ui/table'
const table = { cell: (id: string) => id }
export const a = [table.cell('a'), other.custom(1), chart.custom, 'filterSlot.custom(x)']
// c.cell('b') in a comment
export const b = series.mark === 'custom'
export const c = field.composite(tableCodec(schema))
export const d = { kind: 'custom', id: 'a-range' }
export const e = <Calendar marks={marks} />
export const f = <CartesianChart marks={undefined} />
`
    expect(kinds(source)).toEqual([])
  })

  it('counts a frame slot that draws own content, and no slot with one basalt part or nothing', () => {
    const source = `
import { DataPanel, StatCard } from 'basalt-ui/cards'
import { ChartCard, Lines, Sparkline } from 'basalt-ui/charts'
import { DataTable } from 'basalt-ui/table'
import { OwnList } from './own'
export const free = [
  <DataPanel body={() => <DataTable table={t} />} />,
  <DataPanel body={() => (rows.length === 0 ? null : <DataTable table={t} />)} />,
  <DataPanel body={() => on && <DataTable table={t}></DataTable>} />,
  <StatCard chart={(box) => <Sparkline points={p} height={box.height} />} />,
  <ChartCard chart={() => { if (!on) return null; return <Lines series={s} /> }} />,
  <ChartCard panes={[{ chart: () => <Lines series={s} /> }]} />,
  <DataPanel body={() => <DataTable table={t} />} pane={{ title: 'P', chart: () => <Lines series={s} /> }} />,
]
export const own = [
  <DataPanel body={() => <OwnList />} />,
  <DataPanel body={renderBody} />,
  <DataPanel body={() => <DataTable table={t}><span /></DataTable>} />,
  <ChartCard chart={() => { if (!on) return null; return <svg /> }} />,
  <ChartCard panes={[{ chart: () => <svg /> }, { chart: () => <Lines series={s} /> }]} />,
]
export const regions = [
  <DataPanel body={() => null} pane={{ title: 'P', chart: () => <svg /> }} />,
  <DataPanel body={() => null} pane={pane} />,
  <StatCard chart={() => <div />} />,
]
const drawn = { chart: () => <svg /> }
export const either = [
  <DataPanel {...(wide ? { body: () => <OwnList /> } : { body: () => <DataTable table={t} /> })} />,
  <DataPanel body={() => null} pane={{ title: 'P', ...drawn }} />,
]
`
    expect(kinds(source)).toEqual([
      ...Array<SeamKind>(6).fill('frame-body'),
      ...Array<SeamKind>(4).fill('frame-region'),
    ])
  })

  it('counts each declared control kind and each control a form registers', () => {
    const source = `
import { defineControlKind as kindOf } from 'basalt-ui/controls'
import { createAppForm } from 'basalt-ui/form'
export const a = kindOf({ id: 'a', render })
export const b = createAppForm({ controls: { Rating, Swatch } })
const controls = { Stars }
export const c = createAppForm({ controls })
export const d = createAppForm({ controls: shared })
export const e = defineKind({ id: 'e', render })
export const f = createAppForm({ controls: { ...base, Rating } })
export const g = createAppForm(options)
export const h = createAppForm({ controls: {} })
export const i = createAppForm({ ...baseOptions })
`
    expect(kinds(source)).toEqual([
      'control-kind',
      'form-control',
      'form-control',
      'form-control',
      'form-control',
      'form-control',
      'form-control',
      'form-control',
      'form-control',
    ])
  })

  it('counts each own function of a Tree row, and none for a Tree without one', () => {
    const source = `
import { Tree as FileTree } from 'basalt-ui/ui/tree'
export const a = <FileTree items={i} icon={(f) => Folder} badge={(f) => ({ count: 1 })} trailing={(f) => <span />} />
export const b = <FileTree items={i} icon={undefined} />
`
    expect(kinds(source)).toEqual(['tree-row', 'tree-row', 'tree-row'])
  })

  it('is not silenced by a disable comment', () => {
    const source = `/* oxlint-disable */
const c = col<Row>()
// oxlint-disable-next-line
export const a = c.cell('a', {})
`
    expect(kinds(source)).toEqual(['cell'])
  })
})
