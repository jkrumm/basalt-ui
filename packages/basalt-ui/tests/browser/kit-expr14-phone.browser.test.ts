/**
 * Expression cycle 14, the phone row's mono id (`v3-expr-14-kit-fixes` 7e, n61): at 390 a mono entity's id is a
 * muted value under the row's title, set in the mono face, with no header label of its own. Fixture:
 * `../layout/fixture/kit-expr14-phone-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import { PHONE } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const STORY = 'kit-expr14-phone'

type Card = {
  idTop: number
  titleTop: number
  idLabelText: string
  idMono: boolean
  idUnderTitle: boolean
}

const card = (): Promise<Card> =>
  openStory(STORY, PHONE, 'reduce', 'fine').then(async (page: LayoutPage) => {
    await page.raw.waitForSelector('[data-testid="k14-phone"] tbody tr')
    await page.settle()
    return page.raw.evaluate(() => {
      const row = document.querySelector('[data-testid="k14-phone"] tbody [data-slot="table-row"]')!
      const title = row.querySelector<HTMLElement>('[data-identity]')!
      const id = row.querySelector<HTMLElement>('[data-slot="table-cell"][data-label="Id"]')!
      const name = id.querySelector<HTMLElement>('[data-slot="table-entity-name"]')!
      const titleBox = title.getBoundingClientRect()
      const idBox = id.getBoundingClientRect()
      return {
        idTop: idBox.top + idBox.height / 2,
        titleTop: titleBox.top + titleBox.height / 2,
        idLabelText: getComputedStyle(id, '::before').content,
        idMono: getComputedStyle(name).fontFamily.includes('Mono'),
        idUnderTitle: idBox.top >= titleBox.bottom - 1,
      }
    })
  })

describe('a phone row shows a mono entity id under its title, in mono', () => {
  test('the id sits on the muted line under the title', async () => {
    const c = await card()
    expect(c.idUnderTitle).toBe(true)
  })

  test('the id is set in the mono face', async () => {
    const c = await card()
    expect(c.idMono).toBe(true)
  })

  test('the id draws no "Id:" label of its own', async () => {
    const c = await card()
    expect(c.idLabelText === 'none' || c.idLabelText === 'normal').toBe(true)
  })
})
