/**
 * Expression cycle 15 (`v3-expr-15-kit-fixes` 4): a StatCell empty cause wraps inside its cell at 390 rather
 * than ellipsising (n73 .41, 'Nothing is waiting. Add on...'). Fixture: `../layout/fixture/kit-expr15-empty-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import { PHONE } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const STORY = 'kit-expr15-empty'

async function open(): Promise<LayoutPage> {
  const page = await openStory(STORY, PHONE, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="ex-strip"] [data-phase="empty"]')
  await page.settle()
  return page
}

describe('a StatCell empty cause wraps at 390', () => {
  test('the cause is whole: two lines tall, not clipped, no ellipsis', async () => {
    const page = await open()
    const m = await page.raw.evaluate(() => {
      const cell = document.querySelector('[data-testid="ex-strip"] [data-phase="empty"]')!
      const cause = [...cell.querySelectorAll('p')].find(
        (p) => p.textContent === 'Nothing is waiting. Add one to start.',
      )!
      const style = getComputedStyle(cause)
      return {
        height: cause.getBoundingClientRect().height,
        scrollWidth: cause.scrollWidth,
        clientWidth: cause.clientWidth,
        textOverflow: style.textOverflow,
      }
    })
    expect(m.height).toBeGreaterThanOrEqual(30)
    expect(m.scrollWidth).toBeLessThanOrEqual(m.clientWidth + 1)
    expect(m.textOverflow).not.toBe('ellipsis')
  })
})
