/**
 * The static motion utilities in real Chrome. A page that uses every one of them is, with reduced
 * motion, the same at load and two seconds later; with motion it moves, ends on the real content, and
 * a same-origin navigation is a view transition. `data-motion="reduced"` stops it as the system
 * setting does. The effect kit on the same page: the beam turns only with motion, a call to action
 * glows on hover and slides its light only with motion, a staggered child
 * ends opaque, a hatched SVG mark is cut into stripes and text on the mesh field stays readable.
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
  '<p><span id="count-small" class="count-up" style="--count: 148">148</span></p>' +
  '<p><span id="count-big" class="count-up" style="--count: 1234567">1,234,567</span></p>' +
  '<ul><li class="animate-enter-item stagger">a</li><li class="animate-enter-item stagger">b</li>' +
  '<li class="animate-enter-item stagger">c</li><li class="animate-enter-item stagger" style="--i: 5">d</li></ul>' +
  `<div id="marquee" class="marquee">${group(false)}${group(true)}</div><a id="after" href="#">After</a>` +
  '<div style="height: 1200px"></div>' +
  '<section id="reveal" class="reveal" style="height: 200px">Below the fold</section>' +
  '<div id="beam" class="border-beam rounded-card" style="height: 80px">Beam</div>' +
  '<button id="cta" class="cta-shine bg-primary text-primary-foreground rounded-ctrl px-4 py-2">Start</button>' +
  '<section id="night" class="site-band" data-tone="night"><button id="cta-night" class="cta-shine bg-primary text-primary-foreground rounded-ctrl px-4 py-2">Start</button></section>' +
  '<div id="draw" class="chart-draw" style="height: 120px; width: 300px"><span>Chart</span></div>' +
  '<ul id="stagger-grid" class="scroll-stagger"><li>one</li><li>two</li><li>three</li></ul>' +
  '<svg width="60" height="40"><rect id="hatch" class="mark-hatch" width="60" height="40" fill="black" /></svg>' +
  '<div id="mesh" class="mesh-field" style="height: 400px"></div>' +
  '<div id="spot" class="spotlight" style="height: 400px"></div>' +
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

const clipPath = (page: LayoutPage): Promise<string> =>
  page.raw.evaluate(() => getComputedStyle(document.querySelector('#draw')!).clipPath)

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

/** Every transition under `id` over: a hover's glow and slide at their end values. */
const finishedUnder = (page: LayoutPage, id: string): Promise<void> =>
  page.raw.locator(id).evaluate(async (node) => {
    // A retargeted transition is cancelled and replaced, so ask again until none runs.
    for (;;) {
      const running = node.getAnimations({ subtree: true })
      if (running.length === 0) return
      await Promise.allSettled(running.map((a) => a.finished))
    }
  })

/** The beam's angle in two frames 500 ms apart, read off the ring itself. */
const beamAngles = async (page: LayoutPage): Promise<[string, string]> => {
  const angle = (): Promise<string> =>
    page.raw.evaluate(() =>
      getComputedStyle(document.querySelector('#beam')!, '::before').getPropertyValue(
        '--basalt-beam-angle',
      ),
    )
  const first = await angle()
  await page.raw.waitForTimeout(500)
  return [first, await angle()]
}

/**
 * The lowest contrast of each text ink against any pixel of the mesh field, over its drift. The field
 * holds no text here, so every pixel is a ground a glyph could sit on.
 */
const meshContrast = async (page: LayoutPage, id = 'mesh'): Promise<Record<string, number>> => {
  const mesh = page.raw.locator(`#${id}`)
  await mesh.scrollIntoViewIfNeeded()
  const lowest: Record<string, number> = { ink: 21, 'ink-muted': 21 }
  for (const at of [0, 30_000, 60_000]) {
    await mesh.evaluate((node, time) => {
      for (const animation of node.getAnimations({ subtree: true })) {
        animation.pause()
        animation.currentTime = time
      }
    }, at)
    const png = (await mesh.screenshot()).toString('base64')
    const ratios = await page.raw.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d', { willReadFrequently: true })!
      context.drawImage(image, 0, 0)
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
      const luminance = (r: number, g: number, b: number): number => {
        const [x, y, z] = [r, g, b].map((v) =>
          v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4,
        ) as [number, number, number]
        return 0.2126 * x + 0.7152 * y + 0.0722 * z
      }
      const ground: number[] = []
      for (let i = 0; i < pixels.length; i += 4) {
        ground.push(luminance(pixels[i]!, pixels[i + 1]!, pixels[i + 2]!))
      }
      const probe = document.createElement('canvas').getContext('2d')!
      return ['ink', 'ink-muted'].map((name) => {
        probe.fillStyle = getComputedStyle(document.documentElement).getPropertyValue(
          `--basalt-${name}`,
        )
        probe.fillRect(0, 0, 1, 1)
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data
        const text = luminance(r!, g!, b!)
        let worst = 21
        for (const value of ground) {
          const [high, low] = text > value ? [text, value] : [value, text]
          worst = Math.min(worst, (high + 0.05) / (low + 0.05))
        }
        return [name, worst] as const
      })
    }, png)
    for (const [name, ratio] of ratios) lowest[name] = Math.min(lowest[name]!, ratio)
  }
  return lowest
}

