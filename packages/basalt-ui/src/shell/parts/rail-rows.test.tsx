/**
 * Rail rows, ported from the 2.x sidebar's nav half (`app-sidebar.test.tsx`, `nav-glyph.test.tsx`):
 * links, active versus ancestor, the icon-less fallback, badges and the collapsed dot, and child
 * rows named by their label.
 */
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import axe from 'axe-core'
import { afterEach, describe, expect, spyOn, test } from 'bun:test'
import { useState } from 'react'
import { settle } from '../../../tests/support/settle'
import { RailControlProvider } from './grid'
import { createNavRuntimeDouble } from '../core/nav-runtime'
import { projectRail } from '../core/projector'
import type { RailRow } from '../core/projector'
import type { BadgeMap, CoreNavItem } from '../core/types'
import { RailFolding, RailRowView } from './rail-rows'
import { monogramOf } from './rail-text'
import { control, item, navOf, renderInRouter, section } from './rail-test-kit'

afterEach(cleanup)

/** The projected first row of a one-section nav, as the rail would paint it. */
function rowOf(
  top: CoreNavItem[],
  options: { active?: string; ancestors?: string[]; badges?: BadgeMap } = {},
): RailRow[] {
  const nav = navOf(section('main', top))
  const runtime = createNavRuntimeDouble(nav, options.active, options.ancestors)
  const model = projectRail({
    nav,
    state: runtime.getState(),
    ...(options.badges !== undefined && { badges: options.badges }),
  })
  return [...model.sections[0]!.rows]
}

async function renderRows(rows: RailRow[], collapsed = false) {
  return renderInRouter(
    <RailFolding.Provider value>
      {rows.map((row) => (
        <RailRowView key={row.id} row={row} />
      ))}
    </RailFolding.Provider>,
    collapsed,
  )
}

describe('monogramOf', () => {
  test('uppercases the first two letters, so two items with one initial differ', () => {
    expect(monogramOf('inbox')).toBe('IN')
    expect(monogramOf('Overview')).not.toBe(monogramOf('Orders'))
  })

  test('an empty name falls back to a question mark', () => {
    expect(monogramOf('')).toBe('?')
  })

  test('keeps whole graphemes, not lone code units', () => {
    expect(monogramOf('👨‍👩‍👧Family')).toBe('👨‍👩‍👧F')
    expect(monogramOf('🇩🇪Germany')).toBe('🇩🇪G')
    expect(monogramOf('école')).toBe('ÉC')
  })
})

describe('rows are router links', () => {
  test('a row is an anchor with the row slot, its href and its label as the name', async () => {
    await renderRows(rowOf([item('home', 'Home')]))
    const link = screen.getByRole('link', { name: 'Home' })
    expect(link.getAttribute('data-slot')).toBe('shell-rail-row')
    expect(link.getAttribute('href')).toBe('/home')
    expect(link.querySelector('[data-slot="shell-rail-row-icon"]')).not.toBeNull()
  })
})

describe('active and ancestor rows', () => {
  test('only the active row carries aria-current="page"', async () => {
    await renderRows(rowOf([item('home', 'Home'), item('charts', 'Charts')], { active: 'home' }))
    expect(screen.getByRole('link', { name: 'Home' }).getAttribute('aria-current')).toBe('page')
    expect(screen.getByRole('link', { name: 'Charts' }).hasAttribute('aria-current')).toBe(false)
  })

  test('an ancestor row carries data-ancestor and no aria-current', async () => {
    const rows = rowOf([item('dash', 'Dashboard', { children: [item('sessions', 'Sessions')] })], {
      active: 'sessions',
      ancestors: ['dash'],
    })
    await renderRows(rows)
    const parent = screen.getAllByRole('link', { name: 'Dashboard' })[0]!
    expect(parent.hasAttribute('data-ancestor')).toBe(true)
    expect(parent.hasAttribute('aria-current')).toBe(false)
    expect(screen.getByRole('link', { name: 'Sessions' }).getAttribute('aria-current')).toBe('page')
  })

  test('a row off the path has neither', async () => {
    await renderRows(rowOf([item('home', 'Home')]))
    const link = screen.getByRole('link', { name: 'Home' })
    expect(link.hasAttribute('data-ancestor')).toBe(false)
    expect(link.hasAttribute('aria-current')).toBe(false)
  })
})

