/**
 * The sideways-scroll guard itself can fail: a touch page is `isMobile`, where `window.innerWidth`
 * grows with what overflows, so the guard has to measure against the requested viewport width.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import {
  CLOSE_BUDGET_MS,
  PHONE,
  closeLayoutSuite,
  expectNoHorizontalOverflow,
  initLayoutSuite,
  openDocument,
} from './index'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

const page = (width: number) => `<!doctype html>
<html>
  <head><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
  <body style="margin:0"><div style="width:${width}px;height:10px"></div></body>
</html>`

layout('the sideways-scroll guard on a touch page', () => {
  afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

  let coarse = false
  beforeAll(async () => {
    const probe = await openDocument(page(PHONE.width), PHONE)
    coarse = await probe.raw.evaluate(() => matchMedia('(pointer: coarse)').matches)
  }, CLOSE_BUDGET_MS)

  test('the phone viewport is a touch page', () => {
    expect(coarse).toBe(true)
  })

  test('content at the viewport width passes', async () => {
    const p = await openDocument(page(PHONE.width), PHONE)
    expectNoHorizontalOverflow(await p.horizontalOverflow(), 'exact fit', PHONE)
  })

  test('2px past the viewport width fails, and names the box', async () => {
    const p = await openDocument(page(PHONE.width + 2), PHONE)
    const overflow = await p.horizontalOverflow()
    expect(overflow.offenders.join('\n')).toContain(`width=${PHONE.width + 2}.0`)
    expect(() => expectNoHorizontalOverflow(overflow, '2px past', PHONE)).toThrow(
      /> viewport width +390/,
    )
  })
})
