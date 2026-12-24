/**
 * `SiteIndex` in real Chrome: beside a wide list under a mouse one preview stands level with the row and
 * covers no row, by hover and by Tab; on a phone a button opens it under the row; with no script the
 * first preview shows.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { SiteIndex, SiteIndexGroup, SiteIndexRow } from '../../src/static/site-index'
import { siteScript } from '../../src/static/site-script'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const NAMES = ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon', 'Zeta']

let scratch = ''
let css = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-index-'))
  const out = join(scratch, 'static-index.generated.css')
  const built = Bun.spawnSync(
    [
      join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss'),
      '--input',
      join(import.meta.dirname, 'fixture', 'static-index.css'),
      '--output',
      out,
    ],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (built.exitCode !== 0)
    throw new Error(`static-index: tailwind failed:\n${built.stderr.toString()}`)
  css = readFileSync(out, 'utf8')
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const row = (name: string, index: number) =>
  createElement(SiteIndexRow, {
    key: name,
    href: `/projects/${name.toLowerCase()}`,
    title: name,
    line: `One line about ${name}.`,
    fact: 'v1.2',
    child: index === 1,
    // oxlint-disable-next-line react/no-children-prop -- a .ts file
    children: createElement(
      'p',
      null,
      `${name} preview. `.repeat(20),
      createElement('a', { href: '/x' }, 'Code'),
    ),
  })

const listOf = (names: string[], markResting = false): string =>
  renderToStaticMarkup(
    createElement(SiteIndex, {
      markResting,
      // oxlint-disable-next-line react/no-children-prop -- a .ts file
      children: createElement(SiteIndexGroup, {
        label: 'Products',
        // oxlint-disable-next-line react/no-children-prop -- a .ts file
        children: names.map(row),
      }),
    }),
  )

const pictured = renderToStaticMarkup(
  createElement(SiteIndex, {
    // oxlint-disable-next-line react/no-children-prop -- a .ts file
    children: createElement(SiteIndexGroup, {
      label: 'Products',
      // oxlint-disable-next-line react/no-children-prop -- a .ts file
      children: createElement(SiteIndexRow, {
        href: '/projects/alpha',
        title: 'Alpha',
        media: createElement('img', {
          src: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='40' height='20'/>",
          alt: '',
        }),
        // oxlint-disable-next-line react/no-children-prop -- a .ts file
        children: createElement('p', null, 'Alpha preview.'),
      }),
    }),
  }),
)

const list = listOf(NAMES)
const shortList = listOf(['Alpha'])

const documentOf = (script: boolean, body: string = list): string =>
  '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
  '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-index</title>' +
  `<style>${css}</style>${script ? `<script>${siteScript({}, ['index'])}</script>` : ''}</head>` +
  `<body><main style="padding:16px">${body}</main></body></html>`

type Box = { left: number; right: number; top: number; bottom: number }

/** The previews a reader sees, and the rows' boxes. */
function state(page: LayoutPage): Promise<{
  shown: { name: string; box: Box }[]
  rows: Box[]
  view: { width: number; height: number }
}> {
  return page.raw.evaluate(() => {
    const box = (el: Element): Box => {
      const { left, right, top, bottom } = el.getBoundingClientRect()
      return { left, right, top, bottom }
    }
    return {
      shown: [...document.querySelectorAll('[data-slot=site-index-preview]')]
        .filter((el) => el.checkVisibility({ visibilityProperty: true }))
        .map((el) => ({
          name: el.closest('li')?.querySelector('a')?.textContent ?? '',
          box: box(el),
        })),
      rows: [...document.querySelectorAll('[data-slot=site-index-cell]')].map(box),
      view: { width: innerWidth, height: innerHeight },
    }
  })
}