describe('an icon-less item survives the collapsed rail', () => {
  test('falls back to its first two letters, aria-hidden, and the link is named by its label', async () => {
    await renderRows(rowOf([item('inbox', 'inbox')]), true)
    const link = screen.getByRole('link', { name: 'inbox' })
    const glyph = link.querySelector('[data-slot="shell-rail-row-icon"] > [data-nav-glyph]')
    expect(glyph?.getAttribute('data-nav-glyph')).toBe('IN')
    expect(glyph?.getAttribute('aria-hidden')).toBe('true')
  })

  test('a disabled icon-less row is inert, named, and still has its glyph', async () => {
    await renderRows(rowOf([item('soon', 'Soon', { disabled: true })]))
    const row = screen.getByText('Soon').closest('[data-slot="shell-rail-row"]')!
    expect(row.tagName).toBe('SPAN')
    expect(row.getAttribute('aria-disabled')).toBe('true')
    expect(row.querySelector('[data-nav-glyph]')?.getAttribute('data-nav-glyph')).toBe('SO')
  })

  test('a supplied icon is rendered as-is, with no fallback glyph', async () => {
    const Own = () => <svg data-testid="own-icon" />
    await renderRows(rowOf([item('home', 'Home', { icon: Own })]))
    expect(screen.getByTestId('own-icon')).toBeTruthy()
    expect(document.querySelector('[data-nav-glyph]')).toBeNull()
  })

  test('the glyph is replaced, not added, when the icon is falsy at runtime', async () => {
    await renderRows(rowOf([item('a', 'Alpha', { icon: false as never })]))
    expect(document.querySelector('[data-nav-glyph]')?.getAttribute('data-nav-glyph')).toBe('AL')
  })
})

describe('badges', () => {
  const BADGES: BadgeMap = { cal: { count: 4 }, m365: { dot: true }, zero: { count: 0 } }
  const ITEMS = [
    item('cal', 'Calendar'),
    item('plain', 'Home'),
    item('m365', 'M365'),
    item('zero', 'Zero'),
  ]

  test('a counted row carries its count in the accessible name', async () => {
    await renderRows(rowOf(ITEMS, { badges: BADGES }))
    const row = screen.getByRole('link', { name: 'Calendar, 4' })
    expect(row.getAttribute('aria-label')).toBe('Calendar, 4')
    expect(row.querySelector('[data-slot="shell-rail-row-badge"]')?.textContent).toBe('4')
  })

  test('axe finds the visible text of a badged row in its name', async () => {
    const badges: BadgeMap = {
      staging: { count: 16, text: '' },
      inbox: { count: 1200 },
      deploys: { count: 3, text: 'failed' },
      beta: { text: 'New', tone: 'new' },
    }
    const { container } = await renderRows(
      rowOf(
        [
          item('staging', 'Staging'),
          item('inbox', 'Inbox'),
          item('deploys', 'Deploys'),
          item('beta', 'Beta'),
        ],
        { badges },
      ),
    )
    // happy-dom has no canvas, which axe reads to skip icon-font ligatures: say every glyph is text.
    const canvas = spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      canvas: {},
      measureText: () => ({ width: 30 }),
      fillText: () => undefined,
      clearRect: () => undefined,
      getImageData: () => ({ data: new Uint8Array([1, 1, 1, 1]) }),
    } as never)
    const result = await axe.run(container, {
      runOnly: { type: 'rule', values: ['label-content-name-mismatch'] },
    })
    canvas.mockRestore()
    expect(result.passes.flatMap((pass) => pass.nodes)).toHaveLength(4)
    expect([...result.violations, ...result.incomplete]).toEqual([])
    expect(screen.getByRole('link', { name: 'Inbox, 99+ (1,200)' })).toBeTruthy()
  })

  test('a counted row earns the rail dot; an unbadged or zero-count row does not', async () => {
    await renderRows(rowOf(ITEMS, { badges: BADGES }), true)
    const dot = (name: string) =>
      screen.getByRole('link', { name }).querySelector('[data-slot="shell-rail-dot"]')
    expect(dot('Calendar, 4')).not.toBeNull()
    expect(dot('Home')).toBeNull()
    expect(dot('Zero')).toBeNull()
  })

  test('a dot-only badge earns the dot and adds nothing to the name', async () => {
    await renderRows(rowOf(ITEMS, { badges: BADGES }))
    const row = screen.getByRole('link', { name: 'M365' })
    expect(row.querySelector('[data-slot="shell-rail-dot"]')).not.toBeNull()
  })

  test('a labelled dot says its words after the row name, and draws none', async () => {
    await renderRows(rowOf(ITEMS, { badges: { m365: { dot: true, label: 'Sync stopped' } } }))
    const row = screen.getByRole('link', { name: 'M365, Sync stopped' })
    expect(row.textContent).not.toContain('Sync stopped')
  })

  test('the dot is visible only in the collapsed rail (container class), the badge only expanded', async () => {
    await renderRows(rowOf(ITEMS, { badges: BADGES }))
    const row = screen.getByRole('link', { name: 'Calendar, 4' })
    expect(row.querySelector('[data-slot="shell-rail-dot"]')?.className).toContain(
      '@max-[120px]:block',
    )
    expect(row.querySelector('[data-slot="shell-rail-row-badge"]')?.className).toContain(
      '@max-[120px]:hidden',
    )
  })

  test('attention is the one warn tone, a plain badge is neutral', async () => {
    await renderRows(
      rowOf([item('a', 'Alert'), item('b', 'Plain')], {
        badges: { a: { count: 2, attention: true }, b: { count: 2 } },
      }),
    )
    const tone = (name: string) =>
      screen
        .getByRole('link', { name })
        .querySelector('[data-slot="shell-rail-dot"]')
        ?.getAttribute('data-tone')
    expect(tone('Alert, 2')).toBe('warn')
    expect(tone('Plain, 2')).toBe('neutral')
  })

  test('a dot takes a warn or bad tone, collapsed and expanded; without one it stays muted', async () => {
    await renderRows(
      rowOf([item('w', 'Warn'), item('b', 'Bad'), item('n', 'None')], {
        badges: {
          w: { dot: true, tone: 'warn' },
          b: { dot: true, tone: 'bad' },
          n: { dot: true },
        },
      }),
    )
    for (const [name, fill] of [
      ['Warn', 'bg-warn'],
      ['Bad', 'bg-bad'],
      ['None', 'bg-muted-foreground'],
    ] as const) {
      const row = screen.getByRole('link', { name })
      for (const slot of ['shell-rail-dot', 'shell-rail-row-badge']) {
        expect(row.querySelector(`[data-slot="${slot}"]`)?.className).toContain(fill)
      }
    }
  })

  test('a parent shows the dot for a badge that only a child carries', async () => {
    const rows = rowOf([item('p', 'Parent', { children: [item('k', 'Kid')] })], {
      badges: { k: { count: 1 } },
    })
    await renderRows(rows, true)
    const parent = screen.getAllByRole('link', { name: 'Parent' })[0]!
    expect(parent.querySelector('[data-slot="shell-rail-dot"]')).not.toBeNull()
  })
})

