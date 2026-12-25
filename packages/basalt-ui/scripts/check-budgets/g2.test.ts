/** The G2 budgets (v3-freeze-g2): the seeded rows of page, shell, content and router. */
import { describe, expect, test } from 'bun:test'
import type { AreaModule } from './lib'

describe('G2 area files', () => {
  test.each(['page', 'shell', 'content', 'router'] as const)(
    '%s exports seeded rows',
    async (name) => {
      const area = (await import(`./areas/${name}`)) as AreaModule
      expect(area.rows.length).toBeGreaterThan(0)
      for (const row of area.rows) expect(row.ceiling).toBeGreaterThan(0)
    },
  )
})
