/**
 * `PhotoStage` in real Chrome on a 2x screen: a step shows a decoded picture in the next frame, a
 * sharper picture moves no edge, the zoom is a tween that turns round without a jump, and a failed
 * photo offers a retry. Asserted here because happy-dom has no geometry, decoding or frames.
 */
import { describe, expect, test } from 'vitest'
import { openStory } from './page'
import type { LayoutPage } from './page'
import { DESKTOP_1440 } from './shared'

type StageWindow = Window & {
  stage: {
    control: { current: { fit(): void; actual(): void; toggle(): void; frame(): unknown } }
    steps: number[]
    asked: string[]
    repaired: boolean
    src(id: string, px: number): string
    current: string
    show(index: number): void
  }
  widths: number[]
  animated: number
}

const PICTURE = '[data-current] > [data-picture]'
const SHARP = `${PICTURE} img[data-ready]`

async function open(
  search = '',
  motion: 'reduce' | 'no-preference' = 'reduce',
): Promise<LayoutPage> {
  const page = await openStory('photo-stage', DESKTOP_1440, motion, 'fine', search)
  await page.raw.waitForSelector('[data-slot="photo-stage"] [data-picture]', { state: 'attached' })
  return page
}

/** The current photo and its four neighbours are decoded at their sharp size. */
const ready = (page: LayoutPage): Promise<void> =>
  page.raw.waitForFunction(() => {
    const layers = [...document.querySelectorAll('[data-photo]')]
    return (
      layers.length === 5 &&
      layers.every((layer) =>
        [...layer.querySelectorAll<HTMLImageElement>('img[data-ready]')].some(
          (img) => Math.max(img.naturalWidth, img.naturalHeight) > 1280,
        ),
      )
    )
  })

const box = (page: LayoutPage) => page.raw.locator(PICTURE).boundingBox()

/** Records the picture's width in every frame until `frames` have passed, then hands the list over. */
const record = (page: LayoutPage, frames: number): Promise<void> =>
  page.raw.evaluate((count) => {
    const win = window as unknown as StageWindow
    win.widths = []
    win.animated = 0
    const animate = Element.prototype.animate
    Element.prototype.animate = function (...args) {
      win.animated += 1
      return animate.apply(this, args)
    }
    const note = () => {
      const node = document.querySelector('[data-current] > [data-picture]')!
      win.widths.push(node.getBoundingClientRect().width)
      if (win.widths.length < count) requestAnimationFrame(note)
    }
    note()
  }, frames)

const recorded = async (page: LayoutPage, frames: number) => {
  await page.raw.waitForFunction(
    (count) => (window as unknown as StageWindow).widths.length >= count,
    frames,
  )
  return page.raw.evaluate(() => {
    const { widths, animated } = window as unknown as StageWindow
    return { widths, animated }
  })
}