async function expectBeside(page: LayoutPage, name: string): Promise<void> {
  await page.raw.waitForFunction((title) => {
    const shown = [...document.querySelectorAll('[data-slot=site-index-preview]')].filter((el) =>
      el.checkVisibility({ visibilityProperty: true, opacityProperty: true }),
    )
    return shown.length === 1 && shown[0]?.closest('li')?.querySelector('a')?.textContent === title
  }, name)
  const { shown, rows, view } = await state(page)
  const panel = shown[0]?.box
  if (!panel) throw new Error(name)
  expect(panel.left).toBeGreaterThanOrEqual(0)
  expect(panel.top).toBeGreaterThanOrEqual(0)
  expect(panel.right).toBeLessThanOrEqual(view.width)
  expect(panel.bottom).toBeLessThanOrEqual(view.height)
  for (const cell of rows) expect(cell.right).toBeLessThanOrEqual(panel.left)
}

layout('SiteIndex beside the list', () => {
  test('shows one preview at rest, and the hovered row’s, at 1440', async () => {
    const page = await openDocument(documentOf(true), DESKTOP_1440, { pointer: 'fine' })
    await page.settle()
    await expectBeside(page, 'Alpha')
    for (const name of ['Beta', 'Delta', 'Zeta']) {
      await page.raw.hover(`#basalt-index--projects-${name.toLowerCase()}-title`)
      await expectBeside(page, name)
    }
    await page.raw.keyboard.press('Escape')
    await expectBeside(page, 'Zeta')
  })

  test('a picture meets the preview card at top, left and right, beside and under the row', async () => {
    for (const viewport of [DESKTOP_1440, PHONE]) {
      const page = await openDocument(documentOf(false, pictured), viewport, { pointer: 'fine' })
      await page.settle()
      const toggle = page.raw.locator('[data-slot=site-index-toggle]')
      if (await toggle.isVisible())
        await page.raw.$eval('[data-slot=site-index-row]', (el) => el.setAttribute('data-open', ''))
      const { media, card } = await page.raw.evaluate(() => {
        const box = (selector: string) => {
          const el = document.querySelector<HTMLElement>(selector)!
          const { left, top } = el.getBoundingClientRect()
          const x = left + el.clientLeft
          return { left: x, right: x + el.clientWidth, top: top + el.clientTop }
        }
        return {
          media: box('[data-slot=site-index-media] img'),
          card: box('[data-slot=site-index-preview]'),
        }
      })
      expect(card.right - card.left).toBeGreaterThan(0)
      expect(Math.abs(media.top - card.top)).toBeLessThan(0.5)
      expect(Math.abs(media.left - card.left)).toBeLessThan(0.5)
      expect(Math.abs(media.right - card.right)).toBeLessThan(0.5)
    }
  })

  test('follows the Tab key, through the open preview’s link to the next row', async () => {
    const page = await openDocument(documentOf(true), DESKTOP_1440, { pointer: 'fine' })
    await page.settle()
    for (const name of ['Alpha', 'Beta', 'Gamma']) {
      await page.raw.keyboard.press('Tab')
      await expectBeside(page, name)
      await page.raw.keyboard.press('Tab')
      await expectBeside(page, name)
    }
  })

  test('keeps a preview taller than the list off what follows it', async () => {
    const page = await openDocument(
      documentOf(true, shortList) + '<p id="after">After the list</p>',
      DESKTOP_1440,
      { pointer: 'fine' },
    )
    await page.settle()
    await page.raw.waitForFunction(() => {
      const preview = document.querySelector('[data-slot=site-index-preview]')
      const after = document.querySelector('#after')
      if (!preview || !after) return false
      return after.getBoundingClientRect().top >= preview.getBoundingClientRect().bottom
    })
    await expectBeside(page, 'Alpha')
  })

  test('reserves the height of a list that renders after the script has started', async () => {
    const page = await openDocument(documentOf(true, '<div id="host"></div>'), DESKTOP_1440, {
      pointer: 'fine',
    })
    await page.settle()
    await page.raw.evaluate((html) => {
      const host = document.querySelector('#host')
      if (host) host.innerHTML = `${html}<p id="after">After the list</p>`
    }, shortList)
    await page.raw.waitForFunction(() => {
      const preview = document.querySelector('[data-slot=site-index-preview]')
      const after = document.querySelector('#after')
      if (!preview || !after) return false
      return after.getBoundingClientRect().top >= preview.getBoundingClientRect().bottom
    })
  })

  test('shows the first preview under its row, in flow, with no script', async () => {
    const page = await openDocument(documentOf(false), DESKTOP_1440, { pointer: 'fine' })
    await page.settle()
    const { shown, rows } = await state(page)
    expect(shown.map((panel) => panel.name)).toEqual(['Alpha'])
    expect(shown[0]?.box.top).toBeGreaterThanOrEqual(rows[0]?.bottom ?? Infinity)
    expect(shown[0]?.box.bottom).toBeLessThanOrEqual(rows[1]?.top ?? 0)
    expect(await page.raw.isVisible('[data-slot=site-index-toggle]')).toBe(false)
  })
})

