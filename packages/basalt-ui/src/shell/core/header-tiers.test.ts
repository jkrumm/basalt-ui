import { expect, test } from 'bun:test'
import { headerPriority } from './header-tiers'

test('the header classes hold the tier widths, the title bar 240 px more', async () => {
  const source = await Bun.file(new URL('../parts/header.tsx', import.meta.url)).text()
  // Tier 2 and 3 of header content width, then the same plus the 240 px brand zone of a title bar.
  for (const width of [860, 1040, 1100, 1280]) {
    expect(source).toContain(`@max-[${width - 0.02}px]/header:hidden`)
  }
})

test('priority: missing is 1, out of range clamps', () => {
  expect([undefined, 0, 1, 2, 3, 7, Number.NaN, 2.4].map(headerPriority)).toEqual([
    1, 1, 1, 2, 3, 3, 1, 2,
  ])
})
