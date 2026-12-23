/**
 * `PanelRail`: an icon rail beside the screen with one panel at a time. Closed by default, the open
 * panel is whatever its handle holds (so a device store remembers it), `useRailLink` opens a linked
 * panel for the visit without storing it, a badge counts, Escape closes back to the rail's button, a
 * room of 1280 px is pushed and a narrower one is floated over, the width is the reader's, and below
 * the medium size class the open panel is a bottom sheet. The geometry and the motion are
 * `tests/layout/panel-rail.layout.test.ts`'s.
 */
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, mock, test } from 'bun:test'
import { existsSync, readFileSync } from 'node:fs'
import { dirname, join, relative } from 'node:path'
import { useState } from 'react'
import { persisted } from '../core/persisted'
import { useControl } from '../core/use-control'
import { SIZE_CLASSES } from '../tokens/size-classes'
import { resolveAsideDocking } from './core/docking'
import { installLayoutDoubles, resizeTo, restoreLayoutDoubles, setWidth } from './page.test-support'
import { PanelRail, RAIL_CHROME, RAIL_SHEET, useRailLink } from './panel-rail'
import type { PanelRailState, RailPanel } from './panel-rail'

const originalMatchMedia = window.matchMedia
let viewport = 1440

beforeAll(async () => {
  installLayoutDoubles()
  // The chunks the frame asks for after its first paint: already here, so each test reads them at once.
  await Promise.all([RAIL_CHROME.load(), RAIL_SHEET.load()])
})
afterAll(restoreLayoutDoubles)