layout('SiteIndex with markResting', () => {
  const active = (page: LayoutPage) =>
    page.raw.evaluate(() =>
      Array.from(
        document.querySelectorAll('[data-active] > [data-slot=site-index-cell] a'),
        (a) => a.textContent,
      ),
    )

  test('marks and highlights the resting row once the list is in view, and follows the hover', async () => {
    const below = '<div style="height:150vh"></div>' + listOf(NAMES, true)
    const page = await openDocument(documentOf(true, below), DESKTOP_1440, { pointer: 'fine' })
    await page.settle()
    expect(await active(page)).toEqual([])
    await page.raw.evaluate(() =>
      document.querySelector('[data-slot=site-index]')?.scrollIntoView(),
    )
    await page.raw.waitForSelector('[data-active]')
    expect(await active(page)).toEqual(['Alpha'])
    await page.raw.hover('#basalt-index--projects-beta-title')
    await expectBeside(page, 'Beta')
    expect(await active(page)).toEqual(['Beta'])
  })

  test('marks no later row when the first has no preview', async () => {
    const bare = listOf(NAMES, true).replace(
      /<div id="basalt-index--projects-alpha"[\s\S]*?<\/div>/,
      '',
    )
    const page = await openDocument(documentOf(true, bare), DESKTOP_1440, { pointer: 'fine' })
    await page.settle()
    expect(await active(page)).toEqual([])
  })

  test('marks nothing where no preview stands beside the list', async () => {
    const page = await openDocument(documentOf(true, listOf(NAMES, true)), PHONE)
    await page.settle()
    expect(await active(page)).toEqual([])
  })
})

layout('SiteIndex on a phone', () => {
  test('opens and closes a preview under its row by a 44px button', async () => {
    const page = await openDocument(documentOf(true), PHONE)
    await page.settle()
    expect((await state(page)).shown).toEqual([])
    const button = page.raw.getByRole('button', { name: 'Beta' })
    const size = await button.boundingBox()
    expect(size?.width).toBeGreaterThanOrEqual(44)
    expect(size?.height).toBeGreaterThanOrEqual(44)
    await button.tap()
    expect(await button.getAttribute('aria-expanded')).toBe('true')
    const open = await state(page)
    expect(open.shown.map((panel) => panel.name)).toEqual(['Beta'])
    expect(open.shown[0]?.box.top).toBeGreaterThanOrEqual(open.rows[1]?.bottom ?? Infinity)
    expect(await page.raw.evaluate(() => document.documentElement.scrollWidth)).toBe(PHONE.width)
    await button.tap()
    expect(await button.getAttribute('aria-expanded')).toBe('false')
    expect((await state(page)).shown).toEqual([])
  })

  test('shows the first preview with no script', async () => {
    const page = await openDocument(documentOf(false), PHONE)
    await page.settle()
    expect((await state(page)).shown.map((panel) => panel.name)).toEqual(['Alpha'])
  })
})