describe('PhotoStage', () => {
  test('takes the focus, and a step to a near photo shows a decoded picture in the next frame', async () => {
    const page = await open()
    await ready(page)
    const seen = await page.raw.evaluate(
      () =>
        new Promise((resolve) => {
          const root = document.querySelector<HTMLElement>('[data-slot="photo-stage"]')!
          const focused = document.activeElement === root
          root.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
          requestAnimationFrame(() => {
            const layer = document.querySelector<HTMLElement>('[data-current]')!
            const shown = [...layer.querySelectorAll<HTMLImageElement>('img')].filter(
              (img) => getComputedStyle(img).visibility === 'visible',
            )
            const top = shown.at(-1)
            resolve({
              focused,
              photo: layer.dataset['photo'],
              visible: document.querySelectorAll('[data-photo]:not(.invisible)').length,
              complete: top?.complete,
              sharp:
                top !== undefined && top.hasAttribute('data-ready') && top.naturalHeight > 1280,
            })
          })
        }),
    )
    expect(seen).toEqual({ focused: true, photo: 'p3', visible: 1, complete: true, sharp: true })
  })

  test('an arrow calls onStep once, and only while the focus is inside', async () => {
    const page = await open()
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.keyboard.press('ArrowLeft')
    const steps = () => page.raw.evaluate(() => (window as unknown as StageWindow).stage.steps)
    expect(await steps()).toEqual([1, -1])
    await page.raw.evaluate(() => (document.activeElement as HTMLElement).blur())
    await page.raw.keyboard.press('ArrowRight')
    expect(await steps()).toEqual([1, -1])
  })

  test('a jump shows the placeholder in the final box, and the sharp picture moves no edge', async () => {
    const page = await open()
    await ready(page)
    const frames = await page.raw.evaluate(async () => {
      ;(window as unknown as StageWindow).stage.show(8)
      const seen: { box: string; pixels: number }[] = []
      for (let i = 0; i < 400; i++) {
        await new Promise((resolve) => requestAnimationFrame(resolve))
        const layer = document.querySelector<HTMLElement>('[data-current]')!
        if (layer.dataset['photo'] !== 'p8') continue
        const picture = layer.querySelector('[data-picture]')!
        const shown = [...picture.querySelectorAll('img')].filter(
          (img) => getComputedStyle(img).visibility === 'visible',
        )
        const { x, y, width, height } = picture.getBoundingClientRect()
        seen.push({
          box: [x, y, width, height].join(' '),
          pixels: Math.max(0, ...shown.map((img) => img.naturalWidth)),
        })
        if (seen.at(-1)!.pixels > 1280) break
      }
      return seen
    })
    expect(new Set(frames.map((frame) => frame.box)).size).toBe(1)
    expect(frames.some((frame) => frame.pixels === 320)).toBe(true)
    expect(frames.at(-1)!.pixels).toBeGreaterThan(1280)
  })

  test('steps in quick succession ask for the smallest size, and the sharp one at rest', async () => {
    const page = await open()
    await ready(page)
    const asked = await page.raw.evaluate(async () => {
      const { stage } = window as unknown as StageWindow
      const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))
      // Painted beforehand: a fixture picture painted while rendering would hold the steps apart.
      for (const id of ['p4', 'p5', 'p6', 'p7', 'p8', 'p9'])
        for (const px of [320, 1280, 2880]) stage.src(id, px)
      stage.show(3)
      await wait(40)
      stage.asked.length = 0
      stage.show(6)
      await wait(40)
      const moving = stage.asked.filter((ask) => ask.startsWith('p9'))
      await wait(300)
      return { moving, rest: stage.asked.filter((ask) => ask.startsWith('p9')) }
    })
    expect(new Set(asked.moving)).toEqual(new Set(['p9 320', 'p9 1280']))
    expect(asked.rest).toContain('p9 2880')
  })

  test('the zoom is a tween in script, and Escape on the way turns round without a jump', async () => {
    const page = await open('', 'no-preference')
    await ready(page)
    const fit = (await box(page)).width
    await record(page, 40)
    await page.raw.mouse.click(720, 450)
    const zoom = await recorded(page, 40)
    const end = zoom.widths.at(-1)!
    // 4200 pixels of the original on a 2x screen.
    expect(end).toBeCloseTo(2100, 0)
    const between = new Set(zoom.widths.filter((width) => width > fit + 1 && width < end - 1))
    expect(between.size).toBeGreaterThanOrEqual(3)

    await page.raw.keyboard.press('Escape')
    await page.raw.waitForFunction(
      (width) =>
        Math.abs(
          document.querySelector('[data-current] > [data-picture]')!.getBoundingClientRect().width -
            width,
        ) < 0.5,
      fit,
    )

    await record(page, 60)
    await page.raw.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="photo-stage"]')!
      const { stage, widths } = window as unknown as StageWindow
      stage.control.current.actual()
      const start = widths[0]!
      const turn = () => {
        const now = document
          .querySelector('[data-current] > [data-picture]')!
          .getBoundingClientRect().width
        if (now < start + (2100 - start) * 0.4) return void requestAnimationFrame(turn)
        root.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        )
      }
      requestAnimationFrame(turn)
    })
    const turned = await recorded(page, 60)
    const peak = Math.max(...turned.widths)
    expect(peak).toBeGreaterThan(fit + (end - fit) * 0.35)
    expect(peak).toBeLessThan(end - 1)
    expect(turned.widths.at(-1)).toBeCloseTo(fit, 0)
    const jumps = turned.widths.slice(1).map((width, i) => Math.abs(width - turned.widths[i]!))
    expect(Math.max(...jumps)).toBeLessThan((end - fit) * 0.25)
    expect([zoom.animated, turned.animated]).toEqual([0, 0])
  })

  test('under reduced motion the zoom cuts, and Escape at fit passes on', async () => {
    const page = await open()
    await ready(page)
    const fit = (await box(page)).width
    await record(page, 12)
    await page.raw.evaluate(() => (window as unknown as StageWindow).stage.control.current.toggle())
    const { widths } = await recorded(page, 12)
    expect(widths.filter((width) => width > fit + 1 && width < 2099)).toEqual([])
    expect(widths.at(-1)).toBeCloseTo(2100, 0)
    const taken = await page.raw.evaluate(() => {
      const root = document.querySelector<HTMLElement>('[data-slot="photo-stage"]')!
      return [1, 2].map(
        () =>
          !root.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
          ),
      )
    })
    expect(taken).toEqual([true, false])
    expect((await box(page)).width).toBeCloseTo(fit, 0)
  })

  test('the original is asked for only past the largest step, and let go at fit', async () => {
    const page = await open()
    await ready(page)
    const shown = () =>
      page.raw.$$eval('[data-current] img[data-ready]', (imgs) =>
        (imgs as unknown as HTMLImageElement[]).map((img) => img.naturalWidth),
      )
    expect(await shown()).toEqual([2880])
    await page.raw.mouse.click(720, 450)
    await page.raw.waitForFunction(
      () => document.querySelectorAll('[data-current] img[data-ready]').length === 2,
    )
    expect(await shown()).toEqual([2880, 4200])
    const frame = await page.raw.evaluate(() => {
      const now = (window as unknown as StageWindow).stage.control.current.frame() as {
        box: DOMRect
        image: HTMLImageElement
      }
      return [Math.round(now.box.width), now.image.naturalWidth]
    })
    expect(frame).toEqual([2100, 4200])
    await page.raw.keyboard.press('Escape')
    await page.settle()
    expect(await shown()).toEqual([2880])
  })

  test('a step from 1:1 does not ask for the next original', async () => {
    const page = await open()
    await ready(page)
    await page.raw.mouse.click(720, 450)
    await page.raw.waitForFunction(
      () => document.querySelectorAll('[data-current] img[data-ready]').length === 2,
    )
    const originals = await page.raw.evaluate(async () => {
      const added: string[] = []
      const observer = new MutationObserver((records) => {
        for (const node of records.flatMap((record) => [...record.addedNodes]))
          if (node instanceof HTMLImageElement) added.push(node.src.slice(0, 18))
      })
      observer.observe(document.body, { childList: true, subtree: true })
      document
        .querySelector('[data-slot="photo-stage"]')!
        .dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
      await new Promise((resolve) => setTimeout(resolve, 200))
      return added.filter((src) => src === 'data:image/svg+xml')
    })
    expect(originals).toEqual([])
    expect(await page.raw.getAttribute('[data-current]', 'data-photo')).toBe('p3')
  })

  test('the wheel zooms about the pointer, a drag pans and does not click', async () => {
    const page = await open()
    await ready(page)
    const fit = await box(page)
    await page.raw.mouse.move(500, 400)
    await page.raw.mouse.wheel(0, -400)
    await page.raw.waitForFunction(
      () => document.querySelector<HTMLElement>('[data-current] > [data-picture]')!.style.transform,
    )
    await page.settle()
    const zoomed = await box(page)
    expect(zoomed.width).toBeGreaterThan(fit.width * 1.2)
    expect((500 - zoomed.x) / zoomed.width).toBeCloseTo((500 - fit.x) / fit.width, 2)
    await page.raw.mouse.down()
    await page.raw.mouse.move(460, 380, { steps: 4 })
    await page.raw.mouse.up()
    await page.settle()
    const panned = await box(page)
    expect(panned.width).toBeCloseTo(zoomed.width, 0)
    expect(panned.x).toBeCloseTo(zoomed.x - 40, 0)
    expect(panned.y).toBeCloseTo(zoomed.y - 20, 0)
  })

  test('compare shows four in one zoom; a click and the arrows choose the current one', async () => {
    const page = await open('?case=compare')
    const current = () => page.raw.getAttribute('[data-current]', 'data-photo')
    expect(await page.count('[data-photo]:not(.invisible)')).toBe(4)
    expect(await current()).toBe('p2')
    await page.raw.mouse.click(1100, 200)
    expect(await current()).toBe('p3')
    await page.raw.keyboard.press('ArrowRight')
    expect(await current()).toBe('p4')
    // Between two frames.
    await page.raw.mouse.click(720, 200)
    expect(await current()).toBe('p4')
    await page.raw.evaluate(() => {
      document.documentElement.dir = 'rtl'
    })
    await page.raw.keyboard.press('ArrowRight')
    expect(await current()).toBe('p5')
    await page.raw.mouse.wheel(0, -300)
    await page.settle()
    const scales = await page.raw.$$eval('[data-picture]', (nodes) =>
      nodes.map((node) => /scale\(([\d.]+)\)/.exec((node as HTMLElement).style.transform)?.[1]),
    )
    expect(Number(scales[0])).toBeGreaterThan(1.2)
    expect(new Set(scales).size).toBe(1)
  })

  test('a photo that does not load keeps its small picture and offers a retry', async () => {
    const page = await open('?case=broken')
    await page.raw.waitForSelector('[data-current] button')
    expect(await page.raw.textContent('[data-current] output')).toContain('This photo did not load')
    const small = await page.raw.$eval(`${PICTURE} img`, (img: HTMLImageElement) => [
      img.naturalWidth,
      getComputedStyle(img).visibility,
    ])
    expect(small).toEqual([320, 'visible'])
    await page.raw.evaluate(() => {
      ;(window as unknown as StageWindow).stage.repaired = true
    })
    await page.raw.click('[data-current] button')
    await page.raw.waitForSelector(SHARP)
    await page.raw.waitForFunction(() => document.querySelector('[data-current] output') === null)
    const focused = await page.raw.evaluate(
      () => document.activeElement?.getAttribute('data-slot') ?? null,
    )
    expect(focused).toBe('photo-stage')
  })
})

