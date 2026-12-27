/**
 * A label leader's two ends share an x when the leader runs straight up or down, so the engine cannot key
 * them by x and warned once per leader. The leader mark keys each end by its own name.
 */
import { expect, spyOn, test } from 'bun:test'
import { renderToString } from 'react-dom/server'
import { ServerFrameContext } from '../sizing'
import { Scatter } from './scatter'

type Pt = { id: string; x: number; y: number }
// Fourteen dots in one column: every label has to step off its own dot, so the ties draw leaders.
const COLUMN: Pt[] = Array.from({ length: 14 }, (_, i) => ({
  id: `r${i}`,
  x: 100,
  y: 50 + (i % 5) * 0.3 + Math.floor(i / 4) * 0.05,
}))

test('a crowded required Scatter logs no unique-key warning for its label leaders', () => {
  const warn = spyOn(console, 'warn').mockImplementation(() => {})
  const error = spyOn(console, 'error').mockImplementation(() => {})
  const logs: string[] = []
  try {
    renderToString(
      <ServerFrameContext.Provider value={{ width: 320, height: 240 }}>
        <Scatter
          label="Crowded"
          data={COLUMN}
          x={{ value: (d: Pt) => d.x }}
          y={{ value: (d: Pt) => d.y }}
          name={(d: Pt) => d.id}
          labelled={() => true}
          required={() => true}
          height={240}
        />
      </ServerFrameContext.Provider>,
    )
  } catch {
    // The render still throws on the `zx` scale of a required chart's ties (a separate defect, issue_12276);
    // the warning below is logged before that throw, so the assertion still reads it.
  } finally {
    for (const call of [...warn.mock.calls, ...error.mock.calls])
      logs.push(call.map(String).join(' '))
    warn.mockRestore()
    error.mockRestore()
  }
  expect(logs.filter((line) => line.includes('label-leader'))).toEqual([])
})
