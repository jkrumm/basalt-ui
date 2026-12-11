/**
 * The static motion utilities in real Chrome. A page that uses every one of them is, with reduced
 * motion, the same at load and two seconds later; with motion it moves, ends on the real content, and
 * a same-origin navigation is a view transition. `data-motion="reduced"` stops it as the system
 * setting does.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { compile } from 'tailwindcss'
import {
  CLOSE_BUDGET_MS,
  PHONE,
  closeLayoutSuite,
  initLayoutSuite,
  openDocument,
  serveDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const CSS_DIR = join(import.meta.dirname, '..', '..', 'src', 'css')
const require = createRequire(import.meta.url)
const TAILWIND = join(dirname(require.resolve('tailwindcss/package.json')), 'index.css')

const group = (copy: boolean): string => {
  const item = (word: string): string =>
    `<li><a href="#"${copy ? ' tabindex="-1"' : ''}>${word} and everything that goes with them</a></li>`
  return `<ul${copy ? ' aria-hidden="true"' : ''}>${item('Rooms')}${item('Decks')}${item('Timers')}</ul>`
}

const BODY =
  '<header data-slot="site-header"><a id="next" href="">Next page</a></header><main class="p-4">' +
  '<p><span class="count-up" style="--count: 1250">1,250</span> rooms</p>' +
  '<ul><li class="animate-enter-item stagger">a</li><li class="animate-enter-item stagger">b</li>' +
  '<li class="animate-enter-item stagger">c</li><li class="animate-enter-item stagger" style="--i: 5">d</li></ul>' +
  `<div id="marquee" class="marquee">${group(false)}${group(true)}</div><a id="after" href="#">After</a>` +
  '<div style="height: 1200px"></div>' +
  '<section id="reveal" class="reveal" style="height: 200px">Below the fold</section>' +
  '<div style="height: 1200px"></div></main><footer data-slot="site-footer">Footer</footer>'

let css = ''

beforeAll(async () => {
  const { build } = await compile(readFileSync(join(CSS_DIR, 'static.css'), 'utf8'), {
    base: CSS_DIR,
    loadStylesheet: async (id) => {
      const path = id === 'tailwindcss' ? TAILWIND : join(CSS_DIR, id)
      return { path, base: dirname(path), content: readFileSync(path, 'utf8') }
    },
  })
  css = build([...BODY.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1]!.split(' ')))
})

const html = (still: boolean): string =>
  `<!doctype html><html lang="en"${still ? ' data-motion="reduced"' : ''}><head><meta charset="utf-8" />` +
  `<meta name="viewport" content="width=device-width, initial-scale=1" /><title>motion</title>` +
  `<style>${css}</style></head><body>${BODY}</body></html>`

const open = (reducedMotion: 'reduce' | 'no-preference', still = false): Promise<LayoutPage> =>
  openDocument(html(still), PHONE, { reducedMotion, pointer: 'fine' })

const state = (page: LayoutPage) =>
  page.raw.evaluate(() => {
    const style = (selector: string, pseudo?: string) =>
      getComputedStyle(document.querySelector(selector)!, pseudo)
    return {
      animations: document.getAnimations().length,
      reveal: style('#reveal').opacity,
      countInk: style('.count-up').getPropertyValue('-webkit-text-fill-color'),
      // No box without motion, and a hidden one once the count is over.
      countCopy:
        style('.count-up', '::after').content !== 'none' &&
        style('.count-up', '::after').visibility === 'visible',
      copy: style('#marquee > [aria-hidden]').display,
      clip: style('#marquee').overflowX,
      delays: [...document.querySelectorAll('.stagger')].map(
        (node) => getComputedStyle(node).animationDelay,
      ),
    }
  })

const finished = {
  animations: 0,
  reveal: '1',
  countCopy: false,
  copy: 'none',
  clip: 'visible',
}

layout('static motion', () => {
  test('with reduced motion the page is identical at load and after two seconds', async () => {
    const page = await open('reduce')
    const first = await page.raw.screenshot({ fullPage: true })
    const shown = await state(page)
    expect(shown).toMatchObject(finished)
    expect(shown.countInk).not.toBe('rgba(0, 0, 0, 0)')
    await page.raw.waitForTimeout(2000)
    expect(first.equals(await page.raw.screenshot({ fullPage: true }))).toBe(true)
    expect(await state(page)).toEqual(shown)
  })

  test('data-motion="reduced" shows the same finished page', async () => {
    const page = await open('no-preference', true)
    const shown = await state(page)
    expect(shown).toMatchObject(finished)
    expect(shown.countInk).not.toBe('rgba(0, 0, 0, 0)')
  })

  test('with motion the number counts, the marquee runs and the reveal waits for its scroll', async () => {
    const page = await open('no-preference')
    const early = await state(page)
    expect(early.animations).toBeGreaterThan(0)
    expect(early.countInk).toBe('rgba(0, 0, 0, 0)')
    expect(early.countCopy).toBe(true)
    expect(early.copy).toBe('flex')
    expect(early.clip).toBe('hidden')
    // By sibling position; an item that sets `--i` keeps it.
    expect(early.delays).toEqual(['0s', '0.03s', '0.06s', '0.15s'])

    await page.raw.waitForFunction(
      () =>
        getComputedStyle(document.querySelector('.count-up')!, '::after').visibility === 'hidden',
    )
    expect((await state(page)).countInk).not.toBe('rgba(0, 0, 0, 0)')

    const opacity = (): Promise<string> =>
      page.raw.evaluate(() => getComputedStyle(document.querySelector('#reveal')!).opacity)
    expect(await opacity()).toBe('0')
    await page.raw.evaluate(() => document.querySelector('#reveal')!.scrollIntoView())
    await page.raw.waitForFunction(
      () => getComputedStyle(document.querySelector('#reveal')!).opacity === '1',
    )

    const play = (): Promise<string> =>
      page.raw.evaluate(
        () => getComputedStyle(document.querySelector('#marquee > ul')!).animationPlayState,
      )
    expect(await play()).toBe('running')
    await page.raw.hover('#marquee')
    expect(await play()).toBe('paused')
  })

  test('a link the keyboard reaches inside a running marquee is on screen', async () => {
    const page = await open('no-preference')
    const first = '#marquee > ul:not([aria-hidden]) a'
    // Far into the loop: the first link has left the clip.
    await page.raw.evaluate(() => {
      for (const list of document.querySelectorAll('#marquee > ul')) {
        for (const animation of list.getAnimations()) animation.currentTime = 16_000
      }
    })
    await page.raw.focus('#next')
    await page.raw.keyboard.press('Tab')
    const link = await page.raw.evaluate((selector) => {
      const node = document.querySelector(selector)!
      const box = node.getBoundingClientRect()
      return { focused: node === document.activeElement, left: box.left, right: box.right }
    }, first)
    expect(link.focused).toBe(true)
    expect(link.left).toBeGreaterThanOrEqual(0)
    expect(link.right).toBeLessThanOrEqual(PHONE.width)
    expect((await state(page)).clip).toBe('visible')
  })

  test('Shift+Tab into a running marquee passes the copy and lands on a visible link', async () => {
    const page = await open('no-preference')
    await page.raw.focus('#after')
    await page.raw.keyboard.press('Shift+Tab')
    expect(
      await page.raw.evaluate(() => {
        const links = document.querySelectorAll('#marquee > ul:not([aria-hidden]) a')
        const last = links[links.length - 1]!
        const box = last.getBoundingClientRect()
        return last === document.activeElement && box.left >= 0 && box.right <= innerWidth
      }),
    ).toBe(true)
  })

  test('a same-origin navigation is a view transition', async () => {
    const page = await open('no-preference')
    const next = serveDocument(html(false))
    await page.raw.evaluate((href) => {
      document.querySelector<HTMLAnchorElement>('#next')!.href = href
    }, next)
    await page.raw.addInitScript(() => {
      addEventListener('pagereveal', (event) => {
        const { viewTransition } = event as Event & { viewTransition: unknown }
        document.documentElement.dataset['transition'] = String(viewTransition !== null)
      })
    })
    await page.raw.click('#next')
    await page.raw.waitForURL((url) => url.pathname === next)
    await page.raw.waitForFunction(
      () => document.documentElement.dataset['transition'] !== undefined,
    )
    expect(await page.raw.evaluate(() => document.documentElement.dataset['transition'])).toBe(
      'true',
    )
  })
})