type Sample = { x: number; y: number; width: number; height: number }
type FlightWindow = StageWindow & {
  stage: StageWindow['stage'] & {
    closes: Promise<void>[]
    focus: Record<string, { x: number; y: number }>
  }
}

/**
 * Opens tile `p2`, presses Escape on the picture's `after`th frame and samples the picture on every
 * frame until the stage is gone: the box of the tile it ends in, the boxes, and which of them was the
 * first after the key. Counted in frames, not in time: a busy runner may draw none for 60 ms.
 */
const flyFrom = async (motion: 'reduce' | 'no-preference', after: number) => {
  const page = await openStory('photo-stage', DESKTOP_1440, motion, 'fine', '?case=grid')
  await page.raw.waitForSelector('[data-tile="p2"]')
  const seen = await page.raw.evaluate(
    (frames) =>
      new Promise<{ boxes: Sample[]; turn: number; animated: number; focused: string }>((done) => {
        let animated = 0
        const animate = Element.prototype.animate
        Element.prototype.animate = function (...args) {
          animated += 1
          return animate.apply(this, args)
        }
        const boxes: Sample[] = []
        let turn = -1
        const sample = () => {
          const picture = document.querySelector('[data-current] > [data-picture]')
          if (picture !== null) {
            const { x, y, width, height } = picture.getBoundingClientRect()
            boxes.push({ x, y, width, height })
            if (boxes.length === frames) {
              turn = frames
              picture
                .closest('[data-slot="photo-stage"]')!
                .dispatchEvent(
                  new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
                )
            }
          } else if (boxes.length > 0) {
            const focused = document.activeElement?.getAttribute('data-tile') ?? ''
            return void done({ boxes, turn, animated, focused })
          }
          requestAnimationFrame(sample)
        }
        document.querySelector<HTMLElement>('[data-tile="p2"]')!.click()
        requestAnimationFrame(sample)
      }),
    after,
  )
  const tile = await page.raw.$eval('[data-tile="p2"]', (node) => {
    const { x, y, width, height } = node.getBoundingClientRect()
    return { x, y, width, height }
  })
  return { page, tile, ...seen }
}