beforeEach(() => {
  viewport = 1440
  setWidth(1440)
  window.matchMedia = (query: string): MediaQueryList => {
    const minEm = Number(/min-width: ([\d.]+)em/.exec(query)?.[1])
    return {
      get matches() {
        return viewport >= minEm * 16
      },
      media: query,
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as MediaQueryList
  }
})

afterEach(() => {
  cleanup()
  localStorage.clear()
  window.matchMedia = originalMatchMedia
})

const Glyph = (props: { className?: string }) => <svg {...props} />

const PANELS: readonly RailPanel[] = [
  {
    id: 'people',
    label: 'People',
    description: 'Who is at the table',
    shortcut: 'P',
    icon: Glyph,
    badge: { count: 2, label: '2 spectators' },
    render: () => <input aria-label="Name" />,
  },
  { id: 'topics', label: 'Topics', icon: Glyph, badge: 0, render: () => <p>the queue</p> },
  {
    id: 'insights',
    label: 'Insights',
    icon: Glyph,
    badge: { dot: true, label: 'New figures' },
    render: () => <p>the figures</p>,
  },
  { id: 'feedback', label: 'Feedback', render: () => <p>the form</p> },
]

let keys = 0
const store = () =>
  persisted(`rail-test-${(keys += 1)}`, {
    version: 1,
    initial: '',
    schema: {
      '~standard': {
        validate: (value: unknown) =>
          typeof value === 'string' ? { value } : { issues: [{ message: 'not a string' }] },
      },
    },
  })

type HarnessProps = {
  state: PanelRailState
  link?: string
  onEscape?: () => void
  present?: 'auto' | 'popup' | 'sheet'
}

/** The rail with an app's own opener, as a keyboard command or a help button would drive it. */
function Harness({ state, link, onEscape, present }: HarnessProps) {
  const linked = useRailLink(state, link, PANELS)
  const [, set] = useControl(linked)
  const [clicks, setClicks] = useState(0)
  return (
    <PanelRail
      aria-label="Panels"
      panels={PANELS}
      state={linked}
      {...(onEscape !== undefined && { onEscape })}
      {...(present !== undefined && { present })}
    >
      <button type="button" onClick={() => set('feedback')}>
        Help
      </button>
      <button type="button" onClick={() => setClicks(clicks + 1)}>
        the table
      </button>
    </PanelRail>
  )
}

const rail = () => screen.queryByRole('toolbar', { name: 'Panels' })
const button = (name: string) => screen.getByRole('button', { name })
const panel = (name: string) => screen.queryByRole('complementary', { name })
const shown = () =>
  Array.from(document.querySelectorAll('[data-slot="panel-rail-panel"]'), (el) =>
    el.getAttribute('data-panel'),
  )
const press = (element: Element, key: string) => fireEvent.keyDown(element, { key })

describe('PanelRail: one panel at a time', () => {
  test('the strip is a navigation landmark named by the rail, so a page with a rail has no region finding', () => {
    render(<Harness state={store()} />)
    const nav = screen.getByRole('navigation', { name: 'Panels' })
    expect(nav.getAttribute('data-slot')).toBe('panel-rail-strip')
    expect(nav.contains(rail())).toBe(true)
  })

  test('a device starts with none open; opening one swaps, never stacks; the open one closes', () => {
    render(<Harness state={store()} />)
    expect(shown()).toEqual([])
    expect(button('People').getAttribute('aria-pressed')).toBe('false')
    fireEvent.click(button('People'))
    expect(shown()).toEqual(['people'])
    expect(button('People').getAttribute('aria-pressed')).toBe('true')
    fireEvent.click(button('Topics'))
    expect(shown()).toEqual(['topics'])
    expect(screen.getByText('the queue')).toBeTruthy()
    fireEvent.click(button('Topics'))
    expect(shown()).toEqual([])
  })

  test('the open panel is remembered on the device by its handle', () => {
    const state = store()
    render(<Harness state={state} />)
    fireEvent.click(button('Insights'))
    cleanup()
    render(<Harness state={state} />)
    expect(shown()).toEqual(['insights'])
  })

  test('a panel without an icon has no button and opens from the app', () => {
    render(<Harness state={store()} />)
    expect(screen.queryByRole('button', { name: 'Feedback' })).toBeNull()
    fireEvent.click(button('Help'))
    expect(panel('Feedback')).toBeTruthy()
  })

  test('the shortcut is named on the button', () => {
    render(<Harness state={store()} />)
    expect(button('People').getAttribute('aria-keyshortcuts')).toBe('P')
  })

  test('another panel starts at the top of the body', () => {
    render(<Harness state={store()} />)
    fireEvent.click(button('People'))
    const body = () =>
      document.querySelector('[data-slot="panel-rail-panel"] [data-slot="scroll-area"]')!
    body().scrollTop = 120
    fireEvent.click(button('Topics'))
    expect(body().scrollTop).toBe(0)
  })
})

describe('PanelRail: badges', () => {
  const description = (name: string): string | null => {
    const id = button(name).getAttribute('aria-describedby')
    return id === null ? null : document.getElementById(id)!.textContent
  }

  test('a count and a dot describe their button; nothing to count draws nothing', () => {
    render(<Harness state={store()} />)
    expect(description('People')).toBe('2 spectators')
    expect(description('Insights')).toBe('New figures')
    expect(description('Topics')).toBeNull()
    expect(document.querySelectorAll('[data-slot="panel-rail-badge"]')).toHaveLength(2)
  })
})

describe('PanelRail: the linked panel', () => {
  test('a link opens its panel for the visit and stores nothing', () => {
    const state = store()
    render(<Harness state={state} link="insights" />)
    expect(shown()).toEqual(['insights'])
    cleanup()
    render(<Harness state={state} />)
    expect(shown()).toEqual([])
  })

  test('once the reader picks, the link no longer holds', () => {
    render(<Harness state={store()} link="insights" />)
    fireEvent.click(button('Insights'))
    expect(shown()).toEqual([])
    fireEvent.click(button('Topics'))
    expect(shown()).toEqual(['topics'])
  })

  test('a link that changes holds again, whatever was picked before it', () => {
    const state = store()
    const { rerender } = render(<Harness state={state} link="insights" />)
    fireEvent.click(button('Topics'))
    rerender(<Harness state={state} link="people" />)
    expect(shown()).toEqual(['people'])
    fireEvent.click(button('People'))
    expect(shown()).toEqual([])
  })

  test('a link that names no panel falls back to the stored one', () => {
    const state = store()
    render(<Harness state={state} />)
    fireEvent.click(button('People'))
    cleanup()
    render(<Harness state={state} link="summary" />)
    expect(shown()).toEqual(['people'])
  })
})

describe('PanelRail: Escape', () => {
  test('inside the panel it closes and focus returns to its button', () => {
    render(<Harness state={store()} />)
    fireEvent.click(button('Topics'))
    const close = button('Close panel')
    close.focus()
    press(close, 'Escape')
    expect(shown()).toEqual([])
    expect(document.activeElement).toBe(button('Topics'))
  })

  test('in a field the first Escape only leaves the field', () => {
    render(<Harness state={store()} />)
    fireEvent.click(button('People'))
    const field = screen.getByLabelText('Name')
    field.focus()
    press(field, 'Escape')
    expect(shown()).toEqual(['people'])
    expect(document.activeElement).not.toBe(field)
  })

  test('a second Escape then closes it', () => {
    render(<Harness state={store()} />)
    fireEvent.click(button('People'))
    const field = screen.getByLabelText('Name')
    field.focus()
    press(field, 'Escape')
    expect(document.activeElement).toBe(panel('People'))
    press(document.activeElement!, 'Escape')
    expect(shown()).toEqual([])
    expect(document.activeElement).toBe(button('People'))
  })

  test('an app that takes Escape keeps the panel open', () => {
    const onEscape = mock(() => {})
    render(<Harness state={store()} onEscape={onEscape} />)
    fireEvent.click(button('People'))
    press(screen.getByLabelText('Name'), 'Escape')
    expect(onEscape).toHaveBeenCalledTimes(1)
    expect(shown()).toEqual(['people'])
  })
})

describe('PanelRail: docking and width', () => {
  const at = (container: number) =>
    resolveAsideDocking({
      claimed: true,
      folded: false,
      sizeClass: 'expanded',
      roomToDock: container >= 1280,
      asideWidth: 400,
      asideRailWidth: 56,
    })

  test('pushes at a room of 1280 px and floats over it below', () => {
    expect(at(1280)).toMatchObject({ docks: true, overlay: false })
    expect(at(1279)).toMatchObject({ docks: false, overlay: true })
    setWidth(1280)
    render(<Harness state={store()} />)
    fireEvent.click(button('Topics'))
    expect(panel('Topics')!.getAttribute('data-state')).toBe('docked')
    resizeTo(1279)
    expect(panel('Topics')!.getAttribute('data-state')).toBe('overlay')
  })

  const width = (): string => panel('Topics')!.style.getPropertyValue('--basalt-rail-panel-w')
  const handle = (): HTMLElement => screen.getByRole('separator', { name: 'Resize panel' })

  /** happy-dom lays nothing out: the panel measures as wide as it was told to be. */
  const measure = (): void => {
    const element = panel('Topics')!
    element.getBoundingClientRect = () =>
      ({
        width: Number.parseFloat(element.style.getPropertyValue('--basalt-rail-panel-w')),
      }) as DOMRect
  }

  test('is 400 px, goes from 320 to 560 by keyboard, Enter resets, and the width is remembered', () => {
    const state = store()
    render(<Harness state={state} />)
    fireEvent.click(button('Topics'))
    measure()
    expect(width()).toBe('400px')
    press(handle(), 'Home')
    expect(width()).toBe('320px')
    press(handle(), 'End')
    expect(width()).toBe('560px')
    press(handle(), 'Enter')
    expect(width()).toBe('400px')
    press(handle(), 'ArrowLeft')
    expect(width()).toBe('416px')
    cleanup()
    render(<Harness state={state} />)
    expect(width()).toBe('416px')
  })

  test('the pointer drags it and a double click resets', () => {
    render(<Harness state={store()} />)
    fireEvent.click(button('Topics'))
    measure()
    const element = handle()
    element.setPointerCapture = () => {}
    element.hasPointerCapture = () => false
    fireEvent.pointerDown(element, { button: 0, clientX: 1000, pointerId: 1 })
    fireEvent.pointerMove(element, { clientX: 900, pointerId: 1 })
    fireEvent.pointerUp(element, { clientX: 900, pointerId: 1 })
    expect(width()).toBe('500px')
    act(() => {
      fireEvent.doubleClick(element)
    })
    expect(width()).toBe('400px')
  })

  test('leaves the screen 720 px beside it', () => {
    setWidth(1280)
    render(<Harness state={store()} />)
    fireEvent.click(button('Topics'))
    measure()
    press(handle(), 'End')
    expect(width()).toBe('504px')
  })
})

describe('PanelRail: a room with nothing to resize', () => {
  test('has no handle, keeps the remembered width, and takes it again once the room widens', () => {
    const state = store()
    render(<Harness state={state} />)
    fireEvent.click(button('Topics'))
    const width = (): string => panel('Topics')!.style.getPropertyValue('--basalt-rail-panel-w')
    panel('Topics')!.getBoundingClientRect = () => ({ width: 400 }) as DOMRect
    press(screen.getByRole('separator', { name: 'Resize panel' }), 'ArrowLeft')
    expect(width()).toBe('416px')
    resizeTo(1000)
    expect(width()).toBe('320px')
    expect(screen.queryByRole('separator', { name: 'Resize panel' })).toBeNull()
    resizeTo(1800)
    expect(width()).toBe('416px')
  })
})

describe('PanelRail: motion', () => {
  const native = HTMLElement.prototype.animate

  afterEach(() => {
    HTMLElement.prototype.animate = native
    document.getElementById('spring')?.remove()
  })

  // A production build minifies the token's `500ms` to `.5s`.
  test.each(['500ms linear', '.5s linear'])('a spring written %s runs for 500 ms', (spring) => {
    const sheet = document.createElement('style')
    sheet.id = 'spring'
    sheet.textContent = `* { --basalt-spring: ${spring}; }`
    document.head.append(sheet)
    const animate = mock(
      (..._call: [Keyframe[], KeyframeAnimationOptions]) => ({}) as unknown as Animation,
    )
    HTMLElement.prototype.animate = animate as unknown as typeof native
    setWidth(1280)
    render(<Harness state={store()} />)
    fireEvent.click(button('Topics'))
    expect(animate.mock.calls.map(([, options]) => options.duration)).toContain(500)
  })
})

describe('PanelRail: below the medium size class', () => {
  test('draws no rail and hands the open panel to a bottom sheet', () => {
    viewport = SIZE_CLASSES.medium - 1
    render(<Harness state={store()} />)
    expect(rail()).toBeNull()
    expect(shown()).toEqual([])
    fireEvent.click(button('Help'))
    expect(screen.getByRole('dialog', { name: 'Feedback' })).toBeTruthy()
  })

  test('an app with its own break draws the rail anyway', () => {
    viewport = SIZE_CLASSES.medium - 1
    render(<Harness state={store()} present="popup" />)
    expect(rail()).not.toBeNull()
  })
})

describe('PanelRail: panels that arrive after mount', () => {
  const native = HTMLElement.prototype.animate

  afterEach(() => {
    HTMLElement.prototype.animate = native
  })

  const rail = (panels: readonly RailPanel[], open: string) => (
    <PanelRail aria-label="Panels" panels={panels} state={{ useValue: () => [open, () => {}] }}>
      the table
    </PanelRail>
  )

  // A remembered panel was stored; a linked one takes the stored one's place as the list arrives.
  test.each([
    ['remembered', 'topics'],
    ['linked', ''],
  ])('a panel %s open does not slide in when the list follows an empty one', (_, stored) => {
    const animate = mock(() => ({}) as unknown as Animation)
    HTMLElement.prototype.animate = animate as unknown as typeof native
    setWidth(1280)
    const { rerender } = render(rail([], stored))
    expect(shown()).toEqual([])
    rerender(rail(PANELS, 'topics'))
    expect(shown()).toEqual(['topics'])
    expect(animate).not.toHaveBeenCalled()
  })
})

describe('PanelRail: stable hooks', () => {
  test('a button takes the app’s data attributes, and each part keeps its slot name', () => {
    const panels: readonly RailPanel[] = [
      { ...PANELS[0]!, buttonAttributes: { 'data-testid': 'open-people' } },
    ]
    render(
      <PanelRail
        aria-label="Panels"
        panels={panels}
        state={{ useValue: () => ['people', () => {}] }}
      >
        the table
      </PanelRail>,
    )
    expect(screen.getByTestId('open-people')).toBe(button('People'))
    for (const slot of ['strip', 'panel', 'title', 'close', 'badge'])
      expect(document.querySelectorAll(`[data-slot="panel-rail-${slot}"]`)).toHaveLength(1)
  })
})

describe('PanelRail: what loads before the first paint', () => {
  /** Every module `entry` reaches by a static value import, as a bundler's first chunk does. */
  const reached = (entry: string): Set<string> => {
    const seen = new Set<string>()
    const walk = (file: string): void => {
      if (seen.has(file)) return
      seen.add(file)
      const source = readFileSync(file, 'utf8')
      for (const [, specifier] of source.matchAll(
        /^(?:import|export)(?!\s+type\b)(?:[^'"]*?\bfrom)?\s*['"](\.[^'"]+)['"]/gm,
      )) {
        const base = join(dirname(file), specifier!)
        walk(
          [`${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((path) => existsSync(path))!,
        )
      }
    }
    walk(entry)
    return seen
  }

  test('the frame alone: no tips, badges, header, toolbar, scroll body or sheet', () => {
    const files = reached(join(import.meta.dirname, 'panel-rail.tsx'))
    const names = [...files].map((path) => relative(join(import.meta.dirname, '..'), path))
    expect(names).toContain('page/core/docking.ts')
    for (const later of [
      'page/record-panel.tsx',
      'page/core/panel-store.ts',
      'core/persisted.ts',
      'core/panel.tsx',
      'ui/sheet.tsx',
      'ui/tooltip.tsx',
      'ui/badge.tsx',
      'ui/toolbar.tsx',
      'ui/scroll-area.tsx',
      'ui/menu.tsx',
      'ui/avatar.tsx',
    ])
      expect(names).not.toContain(later)
  })
})

describe('PanelRail: a part that did not arrive', () => {
  test.each([
    ['popup', RAIL_CHROME],
    ['sheet', RAIL_SHEET],
  ] as const)('the app hears of a failed %s chunk, once per ask', async (present, part) => {
    const { load } = part
    const error = new Error('connection reset')
    // One rejection for every caller, as `chunk` hands back.
    let asked: Promise<void> | undefined
    part.load = () => (asked ??= Promise.reject(error))
    try {
      const heard = mock((failure: unknown) => void failure)
      const state: PanelRailState = { useValue: () => ['', () => {}] }
      const draw = () => (
        <PanelRail
          aria-label="Panels"
          panels={PANELS}
          state={state}
          present={present}
          onPartFailure={(failure) => heard(failure)}
        >
          the table
        </PanelRail>
      )
      const { rerender } = render(draw())
      await act(async () => {})
      rerender(draw())
      await act(async () => {})
      expect(heard.mock.calls).toEqual([[error]])
    } finally {
      part.load = load
    }
  })

  test('a handler wired after the mount still hears it', async () => {
    const { load } = RAIL_CHROME
    const error = new Error('connection reset')
    const { promise, reject } = Promise.withResolvers<void>()
    RAIL_CHROME.load = () => promise
    try {
      const heard = mock((failure: unknown) => void failure)
      const state: PanelRailState = { useValue: () => ['', () => {}] }
      const draw = (onPartFailure?: (failure: unknown) => void) => (
        <PanelRail
          aria-label="Panels"
          panels={PANELS}
          state={state}
          present="popup"
          {...(onPartFailure !== undefined && { onPartFailure })}
        >
          the table
        </PanelRail>
      )
      const { rerender } = render(draw())
      rerender(draw(heard))
      await act(async () => reject(error))
      expect(heard.mock.calls).toEqual([[error]])
    } finally {
      RAIL_CHROME.load = load
    }
  })

  test('a handler wired after the failure asks again and hears it', async () => {
    const { load } = RAIL_CHROME
    const error = new Error('connection reset')
    // The first ask never settles here: its failure is the app's error reporting's, not this test's.
    let ask = () => new Promise<void>(() => {})
    // One function throughout: `useChunk` asks again when `load` itself changes.
    RAIL_CHROME.load = () => ask()
    try {
      const heard = mock((failure: unknown) => void failure)
      const state: PanelRailState = { useValue: () => ['', () => {}] }
      const draw = (onPartFailure?: (failure: unknown) => void) => (
        <PanelRail
          aria-label="Panels"
          panels={PANELS}
          state={state}
          present="popup"
          {...(onPartFailure !== undefined && { onPartFailure })}
        >
          the table
        </PanelRail>
      )
      const { rerender } = render(draw())
      ask = () => Promise.reject(error)
      await act(async () => rerender(draw(heard)))
      expect(heard.mock.calls).toEqual([[error]])
    } finally {
      RAIL_CHROME.load = load
    }
  })
})