describe('a collapsible parent folds its inline list', () => {
  const parent = (active?: string, extra: Partial<CoreNavItem> = {}, id = 'parent') =>
    rowOf(
      [item(id, 'Parent', { collapsible: true, children: [item('kid', 'Kid')], ...extra })],
      active === undefined ? {} : { active, ancestors: [id] },
    )
  const toggle = () => screen.getByRole('button', { name: 'Parent' })
  const parentLink = () => screen.getByRole('link', { name: 'Parent' })
  const folded = () =>
    document.querySelector('[data-slot="shell-rail-children"]')?.getAttribute('data-folded')

  afterEach(() => window.localStorage.clear())

  test('the chevron folds and unfolds, and the fold is stored', async () => {
    await renderRows(parent())
    expect(folded()).toBe('false')
    fireEvent.click(toggle())
    expect(folded()).toBe('true')
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
    expect(window.localStorage.getItem('basalt:sidebar-item:parent')).toContain('true')
    fireEvent.click(toggle())
    expect(folded()).toBe('false')
  })

  test('with a child active it is open over a folded default, and can still be folded', async () => {
    await renderRows(
      rowOf(
        [
          item('p2', 'Parent', {
            collapsible: true,
            defaultCollapsed: true,
            children: [item('k2', 'Kid')],
          }),
        ],
        { active: 'k2', ancestors: ['p2'] },
      ),
    )
    expect(folded()).toBe('false')
    expect(parentLink().hasAttribute('data-folded-active')).toBe(false)
    fireEvent.click(toggle())
    expect(folded()).toBe('true')
    expect(parentLink().hasAttribute('data-folded-active')).toBe(true)
    expect(toggle().getAttribute('aria-describedby')).not.toBeNull()
  })

  test('an open parent over its active child is on the path: marked, never active', async () => {
    await renderRows(parent('kid', {}, 'onpath'))
    expect(folded()).toBe('false')
    expect(parentLink().hasAttribute('data-ancestor')).toBe(true)
    expect(parentLink().hasAttribute('aria-current')).toBe(false)
    expect(parentLink().hasAttribute('data-folded-active')).toBe(false)
    expect(document.querySelectorAll('[aria-current="page"]')).toHaveLength(1)
    expect(toggle().getAttribute('aria-expanded')).toBe('true')
  })

  test('a toggle survives a remount', async () => {
    const first = await renderRows(parent(undefined, {}, 'remount'))
    fireEvent.click(toggle())
    expect(folded()).toBe('true')
    first.unmount()
    await renderRows(parent(undefined, {}, 'remount'))
    expect(folded()).toBe('true')
    expect(toggle().getAttribute('aria-expanded')).toBe('false')
  })

  test('following the parent link opens a folded list, and never folds an open one', async () => {
    await renderRows(parent(undefined, { defaultCollapsed: true }, 'reveal'))
    expect(folded()).toBe('true')
    fireEvent.click(parentLink())
    expect(folded()).toBe('false')
    fireEvent.click(parentLink())
    expect(folded()).toBe('false')
  })

  test('defaultCollapsed starts folded, and the row wears its hidden badges', async () => {
    const rows = rowOf(
      [
        item('badged', 'Badged', {
          collapsible: true,
          defaultCollapsed: true,
          children: [item('k', 'Kid')],
        }),
      ],
      { badges: { k: { count: 3 } } },
    )
    await renderRows(rows)
    expect(folded()).toBe('true')
    expect(screen.getByRole('link', { name: 'Badged, 3' })).toBeTruthy()
  })

  test('the collapsed rail popover lists the children of a folded parent', async () => {
    const rows = rowOf([
      item('p3', 'Parent', {
        collapsible: true,
        defaultCollapsed: true,
        children: [item('k3', 'Kid')],
      }),
    ])
    await renderRows(rows, true)
    fireEvent.click(screen.getByRole('link', { name: 'Parent' }))
    await waitFor(() =>
      expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull(),
    )
    const popover = document.querySelector<HTMLElement>('[data-slot="popover-content"]')!
    expect(within(popover).getByRole('link', { name: 'Kid' })).toBeTruthy()
  })

  test('outside the rail a collapsible parent draws every child and no chevron', async () => {
    await renderInRouter(<RailRowView row={parent(undefined, { defaultCollapsed: true })[0]!} />)
    expect(screen.queryByRole('button')).toBeNull()
    expect(folded()).toBe('false')
  })

  test('a parent without collapsible has no chevron', async () => {
    await renderRows(rowOf([item('parent', 'Parent', { children: [item('kid', 'Kid')] })]))
    expect(screen.queryByRole('button')).toBeNull()
  })
})

