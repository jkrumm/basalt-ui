/**
 * reach-cell-seam: an own cell's `render` is app code, so `primitive-bypass` keeps its meaning
 * inside it. A bar, a tick or a ring sized from the value by hand is still `html-data-marks` or
 * `svg-data-marks`; a cell part or a shipped mark is the way.
 */
import { describe, expect, it } from 'bun:test'
import { Linter } from 'eslint'

import { enabledRule } from './import-boundary.cases'
import { PRIMITIVE_BYPASS } from './primitive-bypass'

const run = (code: string): string[] =>
  new Linter()
    .verify(code, [
      {
        languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
        plugins: {
          basalt: {
            rules: { 'primitive-bypass': enabledRule('primitive-bypass', PRIMITIVE_BYPASS) },
          },
        },
        rules: { 'basalt/primitive-bypass': 'error' },
      },
    ] as never)
    .map((m) => m.messageId ?? '')

const cell = (render: string): string => `
const c = col()
export const columns = [
  c.cell('spend', {
    value: (r) => r.spend,
    text: String,
    render: ${render},
  }),
]
`

describe('lint inside a c.cell render', () => {
  it('reports a bar sized from the value by hand', () => {
    expect(run(cell('(v, r) => <div style={{ width: `${(v / r.budget) * 100}%` }} />'))).toContain(
      'html-data-marks',
    )
  })

  it('reports svg marks drawn from the value by hand (a tracker of runs)', () => {
    expect(
      run(cell('(runs) => <svg>{runs.map((run) => <rect key={run.id} height={run.ms} />)}</svg>')),
    ).toContain('svg-data-marks')
  })

  it('passes a cell drawn with the cell parts', () => {
    expect(run(cell('(v) => <CellStack text={String(v)} sub="of budget" />'))).toEqual([])
  })
})
