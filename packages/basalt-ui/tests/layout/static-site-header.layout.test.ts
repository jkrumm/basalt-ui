/**
 * The site header's menus in real Chrome: a panel opens under its item on click, hover and focus,
 * closes on Escape and when the pointer leaves, the arrow keys walk the items, and below the `wide`
 * size the same data is one full-height sheet of sections. With no script (JavaScript off) click and
 * Enter still open a panel. A jsdom run cannot see this: it needs the compiled sheet and the popover top layer.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Fragment, createElement } from 'react'
import { renderToString } from 'react-dom/server'
import { SiteHeader } from '../../src/static/site-header'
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
import { Parts } from './fixture/static-site-header-parts'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const REPO_ROOT = join(import.meta.dirname, '..', '..', '..', '..')
const axeSource = await Bun.file(
  new URL('../../../../node_modules/axe-core/axe.min.js', import.meta.url).pathname,
).text()

let scratch = ''
let withScript = ''
let withoutScript = ''
/** The product site's whole frame: announcement, action, featured entry and footer. */
let full = ''

beforeAll(() => {
  if (!ready) return
  scratch = mkdtempSync(join(tmpdir(), 'static-site-header-'))
  const cssOut = join(scratch, 'static-site-header.generated.css')
  const cli = join(REPO_ROOT, 'node_modules', '.bin', 'tailwindcss')
  const css = Bun.spawnSync(
    [cli, '--input', join(FIXTURE_DIR, 'static-site-header.css'), '--output', cssOut],
    { cwd: REPO_ROOT, stdout: 'pipe', stderr: 'pipe' },
  )
  if (css.exitCode !== 0) {
    throw new Error(`static-site-header: tailwind failed:\n${css.stderr.toString()}`)
  }
  const html = renderToString(createElement(Parts, {}))
  const head = (script: string): string =>
    '<!doctype html><html lang="en"><head><meta charset="utf-8" />' +
    '<meta name="viewport" content="width=device-width, initial-scale=1" /><title>static-site-header</title>' +
    `<style>${readFileSync(cssOut, 'utf8')}</style>${script}</head>`
  withScript = `${head(`<script>${siteScript()}</script>`)}<body>${html}</body></html>`
  withoutScript = `${head('')}<body>${html}</body></html>`
  full = `${head(`<script>${siteScript()}</script>`)}<body>${renderToString(createElement(Parts, { full: true }))}</body></html>`
})

afterAll(() => {
  if (scratch) rmSync(scratch, { recursive: true, force: true })
})

const DESKTOP = { pointer: 'fine' } as const
const MOTION = { pointer: 'fine', reducedMotion: 'no-preference' } as const

const trigger = (name: string): string => `button[data-basalt-top]:has-text("${name}")`

/** The page as a browser with no interest invokers gets it. */
const noInvokers = (): string =>
  withScript
    .replace(/ interestfor="[^"]*"/g, '')
    .replace('<script>', '<script>delete HTMLButtonElement.prototype.interestForElement;')

/** The ids of the panels that are open, by their index in the bar. */
const open = (page: LayoutPage): Promise<string[]> =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-slot="site-menu-panel"]')]
      .filter((p) => p.matches(':popover-open'))
      .map((p) => p.id),
  )

/** Waits out the intent delay and the enter transition. */
const waitOpen = async (page: LayoutPage, id: string): Promise<void> => {
  await page.raw.waitForFunction(
    (target) => document.getElementById(target)?.matches(':popover-open') === true,
    id,
  )
}

/** Every transition on the panel over, so a leaving one is read at its end. */
const finishedOn = (page: LayoutPage, id: string): Promise<void> =>
  page.raw.locator(`#${id}`).evaluate(async (node) => {
    // A retargeted transition is cancelled and replaced, so ask again until none runs.
    for (;;) {
      const running = node.getAnimations({ subtree: true })
      if (running.length === 0) return
      await Promise.allSettled(running.map((a) => a.finished))
    }
  })

type AxeViolation = { id: string; impact: string; nodes: { target: string[] }[] }