describe('child rows are named by their visible label', () => {
  const kids = [item('on', 'enabled kid'), item('off', 'disabled kid', { disabled: true })]
  const parent = () => rowOf([item('parent', 'Parent', { children: kids })])

  test('inline under the parent when expanded', async () => {
    await renderRows(parent())
    const enabled = screen.getByRole('link', { name: 'enabled kid' })
    expect(enabled.getAttribute('data-depth')).toBe('1')
    expect(enabled.closest('li')?.parentElement?.getAttribute('data-slot')).toBe(
      'shell-rail-children',
    )
    expect(enabled.querySelector('[data-nav-glyph]')?.getAttribute('data-nav-glyph')).toBe('EN')

    const disabled = screen.getByText('disabled kid').closest('[data-slot="shell-rail-row"]')!
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    expect(disabled.querySelector('[data-nav-glyph]')?.getAttribute('aria-hidden')).toBe('true')
  })

  test('the inline list is the container-hidden form: collapsed, the popover lists them', async () => {
    await renderRows(parent(), true)
    expect(document.querySelector('[data-slot="shell-rail-children"]')?.className).toContain(
      '@max-[120px]:hidden',
    )
    fireEvent.click(screen.getAllByRole('link', { name: 'Parent' })[0]!)
    await waitFor(() =>
      expect(document.querySelector('[data-slot="popover-content"]')).not.toBeNull(),
    )
    const popover = document.querySelector('[data-slot="popover-content"]')!
    expect(popover.getAttribute('aria-label')).toBe('Parent')
    expect(within(popover as HTMLElement).getByRole('link', { name: 'enabled kid' })).toBeTruthy()
    expect(
      within(popover as HTMLElement)
        .getByText('disabled kid')
        .closest('[data-slot="shell-rail-row"]')
        ?.querySelector('[data-nav-glyph]')
        ?.getAttribute('data-nav-glyph'),
    ).toBe('DI')
  })

  test('expanded, a click on the parent navigates and never opens the popover', async () => {
    await renderRows(parent())
    fireEvent.click(screen.getAllByRole('link', { name: 'Parent' })[0]!)
    await Promise.resolve()
    expect(document.querySelector('[data-slot="popover-content"]')).toBeNull()
  })
})

describe('a popover state from before the rail collapsed', () => {
  test('a later collapse does not open it unasked', async () => {
    let collapse: () => void = () => {}
    function Host({ row }: { row: RailRow }) {
      const [collapsed, setCollapsed] = useState(false)
      collapse = () => setCollapsed(true)
      return (
        <RailControlProvider value={control(collapsed)}>
          <RailRowView row={row} />
        </RailControlProvider>
      )
    }
    const [parent] = rowOf([item('docs', 'Docs', { children: [item('kid', 'Kid')] })])
    await renderInRouter(<Host row={parent!} />)
    const link = screen.getByRole('link', { name: 'Docs' })
    act(() => link.focus())
    act(() => link.blur())
    act(() => collapse())
    await settle()
    expect(document.querySelector('[data-slot="popover-content"]')).toBeNull()
  })
})
