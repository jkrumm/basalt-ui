import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let script = ''
beforeAll(async () => {
  const build = await Bun.build({
    entrypoints: [join(import.meta.dirname, 'meter-links-fixture.tsx')],
    target: 'browser',
    define: { 'process.env': JSON.stringify({ NODE_ENV: 'production' }) },
  })
  if (!build.success) throw new Error(build.logs.join('\n'))
  script = (await build.outputs[0]!.text()).replaceAll('</script', '<\\/script')
})

layout('linked meter parts', () => {
  test('legend links take Tab and Enter; the track and legend navigate on click', async () => {
    const page = await openDocument(
      `<!doctype html><html lang="en"><head><title>Meter</title><style>
        [data-part] { display: block; width: 100px; height: 16px }
        [data-part] span, [data-part] a { display: block; width: 100%; height: 100% }
      </style></head><body><div id="root"></div><script type="module">${script}</script></body></html>`,
      undefined,
      { pointer: 'fine' },
    )
    await page.raw.waitForSelector('[data-meter-legend] a')
    await page.raw.keyboard.press('Tab')
    expect(await page.raw.evaluate(() => document.activeElement?.textContent)).toBe('3 Running')
    await page.raw.keyboard.press('Tab')
    expect(await page.raw.evaluate(() => document.activeElement?.textContent)).toBe('2 Held')
    await page.raw.keyboard.press('Enter')
    expect(await page.raw.evaluate(() => location.hash)).toBe('#held')
    await page.raw.locator('[data-part="Running"] a').click()
    expect(await page.raw.evaluate(() => location.hash)).toBe('#running')
    expect(
      await page.raw.evaluate(() => document.activeElement?.closest('[aria-hidden="true"]')),
    ).toBeNull()
    await page.raw.getByRole('link', { name: '2 Held' }).click()
    expect(await page.raw.evaluate(() => location.hash)).toBe('#held')
  })
})