const near = (box: Sample, other: Sample): boolean =>
  Math.abs(box.x - other.x) < 1.5 && Math.abs(box.width - other.width) < 1.5

describe('PhotoStage from a tile', () => {
  test('close() on the fifth frame of the opening turns round without a jump and ends in the tile', async () => {
    const { boxes, turn, tile, animated, focused } = await flyFrom('no-preference', 5)
    expect(near(boxes.at(-1)!, tile)).toBe(true)
    const between = boxes.filter(
      (box) => box.width > tile.width + 2 && box.width < 1348 && !near(box, tile),
    )
    expect(between.length).toBeGreaterThanOrEqual(3)
    // A 3:2 photo at fit on this stage is 1350 px wide.
    const way = 1350 - tile.width
    const widths = boxes.slice(Math.max(0, turn - 3), turn + 4).map((box) => box.width)
    const jumps = widths.slice(1).map((width, i) => Math.abs(width - widths[i]!))
    expect(Math.max(...jumps)).toBeLessThan(way * 0.25)
    expect(Math.max(...boxes.map((box) => box.width))).toBeLessThan(1349)
    expect(animated).toBe(0)
    expect(focused).toBe('p2')
  })

  test('open, step twice, close: the picture ends in the new tile, which takes the focus', async () => {
    const page = await openStory('photo-stage', DESKTOP_1440, 'no-preference', 'fine', '?case=grid')
    await page.raw.click('[data-tile="p2"]')
    // In the opening flight: the arrow ends it where it lands, and steps.
    await page.raw.keyboard.press('ArrowRight')
    const transform = await page.raw.$eval(PICTURE, (node) => node.style.transform)
    expect(transform).toBe('')
    await page.raw.keyboard.press('ArrowRight')
    await page.raw.waitForSelector('[data-current][data-photo="p4"]')
    const ended = await page.raw.evaluate(async () => {
      const { stage } = window as unknown as FlightWindow
      const root = document.querySelector('[data-slot="photo-stage"]')!
      const escape = () =>
        root.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        )
      const picture = document.querySelector('[data-current] > [data-picture]')!
      escape()
      escape()
      const same = stage.closes[0] === stage.closes[1]
      await stage.closes[0]
      const at = picture.getBoundingClientRect()
      const tile = document.querySelector('[data-tile="p4"]')!.getBoundingClientRect()
      return { same, off: [at.x - tile.x, at.y - tile.y, at.width - tile.width] }
    })
    expect(ended.same).toBe(true)
    for (const off of ended.off) expect(Math.abs(off)).toBeLessThan(1.5)
    await page.raw.waitForSelector('[data-slot="photo-stage"]', { state: 'detached' })
    expect(await page.raw.evaluate(() => document.activeElement?.getAttribute('data-tile'))).toBe(
      'p4',
    )
  })

  test('under reduced motion both ways cut', async () => {
    const { boxes, animated } = await flyFrom('reduce', 5)
    expect(new Set(boxes.map((box) => box.width)).size).toBe(1)
    expect(animated).toBe(0)
  })

  test('with keepZoom, three steps at 1:1 stand at each photo focus point', async () => {
    const page = await open('?case=keep')
    await ready(page)
    await page.raw.evaluate(() => (window as unknown as StageWindow).stage.control.current.actual())
    // The next two originals come ahead.
    await page.raw.waitForFunction(() =>
      ['p3', 'p4'].every(
        (id) => document.querySelectorAll(`[data-photo="${id}"] img[data-ready]`).length === 2,
      ),
    )
    for (const id of ['p3', 'p4', 'p5']) {
      await page.raw.keyboard.press('ArrowRight')
      await page.raw.waitForSelector(`[data-current][data-photo="${id}"] img[data-ready]`)
      await page.settle()
      const seen = await page.raw.evaluate((photo) => {
        const { stage } = window as unknown as FlightWindow
        const frame = document.querySelector('[data-current]')!.getBoundingClientRect()
        const at = document
          .querySelector('[data-current] > [data-picture]')!
          .getBoundingClientRect()
        const axis = (focus: number, start: number, size: number, from: number, box: number) => {
          // Where the middle of the frame is on the picture, and where a clamped focus would be.
          const reach = box / 2 / size
          return [(start + box / 2 - from) / size, Math.min(1 - reach, Math.max(reach, focus))]
        }
        const point = stage.focus[photo]!
        return {
          x: axis(point.x, frame.x, at.width, at.x, frame.width),
          y: axis(point.y, frame.y, at.height, at.y, frame.height),
          long: Math.max(at.width, at.height),
        }
      }, id)
      expect(seen.long).toBeCloseTo(2100, 0)
      // An axis the picture does not fill stays centred.
      for (const [at, want] of [seen.x, seen.y])
        expect(at).toBeCloseTo(Math.abs(want! - 0.5) > 0.5 ? 0.5 : want!, 2)
    }
    await page.raw.keyboard.press('Escape')
    await page.settle()
    expect(await page.count('[data-photo] img[src^="data:image/svg"]')).toBe(0)
  })
})
