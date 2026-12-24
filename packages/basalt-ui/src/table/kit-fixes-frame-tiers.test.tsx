import { describe, expect, test } from 'bun:test'
import { col } from './core/kinds'
import { planTable } from './core/plan'

type Row = {
  name: string
  team: string
  site: string
  unit: string
  desk: string
  tier: string
  total: number
}

const c = col<Row>()
const columns = [
  c.entity('name'),
  c.text('team', { priority: 3 }),
  c.text('site'),
  c.text('unit'),
  c.text('desk'),
  c.text('tier'),
  c.money('total', { currency: 'EUR' }),
]

describe('frame tiers', () => {
  test('a short text column counts alike before and after its rows load', () => {
    const before = planTable(columns, {})
    const after = planTable(columns, {
      contentCh: { team: 4, site: 4, unit: 4, desk: 4, tier: 4 },
    })
    expect(before.fullAt).toBe(after.fullAt)
    expect(before.reducedFrom).toBe(after.reducedFrom)
  })
})