async function axeSerious(page: LayoutPage): Promise<string[]> {
  await page.raw.addScriptTag({ content: axeSource })
  const violations = await page.raw.evaluate(async () => {
    const axe = (
      window as unknown as {
        axe: { run: (c: Document, o: object) => Promise<{ violations: unknown[] }> }
      }
    ).axe
    const result = await axe.run(document, {
      runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'] },
    })
    return result.violations
  })
  return (violations as AxeViolation[])
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map((v) => `${v.impact} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(' | ')}`)
}

layout('site header menus', () => {
  test('the skip link is the first tab stop, shows while focused and moves to a main with no id', async () => {
    const html = withScript.replace('</body>', '<main><a href="#in">in main</a></main></body>')
    const page = await openDocument(html, DESKTOP_1440, DESKTOP)
    await page.settle()
    const skip = page.raw.locator('[data-basalt-skip]')
    expect((await skip.boundingBox())?.width).toBeLessThanOrEqual(1)
    await page.raw.keyboard.press('Tab')
    expect(await skip.evaluate((el) => el === document.activeElement)).toBe(true)
    expect((await skip.boundingBox())?.width).toBeGreaterThan(40)
    await page.raw.keyboard.press('Enter')
    await page.raw.keyboard.press('Tab')
    expect(await page.raw.evaluate(() => document.activeElement?.textContent)).toBe('in main')
  })

  test('a click opens the panel under its item, inside the screen, and Escape closes it', async () => {
    const page = await openDocument(withScript, DESKTOP_1440, DESKTOP)
    await page.settle()
    await page.raw.click(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    expect(await open(page)).toEqual(['basalt-site-menu-p1'])
    const boxes = await page.raw.evaluate(() => {
      const t = document.querySelector('button[data-basalt-top]')?.getBoundingClientRect()
      const p = document.getElementById('basalt-site-menu-p1')?.getBoundingClientRect()
      return t && p ? { tl: t.left, tb: t.bottom, pl: p.left, pt: p.top, pr: p.right } : null
    })
    expect(boxes).not.toBeNull()
    if (!boxes) return
    expect(Math.abs(boxes.pl - boxes.tl)).toBeLessThan(2)
    expect(boxes.pt).toBeGreaterThanOrEqual(boxes.tb)
    expect(boxes.pt - boxes.tb).toBeLessThan(16)
    expect(boxes.pr).toBeLessThanOrEqual(page.viewport.width)
    const tiles = await page.raw.$$eval('#basalt-site-menu-p1 a', (a) =>
      a.map((el) => el.getBoundingClientRect().width),
    )
    expect(tiles).toHaveLength(3)
    await page.raw.keyboard.press('Escape')
    await page.raw.waitForFunction(
      () => !document.getElementById('basalt-site-menu-p1')?.matches(':popover-open'),
    )
    expect(await open(page)).toEqual([])
  })

  test('hovering an item opens its panel after a short delay; moving to the next swaps them; leaving closes', async () => {
    const page = await openDocument(withScript, DESKTOP_1440, MOTION)
    await page.settle()
    await page.raw.hover(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    await page.raw.hover(trigger('Resources'))
    await waitOpen(page, 'basalt-site-menu-p2')
    expect(await open(page)).toEqual(['basalt-site-menu-p2'])
    await page.raw.mouse.move(1300, 600)
    await page.raw.waitForFunction(
      () => document.querySelectorAll('[data-slot="site-menu-panel"]:popover-open').length === 0,
    )
  })

  test('the pointer can travel from the item into its panel without closing it', async () => {
    const page = await openDocument(withScript, DESKTOP_1440, MOTION)
    await page.settle()
    await page.raw.hover(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    await page.raw.hover('#basalt-site-menu-p1 a')
    await page.raw.waitForTimeout(500)
    expect(await open(page)).toEqual(['basalt-site-menu-p1'])
  })

  test('the arrow keys, Home and End walk the top items; Down enters the panel', async () => {
    const page = await openDocument(withScript, DESKTOP_1440, DESKTOP)
    await page.settle()
    const focused = (): Promise<string> =>
      page.raw.evaluate(() => document.activeElement?.textContent?.trim() ?? '')
    await page.raw.focus('a[data-basalt-top]')
    expect(await focused()).toBe('Docs')
    await page.raw.keyboard.press('ArrowRight')
    expect(await focused()).toBe('Product')
    await page.raw.keyboard.press('ArrowRight')
    expect(await focused()).toBe('Resources')
    await page.raw.keyboard.press('End')
    expect(await focused()).toBe('About')
    await page.raw.keyboard.press('ArrowRight')
    expect(await focused()).toBe('Docs')
    await page.raw.keyboard.press('ArrowLeft')
    expect(await focused()).toBe('About')
    await page.raw.keyboard.press('Home')
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.keyboard.press('ArrowDown')
    await waitOpen(page, 'basalt-site-menu-p1')
    expect(await focused()).toContain('Charts')
  })

  test('a same-page link in a desktop panel or the phone sheet closes the menu it sits in', async () => {
    // the fixture's links go to other pages; a same-page anchor is the case under test
    const toSamePage = (page: LayoutPage, selector: string): Promise<void> =>
      page.raw.evaluate((sel) => {
        document.querySelector('main')!.id = 'top'
        document.querySelector(sel)!.setAttribute('href', '#top')
      }, selector)
    const closed = (page: LayoutPage): Promise<boolean> =>
      page.raw.evaluate(() => document.querySelectorAll('[popover]:popover-open').length === 0)

    const desktop = await openDocument(withScript, DESKTOP_1440, DESKTOP)
    await desktop.settle()
    await toSamePage(desktop, '#basalt-site-menu-p1 a[href="/charts"]')
    await desktop.raw.click(trigger('Product'))
    await waitOpen(desktop, 'basalt-site-menu-p1')
    await desktop.raw.click('#basalt-site-menu-p1 a[href="#top"]')
    await desktop.raw.waitForFunction(
      () => document.querySelectorAll('[popover]:popover-open').length === 0,
    )
    expect(await closed(desktop)).toBe(true)

    const phone = await openDocument(withScript, PHONE, { pointer: 'coarse' })
    await phone.settle()
    await toSamePage(phone, '#basalt-site-menu a[href="/charts"]')
    await phone.raw.click('button[aria-label="Menu"]')
    await phone.raw.waitForFunction(
      () => document.getElementById('basalt-site-menu')?.matches(':popover-open') === true,
    )
    await phone.raw.click('#basalt-site-menu summary:has-text("Product")')
    await phone.raw.click('#basalt-site-menu a[href="#top"]')
    await phone.raw.waitForFunction(
      () => document.querySelectorAll('[popover]:popover-open').length === 0,
    )
    expect(await closed(phone)).toBe(true)
  })

  test("with a panel open the arrow key opens the next item's panel", async () => {
    const page = await openDocument(withScript, DESKTOP_1440, DESKTOP)
    await page.settle()
    await page.raw.click(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    await page.raw.focus(trigger('Product'))
    await page.raw.keyboard.press('ArrowRight')
    await waitOpen(page, 'basalt-site-menu-p2')
    expect(await open(page)).toEqual(['basalt-site-menu-p2'])
  })

  test('an Escape inside the hover delay keeps the panel closed, with and without invokers', async () => {
    for (const html of [withScript, noInvokers()]) {
      const page = await openDocument(html, DESKTOP_1440, DESKTOP)
      await page.settle()
      // a long native delay keeps the Escape inside it on a slow runner
      await page.raw.locator(trigger('Product')).evaluate((button) => {
        button.style.setProperty('interest-delay-start', '1s')
      })
      await page.raw.click(trigger('Product'))
      await waitOpen(page, 'basalt-site-menu-p1')
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForTimeout(1300)
      expect(await open(page)).toEqual([])
    }
  })

  test('where the browser has no interest invokers the head script supplies hover', async () => {
    const page = await openDocument(noInvokers(), DESKTOP_1440, MOTION)
    await page.settle()
    expect(await page.raw.evaluate(() => 'interestForElement' in HTMLButtonElement.prototype)).toBe(
      false,
    )
    await page.raw.hover(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    await page.raw.hover('#basalt-site-menu-p1 a')
    await page.raw.waitForTimeout(400)
    expect(await open(page)).toEqual(['basalt-site-menu-p1'])
    await page.raw.hover(trigger('Resources'))
    await waitOpen(page, 'basalt-site-menu-p2')
    expect(await open(page)).toEqual(['basalt-site-menu-p2'])
    await page.raw.mouse.move(1300, 600)
    await page.raw.waitForFunction(
      () => document.querySelectorAll('[data-slot="site-menu-panel"]:popover-open').length === 0,
    )
  })

  test('a panel that closes as another opens leaves toward it', async () => {
    const page = await openDocument(withScript, DESKTOP_1440, MOTION)
    await page.settle()
    const leaving = (id: string): Promise<string> =>
      page.raw.evaluate(
        (target) => getComputedStyle(document.getElementById(target)!).translate,
        id,
      )
    await page.raw.click(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    await page.raw.click(trigger('Resources'))
    await waitOpen(page, 'basalt-site-menu-p2')
    await finishedOn(page, 'basalt-site-menu-p1')
    expect(parseFloat(await leaving('basalt-site-menu-p1'))).toBeLessThan(0)
    await page.raw.click(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    await finishedOn(page, 'basalt-site-menu-p2')
    expect(parseFloat(await leaving('basalt-site-menu-p2'))).toBeGreaterThan(0)
  })

  test('in a right-to-left page the panel opens under its item and stays on screen', async () => {
    const html = withScript.replace('<html lang="en">', '<html lang="ar" dir="rtl">')
    const page = await openDocument(html, DESKTOP_1440, DESKTOP)
    await page.settle()
    await page.raw.click(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    const box = await page.raw.evaluate(() => {
      const t = document.querySelector('button[data-basalt-top]')?.getBoundingClientRect()
      const p = document.getElementById('basalt-site-menu-p1')?.getBoundingClientRect()
      return t && p ? { tr: t.right, tb: t.bottom, pr: p.right, pl: p.left, pt: p.top } : null
    })
    expect(box).not.toBeNull()
    if (!box) return
    expect(Math.abs(box.pr - box.tr)).toBeLessThan(2)
    expect(box.pl).toBeGreaterThanOrEqual(0)
    expect(box.pt - box.tb).toBeLessThan(16)
  })

  test('with no script a click and Enter open a panel and Escape closes it', async () => {
    const page = await openDocument(withoutScript, DESKTOP_1440, DESKTOP)
    await page.settle()
    // With no script nothing can refuse the browser's pending hover, so an Escape that beats it is
    // undone: let the delay run out first.
    await page.raw.evaluate(() => {
      document.addEventListener('interest', () => (document.title = 'interest'), true)
    })
    await page.raw.click(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    await page.raw.waitForFunction(() => document.title === 'interest')
    await page.raw.keyboard.press('Escape')
    await page.raw.focus(trigger('Resources'))
    await page.raw.keyboard.press('Enter')
    await waitOpen(page, 'basalt-site-menu-p2')
    expect(await open(page)).toEqual(['basalt-site-menu-p2'])
  })

  test('the header with a panel open has no serious axe violation', async () => {
    const page = await openDocument(withScript, DESKTOP_1440, DESKTOP)
    await page.settle()
    await page.raw.click(trigger('Product'))
    await waitOpen(page, 'basalt-site-menu-p1')
    expect(await axeSerious(page)).toEqual([])
  })

  test('below the wide size one button opens a full-height sheet with a disclosure per menu', async () => {
    const page = await openDocument(withoutScript, PHONE, { pointer: 'coarse' })
    await page.settle()
    expect(
      await page.raw.isVisible(
        '[data-slot="site-header"] nav[aria-label="Main"] button[data-basalt-top]',
      ),
    ).toBe(false)
    await page.raw.click('button[aria-label="Menu"]')
    await page.raw.waitForFunction(
      () => document.getElementById('basalt-site-menu')?.matches(':popover-open') === true,
    )
    const sheet = await page.raw.evaluate(() => {
      const s = document.getElementById('basalt-site-menu')?.getBoundingClientRect()
      const groups = [...document.querySelectorAll('#basalt-site-menu ul[aria-labelledby]')].map(
        (g) => g.getAttribute('aria-labelledby'),
      )
      const names = [...document.querySelectorAll('#basalt-site-menu [id]')].map((e) =>
        e.textContent?.trim(),
      )
      return s
        ? { top: s.top, height: s.height, vh: innerHeight, groups: groups.length, names }
        : null
    })
    expect(sheet).not.toBeNull()
    if (!sheet) return
    expect(sheet.top).toBe(56)
    expect(Math.abs(sheet.top + sheet.height - sheet.vh)).toBeLessThan(1)
    expect(sheet.groups).toBe(3)
    expect(sheet.names).toEqual(
      expect.arrayContaining(['Product', 'Resources', 'Learn', 'Project']),
    )
    expect(await axeSerious(page)).toEqual([])
  })

  test('a header with only links keeps its short sheet', async () => {
    const html = withScript.replace(
      /<body>[\s\S]*<\/body>/,
      () => `<body>${renderToString(createElement(Parts, { menus: false }))}</body>`,
    )
    const page = await openDocument(html, PHONE, { pointer: 'coarse' })
    await page.settle()
    await page.raw.click('button[aria-label="Menu"]')
    await page.raw.waitForFunction(
      () => document.getElementById('basalt-site-menu')?.matches(':popover-open') === true,
    )
    const height = await page.raw.evaluate(
      () => document.getElementById('basalt-site-menu')?.getBoundingClientRect().height ?? 0,
    )
    expect(height).toBeLessThan(400)
  })

  test('at 360 with a coarse pointer every phone action shows its whole label', async () => {
    const NOWRAP = { whiteSpace: 'nowrap' } as const
    const html = withScript.replace(
      /<body>[\s\S]*<\/body>/,
      () =>
        `<body>${renderToString(
          createElement(SiteHeader, {
            brand: createElement('a', { href: '/' }, 'Basalt'),
            links: [{ href: '/docs', label: 'Docs' }],
            navLabel: 'Main',
            menuLabel: 'Menu',
            skipLabel: 'Skip to content',
            actions: createElement(
              Fragment,
              null,
              createElement('a', { href: '/start', style: NOWRAP }, 'Start planning a chart'),
              createElement('button', { type: 'button', style: NOWRAP }, 'Search the docs'),
              createElement('button', { type: 'button', style: NOWRAP }, 'Switch theme'),
            ),
          }),
        )}</body>`,
    )
    const page = await openDocument(html, { ...PHONE, width: 360 }, { pointer: 'coarse' })
    await page.settle()
    await page.raw.click('button[aria-label="Menu"]')
    await page.raw.waitForFunction(
      () => document.getElementById('basalt-site-menu')?.matches(':popover-open') === true,
    )
    const actions = await page.raw.evaluate(() => {
      const sheet = document.getElementById('basalt-site-menu')!.getBoundingClientRect()
      return [
        ...document.querySelectorAll(
          '#basalt-site-menu > div > div > a, #basalt-site-menu > div > div > button',
        ),
      ].map((el) => {
        const box = el.getBoundingClientRect()
        const text = document.createRange()
        text.selectNodeContents(el)
        const label = text.getBoundingClientRect()
        return {
          label: el.textContent?.trim(),
          whole: label.width <= box.width + 1 && label.height <= box.height + 1,
          inSheet: box.left >= sheet.left - 1 && box.right <= sheet.right + 1,
        }
      })
    })
    expect(actions.map((a) => a.label)).toEqual([
      'Start planning a chart',
      'Search the docs',
      'Switch theme',
    ])
    expect(actions.filter((a) => !a.whole || !a.inSheet)).toEqual([])
    expect(await axeSerious(page)).toEqual([])
  })
})

type Input = 'pointer' | 'keyboard' | 'touch'
const INPUTS: readonly Input[] = ['pointer', 'keyboard', 'touch']

/** The links of each menu, in the bar's order, and the two plain ones. */
const MENUS = [
  ['/charts', '/tables', '/shell'],
  ['/guides', '/recipes', '/changelog', '/story'],
]
const PLAIN = ['/docs', '/about']

const openFull = async (viewport: typeof PHONE, input: Input): Promise<LayoutPage> => {
  const page = await openDocument(full, viewport, {
    pointer: input === 'touch' ? 'coarse' : 'fine',
  })
  await page.settle()
  return page
}

const activate = async (page: LayoutPage, input: Input, selector: string): Promise<void> => {
  if (input === 'pointer') return page.raw.click(selector)
  if (input === 'touch') return page.raw.tap(selector)
  await page.raw.focus(selector)
  await page.raw.keyboard.press('Enter')
}

/** A link can be reached: scrolled to, it is on screen and nothing is drawn over its middle. */
const reachable = (page: LayoutPage, selector: string): Promise<boolean> =>
  page.raw.locator(selector).evaluate((link) => {
    link.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    const box = link.getBoundingClientRect()
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2)
    return (
      box.width > 0 &&
      box.left >= 0 &&
      box.right <= document.documentElement.clientWidth &&
      box.top >= 0 &&
      box.bottom <= innerHeight &&
      link.contains(hit)
    )
  })

/** The elements that scroll sideways: the document, and an open panel or the sheet's list. */
const sideScrollers = (page: LayoutPage): Promise<string[]> =>
  page.raw.evaluate(() =>
    [
      document.documentElement,
      ...document.querySelectorAll('[data-slot="site-menu-panel"]:popover-open'),
      ...document.querySelectorAll('[data-slot="site-menu"]:popover-open nav'),
    ]
      .filter((el) => el.scrollWidth > el.clientWidth)
      .map((el) => el.tagName),
  )

/** Tabs forward and returns the focused link's address, or the focused disclosure's name. */
const tab = async (page: LayoutPage): Promise<string> => {
  await page.raw.keyboard.press('Tab')
  return page.raw.evaluate(() => {
    const el = document.activeElement
    return el?.getAttribute('href') ?? el?.textContent?.trim() ?? ''
  })
}

layout('a product site header and footer', () => {
  for (const input of INPUTS) {
    test(`at 1440 ${input} opens each menu and reaches every link and the action`, async () => {
      const page = await openFull(DESKTOP_1440, input)
      for (const href of [...PLAIN, '/start']) {
        expect(await reachable(page, `header > div:first-child a[href="${href}"]`)).toBe(true)
      }
      for (const [at, links] of MENUS.entries()) {
        const id = `basalt-site-menu-p${at + 1}`
        await activate(page, input, trigger(at === 0 ? 'Product' : 'Resources'))
        await waitOpen(page, id)
        for (const href of links) {
          expect(await reachable(page, `#${id} a[href="${href}"]`)).toBe(true)
        }
        if (input === 'keyboard') {
          const seen: string[] = []
          while (seen.length < links.length) seen.push(await tab(page))
          expect(seen).toEqual(links)
        }
        expect(await sideScrollers(page)).toEqual([])
        await page.raw.keyboard.press('Escape')
      }
    })

    test(`at 390 ${input} opens the menu and each disclosure and reaches every link and the action`, async () => {
      const page = await openFull(PHONE, input)
      const sheet = '#basalt-site-menu'
      expect(await reachable(page, 'header > div:first-child a[href="/start"]')).toBe(true)
      await activate(page, input, 'button[aria-label="Menu"]')
      await page.raw.waitForFunction(
        () => document.getElementById('basalt-site-menu')?.matches(':popover-open') === true,
      )
      for (const name of ['Product', 'Resources']) {
        await activate(page, input, `${sheet} summary:has-text("${name}")`)
      }
      expect(await page.raw.locator(`${sheet} details[open]`).count()).toBe(2)
      // The action ends the sheet and stays in place while the list above it scrolls.
      const action = `${sheet} > div a[href="/start"]`
      const pinned = await page.raw.locator(action).boundingBox()
      expect((pinned?.y ?? 0) + (pinned?.height ?? 0)).toBeLessThanOrEqual(PHONE.height)
      const links = [...PLAIN, ...MENUS.flat()]
      for (const href of links) {
        expect(await reachable(page, `${sheet} nav a[href="${href}"]`)).toBe(true)
      }
      expect(await page.raw.locator(action).boundingBox()).toEqual(pinned)
      expect(await reachable(page, action)).toBe(true)
      if (input === 'keyboard') {
        await page.raw.focus(`${sheet} nav a[href="/docs"]`)
        const seen = ['/docs']
        while (seen.at(-1) !== '/start' && seen.length < 20) seen.push(await tab(page))
        expect(seen).toEqual(expect.arrayContaining([...links, '/start']))
      }
      const short = await page.raw.$$eval(`${sheet} a, ${sheet} summary`, (targets) =>
        targets
          .filter((el) => el.getBoundingClientRect().height < 44)
          .map((el) => el.textContent?.trim()),
      )
      expect(short).toEqual([])
      expect(await sideScrollers(page)).toEqual([])
      expect(await axeSerious(page)).toEqual([])
    })
  }

  test('a full bar keeps each item on one line, and the current menu entry is filled', async () => {
    const labels = ['Guide', 'Documentation', 'Analytics', 'Feuille de route', 'Blog']
    const bar = renderToString(
      createElement(SiteHeader, {
        brand: 'Free Planning Poker',
        navLabel: 'Main',
        menuLabel: 'Menu',
        skipLabel: 'Skip',
        inlineFrom: '64rem',
        actions: createElement('button', { style: { width: '14rem' } }, 'Search the documentation'),
        primary: { href: '/start', label: 'Start a room' },
        links: [
          ...labels.map((label, i) => ({ href: `/${i}`, label })),
          {
            label: 'EN',
            menu: [
              {
                entries: [
                  { href: '/en', label: 'English', current: true },
                  { href: '/de', label: 'Deutsch' },
                ],
              },
            ],
          },
        ],
      }),
    )
    const html = withScript.replace(/<body>[\s\S]*<\/body>/, () => `<body>${bar}</body>`)
    const page = await openDocument(html, { ...DESKTOP_1440, width: 1024 }, DESKTOP)
    await page.settle()
    const heights = await page.raw.$$eval('[data-basalt-top]', (items) =>
      items.map((el) => el.getBoundingClientRect().height),
    )
    expect(heights).toHaveLength(6)
    expect(Math.max(...heights)).toBeLessThan(40)
    const action = await page.raw.locator('header [data-slot="site-primary"]').first().boundingBox()
    expect(action?.height).toBeLessThan(40)
    expect(await sideScrollers(page)).toEqual([])
    await page.raw.click(trigger('EN'))
    await waitOpen(page, 'basalt-site-menu-p5')
    const fills = await page.raw.$$eval('#basalt-site-menu-p5 a', (rows) =>
      rows.map((el) => getComputedStyle(el).backgroundColor),
    )
    expect(fills[0]).not.toBe(fills[1])
  })

  test('the sheet hangs under the bar, below the announcement and once it has scrolled away', async () => {
    const page = await openFull(PHONE, 'touch')
    const gap = (): Promise<{ gap: number; bar: number }> =>
      page.raw.evaluate(() => {
        const bar = document.querySelector('[data-slot="site-header"]')!.getBoundingClientRect()
        const sheet = document.getElementById('basalt-site-menu')!.getBoundingClientRect()
        // The header's bottom border is the one pixel between the bar and the sheet.
        return { gap: sheet.top - bar.bottom, bar: bar.top }
      })
    for (const scroll of [0, 600]) {
      await page.raw.evaluate((y) => scrollTo(0, y), scroll)
      await page.raw.tap('button[aria-label="Menu"]')
      const at = await gap()
      expect(Math.abs(at.gap)).toBeLessThanOrEqual(1)
      expect(at.bar > 0).toBe(scroll === 0)
      await page.raw.tap('button[aria-label="Menu"]')
    }
  })

  for (const viewport of [DESKTOP_1440, PHONE]) {
    test(`announcement, header and footer share one left edge at ${viewport.width}`, async () => {
      const page = await openFull(viewport, 'pointer')
      const edges = await page.raw.evaluate(() =>
        [
          '[data-slot="site-announcement"] a',
          '[data-slot="site-header"] a',
          '[data-slot="site-footer"] p',
          '[data-slot="site-footer"] span',
        ].map((s) => document.querySelector(s)!.getBoundingClientRect().left),
      )
      expect(new Set(edges).size).toBe(1)
      expect(await sideScrollers(page)).toEqual([])
    })
  }
})
