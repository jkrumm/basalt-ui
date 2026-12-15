import { describe, expect, test } from 'bun:test'
import { STALLED, retryOnStall } from './stall'

const run = async (results: string[][]) => {
  const lines: string[] = []
  let attempts = 0
  const failures = await retryOnStall(
    '/x',
    async () => results[attempts++] ?? [],
    (line) => lines.push(line),
  )
  return { failures, attempts, lines }
}

describe('retryOnStall', () => {
  const stall = [`overflow: quality.overflow: ${STALLED} after the resize to 1440px`]

  test('runs a cell without a stall once, its failures kept', async () => {
    expect(await run([['axe: 1 violation']])).toEqual({
      failures: ['axe: 1 violation'],
      attempts: 1,
      lines: [],
    })
  })

  test('runs a stalled cell again and logs the stall', async () => {
    const { failures, attempts, lines } = await run([stall, []])
    expect({ failures, attempts }).toEqual({ failures: [], attempts: 2 })
    expect(lines[0]).toContain(`matrix-stall /x: overflow: quality.overflow: ${STALLED}`)
  })

  test('a second stall is the failure', async () => {
    const { failures, attempts } = await run([stall, stall, []])
    expect({ failures, attempts }).toEqual({ failures: stall, attempts: 2 })
  })
})