layout('static motion', () => {
  test('the beam turns with motion and stays still without', async () => {
    const [first, second] = await beamAngles(await open('no-preference'))
    expect(second).not.toBe(first)
    for (const page of [await open('reduce'), await open('no-preference', true)]) {
      expect(await beamAngles(page)).toEqual(['30deg', '30deg'])
    }
  })

  test('cta-shine glows on hover and focus, and slides its light only with a motion preference', async () => {
    const read = (page: LayoutPage, id = '#cta'): Promise<{ glow: string; slide: string }> =>
      page.raw.evaluate((selector) => {
        const node = document.querySelector(selector)!
        return {
          glow: getComputedStyle(node).boxShadow,
          slide: getComputedStyle(node, '::before').backgroundPositionX,
        }
      }, id)
    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      const page = await open(reducedMotion)
      await page.raw.locator('#cta').scrollIntoViewIfNeeded()
      const rest = await read(page)
      await page.raw.hover('#cta')
      await finishedUnder(page, '#cta')
      const hovered = await read(page)
      expect(hovered.glow, reducedMotion).not.toBe(rest.glow)
      expect(hovered.slide, reducedMotion).toBe(reducedMotion === 'reduce' ? rest.slide : '-50%')
      // On a night band the same class glows in the band's lighter brand, and slides likewise.
      await page.raw.locator('#cta-night').scrollIntoViewIfNeeded()
      const nightRest = await read(page, '#cta-night')
      await page.raw.hover('#cta-night')
      await finishedUnder(page, '#cta-night')
      const night = await read(page, '#cta-night')
      expect(night.glow, `night ${reducedMotion}`).not.toBe(nightRest.glow)
      expect(night.glow, `night ${reducedMotion}`).not.toBe(hovered.glow)
      expect(night.slide, `night ${reducedMotion}`).toBe(
        reducedMotion === 'reduce' ? nightRest.slide : '-50%',
      )
    }
  })

  test('every scroll-stagger child ends opaque once its container has passed through', async () => {
    const page = await open('no-preference')
    const opacities = (): Promise<string[]> =>
      page.raw.evaluate(() =>
        [...document.querySelectorAll('#stagger-grid > li')].map(
          (node) => getComputedStyle(node).opacity,
        ),
      )
    expect(await opacities()).toEqual(['0', '0', '0'])
    await page.raw.evaluate(() =>
      document.querySelector('#stagger-grid')!.scrollIntoView({ block: 'start' }),
    )
    await page.raw.waitForFunction(() =>
      [...document.querySelectorAll('#stagger-grid > li')].every(
        (node) => getComputedStyle(node).opacity === '1',
      ),
    )
    expect(await opacities()).toEqual(['1', '1', '1'])
  })

  test('a chart-draw plot is clipped while it draws and whole at rest', async () => {
    const page = await open('no-preference')
    expect(await clipPath(page)).not.toBe('none')
    await page.raw.waitForFunction(
      () => getComputedStyle(document.querySelector('#draw')!).clipPath === 'none',
    )
    for (const still of [await open('reduce'), await open('no-preference', true)]) {
      expect(await clipPath(still)).toBe('none')
    }
  })

  test('a hatched SVG mark is cut into stripes', async () => {
    const page = await open('reduce')
    const rect = page.raw.locator('#hatch')
    await rect.scrollIntoViewIfNeeded()
    const png = (await rect.screenshot()).toString('base64')
    const shades = await page.raw.evaluate(async (data) => {
      const image = new Image()
      image.src = `data:image/png;base64,${data}`
      await image.decode()
      const canvas = document.createElement('canvas')
      canvas.width = image.width
      canvas.height = image.height
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      const row = context.getImageData(0, Math.floor(image.height / 2), image.width, 1).data
      return new Set(Array.from({ length: image.width }, (_, x) => row[x * 4]!)).size
    }, png)
    expect(shades).toBeGreaterThan(1)
  })

  test('text on the mesh field keeps 4.5:1 in both schemes', async () => {
    for (const scheme of ['light', 'dark']) {
      const page = await open('no-preference')
      await page.raw.evaluate((theme) => {
        document.documentElement.dataset['theme'] = theme
      }, scheme)
      const lowest = await meshContrast(page)
      expect(lowest['ink'], `${scheme} ink`).toBeGreaterThanOrEqual(4.5)
      expect(lowest['ink-muted'], `${scheme} muted ink`).toBeGreaterThanOrEqual(4.5)
    }
  })

  test('text on the spotlight keeps 4.5:1 in both schemes, beams in the corners only', async () => {
    for (const scheme of ['light', 'dark']) {
      const page = await open('no-preference')
      await page.raw.evaluate((theme) => {
        document.documentElement.dataset['theme'] = theme
      }, scheme)
      const lowest = await meshContrast(page, 'spot')
      expect(lowest['ink'], `${scheme} ink`).toBeGreaterThanOrEqual(4.5)
      expect(lowest['ink-muted'], `${scheme} muted ink`).toBeGreaterThanOrEqual(4.5)
    }
    const page = await open('no-preference')
    const beams = await page.raw.evaluate(() =>
      ['::before', '::after'].map(
        (at) => getComputedStyle(document.getElementById('spot')!, at).animationName,
      ),
    )
    expect(beams).toEqual([
      'basalt-spotlight-in, basalt-spotlight',
      'basalt-spotlight-in, basalt-spotlight-back',
    ])
    const still = await open('reduce')
    expect(
      await still.raw.evaluate(
        () => document.getElementById('spot')!.getAnimations({ subtree: true }).length,
      ),
    ).toBe(0)
  })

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

  test('the count shows its separators in every frame', async () => {
    const page = await open('no-preference')
    // The figure as the count draws it: the groups of the final figure, all but the first padded.
    const draw = (n: number, final: number): string => {
      const parts: string[] = []
      let rest = n
      for (let i = 1; i < Math.ceil(String(final).length / 3); i++) {
        parts.unshift(String(rest % 1000).padStart(3, '0'))
        rest = Math.floor(rest / 1000)
      }
      return [String(rest), ...parts].join(',')
    }
    for (const [selector, final] of [
      ['.count-up:not([id])', 1250],
      ['#count-small', 148],
      ['#count-big', 1234567],
    ] as const) {
      for (const at of [0, 150, 400, 800, 1100]) {
        // Pause on a frame and read the figure it holds.
        const held = await page.raw.evaluate(
          ([sel, time]) => {
            const node = document.querySelector(sel as string) as HTMLElement
            for (const animation of node.getAnimations({ subtree: true })) {
              animation.pause()
              animation.currentTime = time as number
            }
            return Number(getComputedStyle(node, '::after').getPropertyValue('--basalt-count-now'))
          },
          [selector, at] as const,
        )
        const box = await page.raw.evaluate((sel) => {
          const rect = document.querySelector(sel as string)!.getBoundingClientRect()
          return { x: rect.x, y: rect.y, width: rect.width + 80, height: rect.height }
        }, selector)
        const drawn = (await page.raw.screenshot({ clip: box })).toString('base64')
        // How far the frame is from the same figure written as plain text where the count was drawn.
        const apart = async (text: string): Promise<number> => {
          await page.raw.evaluate(
            ([sel, words]) => {
              const node = document.querySelector(sel as string) as HTMLElement
              const rect = node.getBoundingClientRect()
              const style = getComputedStyle(node)
              const ref = document.createElement('span')
              ref.id = 'count-ref'
              ref.textContent = words as string
              ref.style.cssText =
                'position: fixed; font-variant-numeric: tabular-nums; white-space: nowrap;' +
                `left: ${rect.x}px; top: ${rect.y}px; font: ${style.font}; color: ${style.color};` +
                `line-height: ${style.lineHeight}; letter-spacing: ${style.letterSpacing};`
              node.style.visibility = 'hidden'
              document.body.append(ref)
            },
            [selector, text] as const,
          )
          const plain = (await page.raw.screenshot({ clip: box })).toString('base64')
          await page.raw.evaluate((sel) => {
            document.querySelector('#count-ref')!.remove()
            ;(document.querySelector(sel as string) as HTMLElement).style.visibility = ''
          }, selector)
          return page.raw.evaluate(
            async ([a, b]) => {
              const pixels = async (data: string): Promise<Uint8ClampedArray> => {
                const image = new Image()
                image.src = `data:image/png;base64,${data}`
                await image.decode()
                const canvas = document.createElement('canvas')
                canvas.width = image.width
                canvas.height = image.height
                const context = canvas.getContext('2d', { willReadFrequently: true })!
                context.drawImage(image, 0, 0)
                return context.getImageData(0, 0, image.width, image.height).data
              }
              const [x, y] = [await pixels(a as string), await pixels(b as string)]
              let count = 0
              for (let i = 0; i < x.length; i += 4) count += Math.abs(x[i]! - y[i]!) > 24 ? 1 : 0
              return count
            },
            [drawn, plain] as const,
          )
        }
        const right = draw(held, final)
        const wrong = right.includes(',')
          ? right.replaceAll(',', '')
          : `0,${right.padStart(3, '0')}`
        const [near, far] = [await apart(right), await apart(wrong)]
        expect(near, `${selector} at ${at} ms drew ${right}, not ${wrong}`).toBeLessThan(far)
      }
    }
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
      await page.raw.evaluate((width) => {
        const links = document.querySelectorAll('#marquee > ul:not([aria-hidden]) a')
        const last = links[links.length - 1]!
        const box = last.getBoundingClientRect()
        return last === document.activeElement && box.left >= 0 && box.right <= width
      }, PHONE.width),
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
