import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { buildExpr12Document } from './expr12-support'
import type { Expr12Document } from './expr12-support'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const EMPTY_SPEC = { sections: [] } as FixtureSpec

let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('entity-sub', 'expr14')
})
afterAll(() => doc?.cleanup())

async function open(): Promise<LayoutPage> {
  if (!doc) throw new Error('fixture not built')
  const page = await openFixture(EMPTY_SPEC, PHONE, doc.path, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="sub-cards"] tbody tr')
  await page.settle()
  return page
}

type Sub = {
  row: { left: number; right: number }
  sub: {
    right: number
    height: number
    clientH: number
    scrollH: number
    clientW: number
    scrollW: number
    lineHeight: number
  }
  entity: { clientH: number; scrollH: number }
}

const measure = (page: LayoutPage, testid: string): Promise<Sub> =>
  page.raw.evaluate((id: string) => {
    const tr = document.querySelector(`[data-testid="${id}"] tbody tr`)!
    const sub = tr.querySelector<HTMLElement>('[data-slot="table-entity-sub"]')!
    const entity = tr.querySelector<HTMLElement>('[data-slot="table-entity"]')!
    const r = sub.getBoundingClientRect()
    const row = tr.getBoundingClientRect()
    return {
      row: { left: row.left, right: row.right },
      sub: {
        right: r.right,
        height: r.height,
        clientH: sub.clientHeight,
        scrollH: sub.scrollHeight,
        clientW: sub.clientWidth,
        scrollW: sub.scrollWidth,
        lineHeight: parseFloat(getComputedStyle(sub).lineHeight),
      },
      entity: { clientH: entity.clientHeight, scrollH: entity.scrollHeight },
    }
  }, testid)

layout('entity sub line with subLines at 390', () => {
  test('wraps whole in the fields list: several lines, none clipped, inside the row', async () => {
    const m = await measure(await open(), 'sub-fields')
    expect(m.sub.height / m.sub.lineHeight).toBeGreaterThanOrEqual(2)
    expect(m.sub.scrollH).toBeLessThanOrEqual(m.sub.clientH + 1)
    expect(m.sub.right).toBeLessThanOrEqual(m.row.right)
  })

  test('wraps whole in the cards list: the title row grows, nothing is clipped', async () => {
    const m = await measure(await open(), 'sub-cards')
    expect(m.sub.height / m.sub.lineHeight).toBeGreaterThanOrEqual(2)
    expect(m.sub.scrollH).toBeLessThanOrEqual(m.sub.clientH + 1)
    expect(m.sub.scrollW).toBeLessThanOrEqual(m.sub.clientW + 1)
    expect(m.entity.scrollH).toBeLessThanOrEqual(m.entity.clientH + 1)
    expect(m.sub.right).toBeLessThanOrEqual(m.row.right)
  })

  test('without subLines the sub keeps one truncating line', async () => {
    const m = await measure(await open(), 'sub-control')
    expect(m.sub.height).toBeLessThanOrEqual(m.sub.lineHeight + 1)
    expect(m.sub.scrollW).toBeGreaterThan(m.sub.clientW)
  })
})
