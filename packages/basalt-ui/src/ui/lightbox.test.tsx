import { act, cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import { useEffect, useState } from 'react'
import { IntlScope } from '../core/provider-props'
import { Lightbox, lightboxParts } from './lightbox'
import type { LightboxItem, LightboxProps } from './lightbox'

afterEach(cleanup)

const photos: LightboxItem[] = [
  { src: 'one.png', alt: 'Step one', caption: 'Mix the dough' },
  { src: 'two.png', alt: 'Step two', caption: 'Let it rest', thumb: 'two-small.png' },
  { src: 'three.png', alt: 'Step three' },
]

/** The caller's side: a page that holds `open` and `index` the way the docs show. */
function Page({ start = 0, thumbnails }: { start?: number; thumbnails?: boolean }) {
  const [shown, setShown] = useState<number | null>(start)
  return (
    <Lightbox
      label="Step photos"
      items={photos}
      open={shown !== null}
      index={shown ?? 0}
      onIndexChange={setShown}
      onOpenChange={(open) => !open && setShown(null)}
      {...(thumbnails === undefined ? {} : { thumbnails })}
    />
  )
}

const popup = (): HTMLElement => {
  const el = document.querySelector<HTMLElement>('[data-name="lightbox"]')
  if (el === null) throw new Error('no lightbox open')
  return el
}
const shownSrc = (): string | null =>
  document.querySelector('[data-name="lightbox"] figure img')?.getAttribute('src') ?? null
const position = (): string | undefined =>
  document.querySelector('[aria-live="polite"]')?.textContent ?? undefined
const button = (name: string): HTMLButtonElement => {
  const el = [...document.querySelectorAll<HTMLButtonElement>('button')].find(
    (b) => b.getAttribute('aria-label') === name,
  )
  if (el === undefined) throw new Error(`no button ${name}`)
  return el
}

describe('lightbox', () => {
  test('closed it renders nothing; open it is a named dialog on the picture with its caption', () => {
    const { rerender } = render(
      <Lightbox
        label="Step photos"
        items={photos}
        open={false}
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(document.querySelector('[data-name="lightbox"]')).toBeNull()
    rerender(
      <Lightbox
        label="Step photos"
        items={photos}
        open
        index={1}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(popup().getAttribute('role')).toBe('dialog')
    expect(popup().textContent).toContain('Step photos')
    expect(shownSrc()).toBe('two.png')
    expect(popup().querySelector('figcaption')?.textContent).toBe('Let it rest')
    expect(position()).toBe('2 of 3')
  })

  test('no pictures renders nothing', () => {
    render(
      <Lightbox
        label="x"
        items={[]}
        open
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(document.querySelector('[data-name="lightbox"]')).toBeNull()
  })

  test('the arrow keys, Home and End page and stop at the ends', () => {
    render(<Page />)
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(shownSrc()).toBe('two.png')
    fireEvent.keyDown(popup(), { key: 'End' })
    expect(shownSrc()).toBe('three.png')
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(shownSrc()).toBe('three.png')
    fireEvent.keyDown(popup(), { key: 'ArrowLeft' })
    expect(shownSrc()).toBe('two.png')
    fireEvent.keyDown(popup(), { key: 'Home' })
    expect(shownSrc()).toBe('one.png')
    fireEvent.keyDown(popup(), { key: 'ArrowLeft' })
    expect(shownSrc()).toBe('one.png')
  })

  test('previous and next buttons page, and are disabled at the ends', () => {
    render(<Page />)
    expect(
      button('Previous').hasAttribute('disabled') || button('Previous').dataset['disabled'],
    ).toBeTruthy()
    fireEvent.click(button('Next'))
    expect(shownSrc()).toBe('two.png')
    fireEvent.click(button('Next'))
    expect(shownSrc()).toBe('three.png')
    expect(
      button('Next').hasAttribute('disabled') || button('Next').dataset['disabled'],
    ).toBeTruthy()
    fireEvent.click(button('Previous'))
    expect(shownSrc()).toBe('two.png')
  })

  test('a sideways swipe pages, a short or mostly vertical drag does not', () => {
    render(<Page start={1} />)
    const stage = popup().querySelector('figure') as HTMLElement
    const drag = (dx: number, dy: number): void => {
      fireEvent.pointerDown(stage, { clientX: 200, clientY: 200, pointerId: 1, isPrimary: true })
      fireEvent.pointerUp(stage, {
        clientX: 200 + dx,
        clientY: 200 + dy,
        pointerId: 1,
        isPrimary: true,
      })
    }
    drag(-10, 0)
    expect(shownSrc()).toBe('two.png')
    drag(-80, 70)
    expect(shownSrc()).toBe('two.png')
    drag(-80, 0)
    expect(shownSrc()).toBe('three.png')
    drag(90, 10)
    expect(shownSrc()).toBe('two.png')
  })

  test('thumbnails name the picture, mark the shown one and jump to it', () => {
    render(<Page />)
    const strip = document.querySelector('ul[aria-label="Pictures"]')
    expect(strip?.querySelectorAll('button')).toHaveLength(3)
    expect(strip?.querySelectorAll('img')[1]?.getAttribute('src')).toBe('two-small.png')
    expect(button('Step one').getAttribute('aria-current')).toBe('true')
    fireEvent.click(button('Step three'))
    expect(shownSrc()).toBe('three.png')
    expect(button('Step three').getAttribute('aria-current')).toBe('true')
    expect(position()).toBe('3 of 3')
  })

  test('thumbnails load lazily and decode async; the shown picture is not lazy', () => {
    render(<Page />)
    const thumbs = [...document.querySelectorAll<HTMLImageElement>('ul[aria-label="Pictures"] img')]
    expect(thumbs).toHaveLength(3)
    for (const img of thumbs) {
      expect(img.getAttribute('loading')).toBe('lazy')
      expect(img.getAttribute('decoding')).toBe('async')
    }
    expect(
      document.querySelector('[data-name="lightbox"] figure img')?.getAttribute('loading'),
    ).toBeNull()
  })

  test('the strip and the buttons are off for a single picture; thumbnails={false} hides the strip', () => {
    render(
      <Lightbox
        label="One"
        items={[photos[0] as LightboxItem]}
        open
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(document.querySelector('ul[aria-label="Pictures"]')).toBeNull()
    cleanup()
    render(<Page thumbnails={false} />)
    expect(document.querySelector('ul[aria-label="Pictures"]')).toBeNull()
  })

  test('one picture draws neither arrow nor counter; two keep both', () => {
    const { unmount } = render(
      <Lightbox
        label="One"
        items={[photos[0] as LightboxItem]}
        open
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(document.querySelector('[data-name="lightbox"] [aria-label="Previous"]')).toBeNull()
    expect(document.querySelector('[data-name="lightbox"] [aria-label="Next"]')).toBeNull()
    expect(document.querySelector('[aria-live="polite"]')).toBeNull()
    expect(shownSrc()).toBe('one.png')
    unmount()
    render(<Page />)
    expect(button('Previous')).toBeDefined()
    expect(button('Next')).toBeDefined()
    expect(position()).toBe('1 of 3')
  })

  test('Escape and the corner close ask the caller to close', () => {
    const closed: boolean[] = []
    render(
      <Lightbox
        label="x"
        items={photos}
        open
        index={0}
        onIndexChange={() => undefined}
        onOpenChange={(open) => closed.push(open)}
      />,
    )
    fireEvent.click(document.querySelector('[data-slot="dialog-close"]') as HTMLElement)
    fireEvent.keyDown(popup(), { key: 'Escape' })
    expect(closed).toEqual([false, false])
  })

  test('an index past the end shows the last picture', () => {
    render(
      <Lightbox
        label="x"
        items={photos}
        open
        index={9}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />,
    )
    expect(shownSrc()).toBe('three.png')
  })

  test('the counter and the strip name read from the messages the app overrides', () => {
    render(
      <IntlScope locale="de" messages={{ 'lightbox.pictures': 'Bilder' }}>
        <Page />
      </IntlScope>,
    )
    expect(document.querySelector('ul[aria-label="Bilder"]')).not.toBeNull()
  })

  test('every slot it renders is listed', () => {
    render(<Page />)
    const own = [...document.querySelectorAll('[data-name]')]
      .map((el) => el.getAttribute('data-name') ?? '')
      .filter((name) => name in lightboxParts)
    expect(own).toEqual(['lightbox'])
    expect(popup().getAttribute('data-slot')).toBe(lightboxParts.lightbox)
  })

  test('in a right-to-left page the arrows follow the reading direction', async () => {
    document.documentElement.style.direction = 'rtl'
    try {
      render(<Page />)
      await act(async () => {})
      fireEvent.keyDown(popup(), { key: 'ArrowLeft' })
      expect(shownSrc()).toBe('two.png')
    } finally {
      document.documentElement.style.direction = ''
    }
  })
})

/** A viewer on photo `index` with the optional props under test; the caller holds the index. */
function Viewer(props: Partial<LightboxProps> & { start?: number }) {
  const { start = 0, ...rest } = props
  const [at, setAt] = useState(start)
  return (
    <Lightbox
      label="Photos"
      items={rich}
      open
      index={at}
      onIndexChange={setAt}
      onOpenChange={() => undefined}
      {...rest}
    />
  )
}

const rich: LightboxItem[] = [
  {
    src: 'a.jpg',
    alt: 'A',
    srcSet: 'a-800.jpg 800w, a-1600.jpg 1600w',
    sizes: '90vw',
    thumb: 'a-t.jpg',
    thumbSrcSet: 'a-t.jpg 1x, a-t2.jpg 2x',
  },
  { src: 'b.jpg', alt: 'B', srcSet: 'b-800.jpg 800w, b-1600.jpg 1600w' },
  { src: 'c.jpg', alt: 'C' },
]
const stageImg = (): HTMLImageElement =>
  document.querySelector('[data-name="lightbox"] figure img') as HTMLImageElement
const tap = (stage: Element, pointerType = 'touch', dx = 0, dy = 0): void => {
  fireEvent.pointerDown(stage, {
    clientX: 100,
    clientY: 100,
    pointerId: 1,
    isPrimary: true,
    pointerType,
  })
  fireEvent.pointerUp(stage, {
    clientX: 100 + dx,
    clientY: 100 + dy,
    pointerId: 1,
    isPrimary: true,
    pointerType,
  })
}

describe('lightbox: what a public photo viewer adds', () => {
  test('actions draw in the header, beside the counter and the close', () => {
    render(<Viewer actions={<button type="button">Like</button>} />)
    expect(popup().querySelector('[data-lightbox="header"]')?.textContent).toContain('Like')
  })

  test('srcSet and sizes reach the stage; sizes default to the viewport; thumbSrcSet reaches the thumbnail', () => {
    render(<Viewer />)
    expect(stageImg().getAttribute('srcset')).toBe('a-800.jpg 800w, a-1600.jpg 1600w')
    expect(stageImg().getAttribute('sizes')).toBe('90vw')
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(stageImg().getAttribute('sizes')).toBe('100vw')
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(stageImg().getAttribute('srcset')).toBeNull()
    expect(stageImg().getAttribute('sizes')).toBeNull()
    const thumb = document.querySelector('ul[aria-label="Pictures"] img') as HTMLImageElement
    expect(thumb.getAttribute('srcset')).toBe('a-t.jpg 1x, a-t2.jpg 2x')
    expect(thumb.getAttribute('src')).toBe('a-t.jpg')
  })

  test('the neighbour fetch uses the same srcset and sizes', () => {
    const made: { src: string; srcset: string; sizes: string }[] = []
    const Native = globalThis.Image
    class Probe {
      src = ''
      srcset = ''
      sizes = ''
      constructor() {
        made.push(this)
      }
    }
    globalThis.Image = Probe as unknown as typeof Image
    try {
      render(<Viewer />)
    } finally {
      globalThis.Image = Native
    }
    expect(made).toEqual([
      { src: 'b.jpg', srcset: 'b-800.jpg 800w, b-1600.jpg 1600w', sizes: '100vw' },
    ])
  })

  test('decodes both neighbours', () => {
    const decoded: string[] = []
    const Native = globalThis.Image
    class Probe {
      src = ''
      decode(): Promise<void> {
        decoded.push(this.src)
        return Promise.resolve()
      }
    }
    globalThis.Image = Probe as unknown as typeof Image
    try {
      render(<Viewer start={1} />)
    } finally {
      globalThis.Image = Native
    }
    expect(decoded).toEqual(
      rich
        .slice(0, 3)
        .map((item) => item.src)
        .filter((_, i) => i !== 1),
    )
  })

  test('renderImage draws the stage and each thumbnail, and the stage starts over per picture', () => {
    const roles: string[] = []
    let mounts = 0
    const Retrying = ({ src }: { src: string | undefined }) => {
      useEffect(() => {
        mounts += 1
      }, [])
      return <img src={src} alt="own" />
    }
    render(
      <Viewer
        renderImage={(props, role) => {
          roles.push(role)
          return <Retrying src={props.src} />
        }}
      />,
    )
    expect(roles).toContain('stage')
    expect(roles).toContain('thumb')
    expect(document.querySelectorAll('[data-name="lightbox"] img[alt="own"]')).toHaveLength(4)
    const before = mounts
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(mounts).toBe(before + 1)
  })

  test('onKeyDown runs first and preventDefault keeps the built-in paging out of it', () => {
    const seen: string[] = []
    render(
      <Viewer
        onKeyDown={(event) => {
          seen.push(event.key)
          if (event.key === 'ArrowRight') event.preventDefault()
        }}
      />,
    )
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(stageImg().getAttribute('src')).toBe('a.jpg')
    fireEvent.keyDown(popup(), { key: 'End' })
    expect(stageImg().getAttribute('src')).toBe('c.jpg')
    expect(seen).toEqual(['ArrowRight', 'End'])
  })

  test('Escape arrives with its reason, so a caller can close its help panel first', () => {
    const asked: string[] = []
    render(
      <Viewer
        onOpenChange={(open, details) => {
          asked.push(`${open}:${details.reason}`)
        }}
      >
        <div data-help>help</div>
      </Viewer>,
    )
    expect(popup().querySelector('[data-help]')).not.toBeNull()
    fireEvent.keyDown(popup(), { key: 'Escape' })
    expect(asked).toEqual(['false:escape-key'])
  })

  test('tapTogglesChrome: a touch tap hides and shows the chrome, a mouse click and a drag do not', async () => {
    const changes: boolean[] = []
    render(<Viewer tapTogglesChrome onChromeChange={(c) => changes.push(c)} />)
    const stage = popup().querySelector('figure') as HTMLElement
    expect(popup().dataset['chrome']).toBe('shown')
    tap(stage, 'mouse')
    tap(stage, 'touch', 4, 40)
    expect(popup().dataset['chrome']).toBe('shown')
    await doubleTapWait()
    expect(popup().dataset['chrome']).toBe('shown')
    tap(stage)
    expect(popup().dataset['chrome']).toBe('shown')
    await doubleTapWait()
    expect(popup().dataset['chrome']).toBe('hidden')
    expect(popup().querySelector('[data-lightbox="header"]')?.hasAttribute('inert')).toBe(true)
    expect(popup().querySelector('ul[aria-label="Pictures"]')?.hasAttribute('inert')).toBe(true)
    tap(stage)
    await doubleTapWait()
    expect(popup().dataset['chrome']).toBe('shown')
    expect(changes).toEqual([false, true])
  })

  test('without tapTogglesChrome a tap does nothing; chrome is controllable', () => {
    const { rerender } = render(<Viewer />)
    tap(popup().querySelector('figure') as HTMLElement)
    expect(popup().dataset['chrome']).toBe('shown')
    rerender(<Viewer chrome={false} />)
    expect(popup().dataset['chrome']).toBe('hidden')
  })

  test('swipeDownToClose: a long mostly-vertical drag closes with the swipe-down reason; off it does not', () => {
    const asked: string[] = []
    const onOpenChange: LightboxProps['onOpenChange'] = (open, details) => {
      asked.push(`${open}:${details.reason}`)
    }
    const { rerender } = render(<Viewer onOpenChange={onOpenChange} />)
    tap(popup().querySelector('figure') as HTMLElement, 'touch', 0, 200)
    expect(asked).toEqual([])
    rerender(<Viewer swipeDownToClose onOpenChange={onOpenChange} />)
    const stage = popup().querySelector('figure') as HTMLElement
    expect(stage.className).toContain('touch-pinch-zoom')
    expect(stage.className).not.toContain('touch-pan-y')
    tap(stage, 'touch', 0, 40)
    tap(stage, 'touch', 120, 130)
    expect(asked).toEqual([])
    tap(stage, 'mouse', 10, 150)
    expect(asked).toEqual([])
    tap(stage, 'touch', 10, 150)
    expect(asked).toEqual(['false:swipe-down'])
  })

  test('the strip toggles at runtime and the shown frame is scrolled into view when it returns', () => {
    const seen: number[] = []
    const scroll = Element.prototype.scrollIntoView
    Element.prototype.scrollIntoView = function (this: Element) {
      seen.push([...(this.parentElement?.children ?? [])].indexOf(this))
    }
    try {
      const { rerender } = render(<Viewer start={2} thumbnails={false} />)
      expect(document.querySelector('ul[aria-label="Pictures"]')).toBeNull()
      rerender(<Viewer start={2} thumbnails />)
      expect(button('C').getAttribute('aria-current')).toBe('true')
      expect(seen).toContain(2)
    } finally {
      Element.prototype.scrollIntoView = scroll
    }
  })
})

/** Longer than the wait for a second tap. */
const doubleTapWait = (): Promise<void> => act(() => Bun.sleep(320))

/** Runs `body` with the page pinch-zoomed to `scale`. */
function zoomedTo(scale: number, body: () => void): void {
  const own = Object.getOwnPropertyDescriptor(window, 'visualViewport')
  const viewport = Object.assign(new EventTarget(), { scale })
  Object.defineProperty(window, 'visualViewport', { configurable: true, value: viewport })
  try {
    body()
  } finally {
    if (own) Object.defineProperty(window, 'visualViewport', own)
    else Reflect.deleteProperty(window, 'visualViewport')
  }
}

describe('lightbox: what a fixed black photo viewer needs', () => {
  test('arrows can be left out, always or on a coarse pointer', () => {
    const { rerender } = render(<Viewer arrows="never" />)
    expect(popup().querySelector('[aria-label="Previous"], [aria-label="Next"]')).toBeNull()
    fireEvent.keyDown(popup(), { key: 'ArrowRight' })
    expect(stageImg().getAttribute('src')).toBe('b.jpg')
    rerender(<Viewer arrows="fine" />)
    expect(button('Previous').className).toContain('pointer-coarse:hidden')
    expect(button('Next').className).toContain('pointer-coarse:hidden')
  })

  test('arrowsAtEnds hidden: the arrow with nowhere to go is invisible in its place', () => {
    render(<Viewer arrowsAtEnds="hidden" />)
    expect(button('Previous').className).toContain('invisible')
    expect(button('Next').className).not.toContain('invisible')
    button('Next').focus()
    fireEvent.keyDown(popup(), { key: 'End' })
    expect(button('Next').className).toContain('invisible')
    expect(button('Previous').className).not.toContain('invisible')
    expect(document.activeElement).toBe(popup())
  })

  test('labelHidden keeps the name for assistive tech only', () => {
    render(<Viewer labelHidden />)
    const title = popup().querySelector('[data-slot="dialog-title"]') as HTMLElement
    expect(title.className).toContain('sr-only')
    expect(popup().getAttribute('aria-labelledby')).toBe(title.id)
  })

  test('variant stage re-points surface and ink, and tints the own buttons', () => {
    render(<Viewer variant="stage" />)
    expect(popup().dataset['variant']).toBe('stage')
    expect(popup().className).toContain('[--basalt-raised:black]')
    expect(popup().className).toContain('[--basalt-ink:white]')
    // App controls inside the stage read these too: none may keep its light-scheme value.
    for (const token of ['field', 'segment', 'inset', 'card-face', 'good', 'warn', 'bad', 'info']) {
      expect(popup().className).toContain(`[--basalt-${token}:`)
    }
    for (const name of ['Previous', 'Next', 'Close']) {
      expect(button(name).className).toContain('bg-foreground/10')
    }
  })

  test('a double tap toggles nothing', async () => {
    render(<Viewer tapTogglesChrome />)
    const stage = popup().querySelector('figure') as HTMLElement
    tap(stage)
    tap(stage)
    await doubleTapWait()
    expect(popup().dataset['chrome']).toBe('shown')
  })

  test('a second finger calls the gesture off', () => {
    render(<Viewer />)
    const stage = popup().querySelector('figure') as HTMLElement
    const finger = { pointerType: 'touch', pointerId: 1, isPrimary: true }
    fireEvent.pointerDown(stage, { ...finger, clientX: 200, clientY: 0 })
    fireEvent.pointerDown(stage, { ...finger, pointerId: 2, isPrimary: false })
    fireEvent.pointerUp(stage, { ...finger, clientX: 0, clientY: 0 })
    expect(stageImg().getAttribute('src')).toBe('a.jpg')
  })

  test('while pinch-zoomed no drag pages or closes, no tap toggles, and the finger pans', async () => {
    const asked: boolean[] = []
    let stage: HTMLElement | null = null
    zoomedTo(2, () => {
      render(<Viewer tapTogglesChrome swipeDownToClose onOpenChange={(o) => asked.push(o)} />)
      stage = popup().querySelector('figure') as HTMLElement
      expect(stage.className).toContain('touch-auto')
      tap(stage, 'touch', -200, 0)
      tap(stage, 'touch', 0, 200)
      tap(stage)
    })
    await doubleTapWait()
    expect(stageImg().getAttribute('src')).toBe('a.jpg')
    expect(asked).toEqual([])
    expect(popup().dataset['chrome']).toBe('shown')
  })

  test('pinch zoom stays open on the picture', () => {
    render(<Viewer />)
    expect((popup().querySelector('figure') as HTMLElement).className).toContain('touch-pinch-zoom')
  })

  test('thumbShape ratio and thumbSize sm: the thumbnail keeps the picture ratio at 40 px', () => {
    const items = [
      { src: 'a.jpg', alt: 'A', ratio: 1.5 },
      { src: 'b.jpg', alt: 'B', ratio: 0.75 },
    ]
    render(<Viewer items={items} thumbShape="ratio" thumbSize="sm" />)
    expect(button('A').style.aspectRatio).toContain('1.5')
    expect(button('B').style.aspectRatio).toContain('0.75')
    expect(button('A').className).not.toContain('w-(--basalt-lightbox-thumb)')
    expect(strip().className).toContain('[--basalt-lightbox-thumb:--spacing(10)]')
  })
})

const images = (): number => document.querySelectorAll('[data-name="lightbox"] img').length
const strip = (): HTMLElement => document.querySelector('ul[aria-label="Pictures"]') as HTMLElement
const pointer = (clientX: number, buttons = 1) => ({
  clientX,
  pointerId: 1,
  isPrimary: true,
  button: 0,
  buttons,
})

describe('lightbox: a large gallery', () => {
  const many: LightboxItem[] = Array.from({ length: 10_000 }, (_, i) => ({
    src: `${i}.jpg`,
    alt: `Picture ${i + 1}`,
  }))
  test('the strip draws only the thumbnails around the shown one', () => {
    render(<Viewer items={many} start={5000} />)
    expect(images()).toBeLessThan(300)
    expect(position()).toBe('5,001 of 10,000')
    expect(button('Picture 5001').getAttribute('aria-current')).toBe('true')
    fireEvent.keyDown(popup(), { key: 'End' })
    expect(images()).toBeLessThan(300)
    expect(button('Picture 10000').getAttribute('aria-current')).toBe('true')
  })

  test('a scroll of the strip draws the thumbnails it arrives at', () => {
    render(<Viewer items={many} />)
    Object.defineProperty(strip(), 'clientWidth', { value: 640 })
    strip().scrollLeft = 64 * 3000
    fireEvent.scroll(strip())
    expect(button('Picture 3000').getAttribute('aria-current')).toBe('false')
    expect(images()).toBeLessThan(300)
  })

  test('a focused thumbnail that leaves the window hands its focus to the viewer', () => {
    render(<Viewer items={many} start={5000} />)
    button('Picture 5001').focus()
    fireEvent.keyDown(button('Picture 5001'), { key: 'End' })
    expect(document.activeElement).toBe(popup())
  })

  test('a list that shrinks under a scrolled strip still draws thumbnails', () => {
    const view = (items: LightboxItem[]) => (
      <Lightbox
        label="x"
        items={items}
        open
        index={50}
        onIndexChange={() => undefined}
        onOpenChange={() => undefined}
      />
    )
    const { rerender } = render(view(many))
    Object.defineProperty(strip(), 'clientWidth', { value: 640 })
    strip().scrollLeft = 64 * 9000
    fireEvent.scroll(strip())
    rerender(view(many.slice(0, 6000)))
    expect(strip().querySelectorAll('button').length).toBeGreaterThan(0)
  })

  test('a drag along the strip changes the picture and its closing click does not', () => {
    render(<Viewer items={many} start={100} />)
    const start = button('Picture 101')
    fireEvent.pointerDown(start, pointer(400))
    fireEvent.pointerMove(start, pointer(395))
    expect(stageImg().getAttribute('src')).toBe('100.jpg')
    fireEvent.pointerMove(start, pointer(400 - 64 * 5))
    expect(stageImg().getAttribute('src')).toBe('105.jpg')
    fireEvent.pointerMove(start, pointer(400 + 64 * 2))
    expect(stageImg().getAttribute('src')).toBe('98.jpg')
    fireEvent.click(button('Picture 104'))
    expect(stageImg().getAttribute('src')).toBe('98.jpg')
    fireEvent.click(button('Picture 104'))
    expect(stageImg().getAttribute('src')).toBe('103.jpg')
    // A touch drag ends without a click: the next key press on a thumbnail still counts.
    fireEvent.pointerDown(strip(), pointer(400))
    fireEvent.pointerMove(strip(), pointer(400 - 64))
    fireEvent.keyDown(button('Picture 101'), { key: 'Enter' })
    fireEvent.click(button('Picture 101'))
    expect(stageImg().getAttribute('src')).toBe('100.jpg')
  })

  test('a drag released outside the strip ends; a plain move does not page', () => {
    render(<Viewer items={many} start={100} />)
    fireEvent.pointerDown(strip(), pointer(400))
    fireEvent.pointerMove(strip(), pointer(200, 0))
    fireEvent.pointerMove(strip(), pointer(100))
    expect(stageImg().getAttribute('src')).toBe('100.jpg')
  })
})
