/**
 * A small mark says what it shows: `sentence` is required by the type on every one, in a cell as
 * well. One `@ts-expect-error` per bad line; tsc is the test, the runtime body only keeps bun from
 * skipping.
 */
import { describe, expect, test } from 'bun:test'
import { col } from '../../table/core/kinds'
import { Meter } from '../../ui/meter'
import { Ring } from '../../ui/progress'
import { MiniBars } from '../../core/spark/mini-bars'
import { Sparkline } from '../../core/spark/sparkline'

type Row = { runs: number[]; score: number }
const c = col<Row>()

export const ok = (): unknown[] => [
  <MiniBars key="bars" points={[1]} height={24} sentence="One run" />,
  <Sparkline key="line" points={[1]} height={24} sentence="One point" />,
  <Meter key="scale" value={1} max={2} sentence="1 of 2" />,
  <Meter key="segments" segments={[]} caption="0/0 met" sentence="No goals" />,
  <Meter key="parts" parts={[]} sentence="No runs" />,
  <Ring key="ring" value={64} sentence="Intent 64 of 100" />,
  c.spark('runs', { points: (r) => r.runs, sentence: (r) => `${r.runs.length} runs` }),
]

export const bad = (): unknown[] => [
  // @ts-expect-error mini bars without their sentence
  <MiniBars key="bars" points={[1]} height={24} />,
  // @ts-expect-error a tick strip without its sentence
  <MiniBars key="ticks" form="ticks" points={[{ tone: 'good' }]} height={24} />,
  // @ts-expect-error a sparkline without its sentence
  <Sparkline key="line" points={[1]} height={24} />,
  // @ts-expect-error a meter without its sentence
  <Meter key="scale" value={1} max={2} />,
  // @ts-expect-error a bullet bar without its sentence
  <Meter key="bullet" value={1} max={2} target={1.5} />,
  // @ts-expect-error segments without their sentence
  <Meter key="segments" segments={[]} caption="0/0 met" />,
  // @ts-expect-error parts without their sentence
  <Meter key="parts" parts={[]} />,
  // @ts-expect-error a ring without its sentence
  <Ring key="ring" value={64} />,
  // @ts-expect-error a spark column without a sentence per row
  c.spark('runs', { points: (r) => r.runs }),
  // @ts-expect-error a label is not the sentence
  <Sparkline key="label" points={[1]} height={24} label="Runs" />,
  // @ts-expect-error a tone is closed to the tone set, never a color
  <MiniBars key="color" points={[{ value: 1, tone: 'red' }]} height={24} sentence="One" />,
  // @ts-expect-error no free color on a mark
  <MiniBars key="free" points={[1]} height={24} sentence="One" color="red" />,
]

describe('every small mark requires its sentence', () => {
  test('is checked by tsc', () => {
    expect(ok).toBeFunction()
    expect(bad).toBeFunction()
  })
})
