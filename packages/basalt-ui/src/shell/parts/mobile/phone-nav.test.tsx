/**
 * The phone nav through behaviour and DOM: the section bar shows SECTIONS with summed badges, opens a section's short drawer, makes a
 * one-item section a link, reveals the rail behind More (search pinned at its foot) and steps out of
 * the keyboard's way. Geometry (44 px, the home indicator, the bottom half, the field)
 * is `tests/layout/shell-phone-nav.layout.test.ts`.
 */
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { navTarget } from '../../../router/nav-target'
import { afterEach, describe, expect, mock, spyOn, test } from 'bun:test'
import { frame, settle } from '../../../../tests/support/settle'
import type { ReactElement } from 'react'
import { createNavRuntimeDouble } from '../../core/nav-runtime'
import type { FavoritesApi } from '../../../page/favorites'
import { FavoritesContext } from '../../../page/favorites'
import { RailControlProvider } from '../grid'
import { control } from '../rail-test-kit'
import type { BadgeMap, CoreNavConfig, CoreNavItem, CoreNavSection } from '../../core/types'
import type { Account, GlobalAction, MobileBar, RailBlock } from '../../contract'
import { raisesKeyboard, useKeyboardUp } from './section-nav/chrome-state'
import { PhoneDrawer } from './section-nav/drawer'
import { barModel } from './section-nav/model'
import { drawerSizes } from './section-nav/snaps'

function item(id: string, extra: Record<string, unknown> = {}): CoreNavItem {
  const label = id.slice(0, 1).toUpperCase() + id.slice(1)
  return { id, label, link: { to: `/${id}` }, ...extra } as unknown as CoreNavItem
}

function section(
  id: string,
  items: CoreNavItem[],
  extra: Partial<CoreNavSection> = {},
): CoreNavSection {
  return { id, label: id.slice(0, 1).toUpperCase() + id.slice(1), items, ...extra }
}

const Icon = ({ className }: { className?: string }): ReactElement => (
  <svg data-testid="icon" className={className} aria-hidden="true" />
)
const OpsIcon = ({ className }: { className?: string }): ReactElement => (
  <svg data-testid="ops-icon" className={className} aria-hidden="true" />
)

/** Five sections: the first four are bar slots, `later` is behind More. `admin` holds one page. */
const NAV: CoreNavConfig = {
  sections: [
    section('main', [
      item('home', { icon: Icon }),
      item('runs', { icon: Icon }),
      item('reports', { icon: Icon }),
    ]),
    section('admin', [item('users', { icon: Icon })]),
    section('ops', [item('alerts'), item('jobs')], { icon: OpsIcon }),
    section('docs', [item('guide'), item('api')]),
    section('later', [item('old'), item('older')]),
  ],
}

const BADGES = {
  runs: { count: 4 },
  reports: { count: 2 },
  jobs: { dot: true },
  old: { count: 1 },
} as const

type Happy = { happyDOM: { setViewport(size: { width: number; height: number }): void } }

/** The router of the last mount: what a tap navigated to is read off it. */
let mounted: { state: { location: { pathname: string } } } | null = null

/** The JoHome shape: one section of three destinations, and nothing else behind More. */
const THREE: CoreNavConfig = {
  sections: [
    section('main', [
      item('home', { icon: Icon }),
      item('runs', { icon: Icon }),
      item('reports', { icon: Icon }),
    ]),
  ],
}

const SIGNED_OUT: Account = { status: 'signed-out', onSignIn: () => {} }

const STARRED: FavoritesApi = {
  entries: [{ id: 'runs', label: 'Runs', href: '/runs' }],
  toggle() {},
  remove() {},
  move() {},
}

async function mount(
  globalActions: readonly GlobalAction[] = [],
  {
    nav = NAV,
    account = SIGNED_OUT,
    starred = false,
    badges = BADGES,
    blocks = [],
    mobileBar,
  }: {
    blocks?: readonly RailBlock[]
    mobileBar?: MobileBar
    nav?: CoreNavConfig
    account?: Account | null
    starred?: boolean
    badges?: BadgeMap
  } = {},
): Promise<void> {
  // A phone: the More rail is drawn only below 840 px, where the rail is not on screen.
  ;(window as unknown as Happy).happyDOM.setViewport({ width: 390, height: 844 })
  const runtime = createNavRuntimeDouble(nav, 'home')
  const rootRoute = createRootRoute({
    component: () => (
      <RailControlProvider value={control(false)}>
        <FavoritesContext value={starred ? STARRED : null}>
          <div data-slot="shell">
            <PhoneDrawer
              brand={{ name: 'Basalt' }}
              material="solid"
              runtime={runtime}
              badges={badges}
              blocks={blocks}
              {...(mobileBar !== undefined && { mobileBar })}
              globalActions={globalActions}
              settings={undefined}
              account={account ?? undefined}
            />
          </div>
        </FavoritesContext>
      </RailControlProvider>
    ),
  })
  const splat = createRoute({ getParentRoute: () => rootRoute, path: '$', component: () => null })
  const index = createRoute({ getParentRoute: () => rootRoute, path: '/', component: () => null })
  const router = createRouter({
    routeTree: rootRoute.addChildren([index, splat]),
    history: createMemoryHistory({ initialEntries: ['/home'] }),
  })
  mounted = router
  render(<RouterProvider router={router} />)
  await waitFor(() => expect(router.state.status).toBe('idle'))
}

const slot = (name: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`)

async function found(name: string): Promise<HTMLElement> {
  let el: HTMLElement | null = null
  await waitFor(() => {
    el = slot(name)
    if (el === null) throw new Error(`no ${name}`)
  })
  return el as unknown as HTMLElement
}

afterEach(() => {
  cleanup()
  ;(window as unknown as Happy).happyDOM.setViewport({ width: 1024, height: 768 })
})

describe('the drawer sizes', () => {
  // A 390x844 phone with a 34 px home indicator: a 74 px bar (52 + 22), so 770 px above it.
  const phone = { area: 770, bar: 74 }

  test('a list that fits above the middle of the screen has one rest', () => {
    const sizes = drawerSizes({ ...phone, natural: 240 })
    expect(sizes).toMatchObject({ short: 240, tall: 240, snaps: false })
  })

  test('a longer list rests short at the middle of the screen and tall at 85 % of it', () => {
    const sizes = drawerSizes({ ...phone, natural: 900 })
    if (sizes === null) throw new Error('no sizes')
    expect(sizes.snaps).toBe(true)
    // The drawer's top at the short rest is at or below half of the 844 px screen.
    expect(phone.area - sizes.short).toBeGreaterThanOrEqual(422)
    // The tall rest is 85 % of the screen from its bottom edge, the bar included.
    expect(sizes.tall + phone.bar).toBeLessThanOrEqual(0.85 * 844 + 1)
    expect(sizes.popup).toBe(sizes.tall)
  })

  test('a list a few px over the short height rests whole, not clipped', () => {
    // The short height here is 348 px (770 of area less half of 844).
    const sizes = drawerSizes({ ...phone, natural: 355 })
    expect(sizes).toMatchObject({ short: 355, tall: 355, snaps: false })
  })

  test('nothing is sized before the rows are measured', () => {
    expect(drawerSizes({ ...phone, natural: 0 })).toBeNull()
    expect(drawerSizes({ area: 0, bar: 0, natural: 300 })).toBeNull()
  })
})

describe('the bar model', () => {
  const model = barModel(
    { nav: NAV, state: { activeId: 'home', ancestorIds: new Set<string>() }, badges: BADGES },
    NAV.sections,
  )

  test('the first four sections are slots; the fifth is behind More', () => {
    expect(model.sections.map((s) => s.id)).toEqual(['main', 'admin', 'ops', 'docs'])
    expect(model.more.badge).toEqual({ count: 1 })
  })

  test('a section badge is the sum of its items, a dot when only dots are lit', () => {
    expect(model.sections[0]?.badge).toEqual({ count: 6 })
    expect(model.sections[2]?.badge).toEqual({ dot: true })
    expect(model.sections[3]?.badge).toBeNull()
  })

  test("the section's icon wins, else its first destination's", () => {
    expect(model.sections[2]?.icon).toBe(OpsIcon)
    expect(model.sections[0]?.icon).toBe(Icon)
  })

  test('a section of one destination is that destination', () => {
    expect(model.sections[1]?.only?.id).toBe('users')
    expect(model.sections[0]?.only).toBeUndefined()
    expect(model.sections[0]?.active).toBe(true)
  })
})

describe('the keyboard signal', () => {
  const make = (html: string): Element => {
    const host = document.createElement('div')
    host.innerHTML = html
    return host.firstElementChild as Element
  }

  test('a text field raises it; a checkbox, a button and a read-only field do not', () => {
    expect(raisesKeyboard(make('<input type="text">'))).toBe(true)
    expect(raisesKeyboard(make('<textarea></textarea>'))).toBe(true)
    expect(raisesKeyboard(make('<input type="checkbox">'))).toBe(false)
    expect(raisesKeyboard(make('<input readonly>'))).toBe(false)
    expect(raisesKeyboard(make('<button></button>'))).toBe(false)
    expect(raisesKeyboard(null)).toBe(false)
  })
})

describe('a field focused with no gesture', () => {
  test('raises no keyboard until it is tapped', async () => {
    const activation = { isActive: false }
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: activation })
    const field = document.body.appendChild(document.createElement('input'))
    try {
      field.focus()
      const { result } = renderHook(() => useKeyboardUp())
      expect(result.current).toBe(false)
      activation.isActive = true
      act(() => void field.click())
      expect(result.current).toBe(true)
    } finally {
      field.remove()
      Reflect.deleteProperty(navigator, 'userActivation')
    }
  })
})

describe('the section bar', () => {
  const list = 'shell-phone-list'

  test('the bar carries the summed count, and the name says it', async () => {
    await mount()
    const bar = await found('shell-phone-bar')
    const badge = bar.querySelector('[data-slot="count-badge"]')
    expect(badge?.textContent).toBe('6')
    expect(screen.getByRole('button', { name: 'Main, 6' })).not.toBeNull()
  })

  test('a toned dot is drawn in its tone on the bar and in the tray; a section takes the worst', async () => {
    await mount([], {
      badges: {
        users: { dot: true, tone: 'warn' },
        alerts: { dot: true, tone: 'warn' },
        jobs: { dot: true, tone: 'bad' },
      },
    })
    await found('shell-phone-bar')
    const fill = (name: RegExp, role: 'link' | 'button') =>
      screen.getByRole(role, { name }).querySelector('[aria-hidden="true"].size-2\\.5')?.className
    expect(fill(/^Admin, new/, 'link')).toContain('bg-warn')
    expect(fill(/^Ops, new/, 'button')).toContain('bg-bad')
    fireEvent.click(screen.getByRole('button', { name: /^Ops, new/ }))
    await waitFor(() => expect(screen.getByRole('link', { name: 'Jobs' })).not.toBeNull())
    const tray = (name: string) =>
      screen.getByRole('link', { name }).querySelector('.size-2')?.className
    expect(tray('Alerts')).toContain('bg-warn')
    expect(tray('Jobs')).toContain('bg-bad')
  })

  test('a dot says "new", or its own words in the slot and the tray row', async () => {
    await mount([], { badges: { jobs: { dot: true } } })
    await found('shell-phone-bar')
    expect(screen.getByRole('button', { name: 'Ops, new' })).not.toBeNull()
    cleanup()
    await mount([], {
      badges: {
        users: { dot: true, label: 'Connection lost' },
        jobs: { dot: true, label: () => 'Backup failed' },
      },
    })
    await found('shell-phone-bar')
    expect(screen.getByRole('link', { name: 'Admin, Connection lost' })).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Ops, Backup failed' }))
    await waitFor(() =>
      expect(screen.getByRole('link', { name: 'Jobs, Backup failed' })).not.toBeNull(),
    )
    expect(slot(list)?.textContent).not.toContain('Backup failed')
  })

  test('a section opens its list of destinations with their badges; a second tap closes it', async () => {
    await mount()
    await found('shell-phone-bar')
    const main = screen.getByRole('button', { name: 'Main, 6' })
    fireEvent.click(main)
    await waitFor(() => expect(slot(list)?.textContent ?? '').toContain('Reports'))
    expect(main.getAttribute('aria-expanded')).toBe('true')
    expect(slot(list)?.textContent).toContain('4')
    expect(slot(list)?.textContent).not.toContain('Alerts')
    fireEvent.click(main)
    await waitFor(() => expect(main.getAttribute('aria-expanded')).toBe('false'))
  })

  test('a link slot and a tray row answer a right click with the standard items', async () => {
    await mount()
    const bar = await found('shell-phone-bar')
    const menuOn = async (target: Element): Promise<void> => {
      expect(fireEvent.contextMenu(target, { clientX: 10, clientY: 10 })).toBe(false)
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Open' })).toBeDefined())
      // A phone draws no rail to show a pin in.
      expect(screen.queryByRole('menuitem', { name: 'Pin' })).toBeNull()
      fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' })
      await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
    }
    await menuOn(bar.querySelector('a[aria-label="Admin"]')!)
    fireEvent.click(bar.querySelector('button[aria-label^="Main"]')!)
    await waitFor(() => expect(slot('shell-sheet-rows')).not.toBeNull())
    await menuOn(slot('shell-sheet-rows')!)
  })

  test("a slot writes an item's short name, and its accessible name holds both", async () => {
    const nav: CoreNavConfig = {
      sections: [
        section('main', [
          item('strength', { label: 'Strength Training', short: 'Strength' }),
          item('finance', { short: 'Money' }),
        ]),
      ],
    }
    await mount([], { nav, account: null })
    const bar = await found('shell-phone-bar')
    expect([...bar.querySelectorAll('a')].map((el) => el.textContent)).toEqual([
      'Strength',
      'Money',
    ])
    expect(screen.getByRole('link', { name: 'Strength Training' })).not.toBeNull()
    expect(screen.getByRole('link', { name: 'Money, Finance' })).not.toBeNull()
  })

  test('marked items are four slots plus More, and the rail behind More keeps both headings', async () => {
    const slot = (id: string): CoreNavItem => item(id, { mobile: 'slot' })
    const nav: CoreNavConfig = {
      sections: [
        section('learn', [
          slot('home'),
          slot('library'),
          slot('courses'),
          item('journal'),
          slot('review'),
        ]),
        section('manage', [item('ingest'), item('stats')]),
      ],
    }
    await mount([], { nav, account: null })
    const bar = await found('shell-phone-bar')
    expect([...bar.querySelectorAll('a, button')].map((el) => el.textContent)).toEqual([
      'Home',
      'Library',
      'Courses',
      'Review',
      'More',
    ])
    fireEvent.click(await found('shell-phone-more'))
    await waitFor(() => {
      expect(screen.getByText('Learn')).not.toBeNull()
      expect(screen.getByText('Manage')).not.toBeNull()
      expect(screen.getByRole('link', { name: 'Journal' })).not.toBeNull()
    })
  })

  test('a rail with nothing behind More draws no More: the bar is its three destinations', async () => {
    await mount([], { nav: THREE, account: null })
    const bar = await found('shell-phone-bar')
    expect(bar.querySelectorAll('a, button').length).toBe(3)
    expect(slot('shell-phone-more')).toBeNull()
  })

  test('a destination the phone leaves out keeps More, since only the rail draws it', async () => {
    const nav: CoreNavConfig = {
      sections: [
        section('main', [
          item('home', { icon: Icon }),
          item('runs', { icon: Icon }),
          item('reports', { icon: Icon }),
          item('cards', { mobile: false }),
        ]),
      ],
    }
    await mount([], { nav, account: null })
    expect(await found('shell-phone-more')).not.toBeNull()
  })

  test('a starred record keeps More, since only the rail lists it', async () => {
    await mount([], { nav: THREE, account: null, starred: true })
    expect(await found('shell-phone-more')).not.toBeNull()
  })

  test('a rail with an account behind More keeps More', async () => {
    await mount([], { nav: THREE })
    expect(await found('shell-phone-more')).not.toBeNull()
  })

  test('a one-item section is a link to it, not a list', async () => {
    await mount()
    const bar = await found('shell-phone-bar')
    const users = bar.querySelector('a[aria-label="Admin"]')
    expect(users?.getAttribute('href')).toBe('/users')
  })

  test('More reveals the rail, the sections behind the bar and the account included', async () => {
    await mount()
    await found('shell-phone-bar')
    const rail = await found('shell-phone-rail')
    expect(rail.hasAttribute('inert')).toBe(true)
    fireEvent.click(await found('shell-phone-more'))
    await waitFor(() => expect(rail.hasAttribute('inert')).toBe(false))
    expect(rail.textContent).toContain('Older')
    expect(slot('shell')?.hasAttribute('data-phone-rail')).toBe(true)
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(rail.hasAttribute('inert')).toBe(true))
    expect(slot('shell')?.hasAttribute('data-phone-rail')).toBe(false)
  })

  test('a section column’s items behind the bar are rows of their item in More', async () => {
    const nav: CoreNavConfig = {
      sections: [
        ...NAV.sections.slice(0, 4),
        section('later', [
          item('old', {
            sections: [{ id: 'cols', label: 'Cols', items: [item('inner')] }],
          }),
        ]),
      ],
    }
    await mount([], { nav })
    const rail = await found('shell-phone-rail')
    fireEvent.click(await found('shell-phone-more'))
    await waitFor(() => expect(rail.hasAttribute('inert')).toBe(false))
    expect(rail.querySelector('a[href="/inner"]')).not.toBeNull()
  })

  test('a tap on a link in More navigates and closes it, the current route included', async () => {
    await mount()
    await found('shell-phone-bar')
    const rail = await found('shell-phone-rail')
    const more = await found('shell-phone-more')
    const isOpen = (): boolean => !rail.hasAttribute('inert')
    const link = (): HTMLAnchorElement => {
      const el = rail.querySelector<HTMLAnchorElement>('a[href="/older"]')
      if (el === null) throw new Error('no link to /older in More')
      return el
    }
    fireEvent.click(more)
    await waitFor(() => expect(isOpen()).toBe(true))
    fireEvent.click(link())
    await waitFor(() => expect(isOpen()).toBe(false))
    await waitFor(() => expect(mounted?.state.location.pathname).toBe('/older'))
    fireEvent.click(more)
    await waitFor(() => expect(isOpen()).toBe(true))
    fireEvent.click(link())
    await waitFor(() => expect(isOpen()).toBe(false))
  })

  test('the back gesture closes More', async () => {
    await mount()
    await found('shell-phone-bar')
    const rail = await found('shell-phone-rail')
    fireEvent.click(await found('shell-phone-more'))
    await waitFor(() => expect(rail.hasAttribute('inert')).toBe(false))
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'))
    })
    await waitFor(() => expect(rail.hasAttribute('inert')).toBe(true))
  })

  test('a focused text field moves the bar out of the way, and blur brings it back', async () => {
    await mount()
    const host = await found('shell-phone-bar-host')
    const field = document.createElement('input')
    document.body.append(field)
    act(() => field.focus())
    await waitFor(() => expect(host.hasAttribute('data-hidden')).toBe(true))
    act(() => field.blur())
    await waitFor(() => expect(host.hasAttribute('data-hidden')).toBe(false))
    field.remove()
  })

  test('a search field inside an anchored popup leaves the bar where it is', async () => {
    await mount()
    const host = await found('shell-phone-bar-host')
    const popup = document.createElement('div')
    popup.setAttribute('data-side', 'top')
    popup.setAttribute('data-align', 'start')
    const field = document.createElement('input')
    popup.append(field)
    document.body.append(popup)
    act(() => field.focus())
    await settle()
    expect(host.hasAttribute('data-hidden')).toBe(false)
    popup.remove()
  })

  test('a popup placed after its field takes focus leaves the bar where it is', async () => {
    await mount()
    const host = await found('shell-phone-bar-host')
    const popup = document.createElement('div')
    const field = document.createElement('input')
    popup.append(field)
    document.body.append(popup)
    act(() => {
      field.focus()
      // an `autoFocus` field is focused as it mounts; the popup is placed only after that
      popup.setAttribute('data-side', 'top')
      popup.setAttribute('data-align', 'start')
    })
    await settle()
    expect(host.hasAttribute('data-hidden')).toBe(false)
    popup.remove()
  })

  test("another section cross-fades the drawer's rows in place", async () => {
    await mount()
    await found('shell-phone-bar')
    fireEvent.click(screen.getByRole('button', { name: 'Main, 6' }))
    await waitFor(() => expect(slot(list)?.textContent ?? '').toContain('Reports'))
    fireEvent.click(screen.getByRole('button', { name: 'Ops, new' }))
    await waitFor(() => expect(slot(list)?.textContent ?? '').toContain('Alerts'))
    // The rows that were there cross-fade out in an inert layer; the live rows are the new section's.
    const ghost = slot(list)?.querySelector('[inert][aria-hidden="true"]')
    expect(ghost?.textContent ?? '').toContain('Reports')
    expect(ghost?.textContent ?? '').not.toContain('Alerts')
    await waitFor(() => expect(slot(list)?.querySelector('[inert]') === null).toBe(true))
    expect(slot(list)?.textContent).not.toContain('Reports')
  })
})

describe("the global actions marked mobile: 'more'", () => {
  const ran: string[] = []
  const actions: GlobalAction[] = [
    { id: 'sync', kind: 'button', label: 'Sync', icon: Icon, onClick: () => ran.push('bar') },
    {
      id: 'refresh',
      kind: 'button',
      label: 'Refresh',
      icon: Icon,
      mobile: 'more',
      onClick: () => ran.push('refresh'),
    },
    {
      id: 'appearance',
      kind: 'popover',
      label: 'Appearance',
      icon: Icon,
      badge: 2,
      mobile: 'more',
      content: ({ sizeClass }) => <a href="#theme">Theme on {sizeClass}</a>,
    },
    {
      id: 'status',
      kind: 'custom',
      label: 'Status',
      mobile: 'more',
      render: () => <span>All good</span>,
    },
    {
      id: 'secret',
      kind: 'button',
      label: 'Secret',
      icon: Icon,
      mobile: 'hidden',
      onClick: () => ran.push('secret'),
    },
  ]

  async function openMore(): Promise<HTMLElement> {
    ran.length = 0
    await mount(actions)
    fireEvent.click(await found('shell-phone-more'))
    return found('shell-phone-actions')
  }

  const railClosed = (): boolean => slot('shell-phone-rail')?.hasAttribute('inert') === true

  test('More draws them and no other: the header owns the bar ones, hidden ones are nowhere', async () => {
    const rows = await openMore()
    expect(rows.textContent).toContain('Refresh')
    expect(rows.textContent).toContain('Appearance')
    expect(rows.textContent).toContain('All good')
    expect(rows.textContent).not.toContain('Sync')
    expect(rows.textContent).not.toContain('Secret')
  })

  test('a button returns the app and runs', async () => {
    await openMore()
    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }))
    expect(ran).toEqual(['refresh'])
    await waitFor(() => expect(railClosed()).toBe(true))
  })

  test('a popover opens its content with More open; a link in it returns the app', async () => {
    await openMore()
    fireEvent.click(screen.getByRole('button', { name: 'Appearance (2)' }))
    const link = await screen.findByRole('link', { name: 'Theme on compact' })
    expect(railClosed()).toBe(false)
    fireEvent.click(link)
    await waitFor(() => expect(railClosed()).toBe(true))
  })
})

describe('the focus when More closes', () => {
  async function openMore(): Promise<{ rail: HTMLElement; more: HTMLElement }> {
    await mount()
    await found('shell-phone-bar')
    const rail = await found('shell-phone-rail')
    const more = await found('shell-phone-more')
    fireEvent.click(more)
    await waitFor(() => expect(rail.contains(document.activeElement)).toBe(true))
    return { rail, more }
  }

  test('Escape and a tap on the shifted app return it to the More button', async () => {
    const { rail, more } = await openMore()
    fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(document.activeElement).toBe(more))
    expect(more.hasAttribute('data-quiet-focus')).toBe(false)
    act(() => more.blur())
    fireEvent.click(more)
    await waitFor(() => expect(rail.contains(document.activeElement)).toBe(true))
    const scrim = await found('shell-phone-rail-scrim')
    scrim.setPointerCapture = () => {}
    fireEvent.pointerDown(scrim, { clientX: 300 })
    fireEvent.pointerUp(scrim, { clientX: 300 })
    await waitFor(() => expect(document.activeElement).toBe(more))
    expect(more.hasAttribute('data-quiet-focus')).toBe(true)
  })

  test('a link tap leaves it alone, for the new page to take', async () => {
    const { rail, more } = await openMore()
    fireEvent.click(rail.querySelector('a[href="/old"]')!)
    await waitFor(() => expect(rail.hasAttribute('inert')).toBe(true))
    await settle()
    await frame()
    expect(document.activeElement).not.toBe(more)
  })
})

const places = (bar: HTMLElement): string[] =>
  [...bar.querySelectorAll('a, button')].map((el) => el.getAttribute('aria-label') ?? '')

describe('a block at the top and the bar without More', () => {
  const act = { label: 'Record', icon: Icon, onPress: () => {} }

  test('the rail behind More shows a top block at its head', async () => {
    await mount([], {
      blocks: [{ kind: 'custom', id: 'state', placement: 'top', render: () => <span>Live</span> }],
    })
    await found('shell-phone-bar')
    fireEvent.click(document.querySelector('[data-slot="shell-phone-more"]')!)
    const top = await found('shell-rail-top')
    expect(top.textContent).toBe('Live')
    expect(top.parentElement?.firstElementChild).toBe(top)
  })

  test('the default stays four slots and More', async () => {
    await mount()
    const bar = await found('shell-phone-bar')
    expect(places(bar)).toEqual(['Main, 6', 'Admin', 'Ops, new', 'Docs', 'More, 1'])
  })

  test('without More the five sections are five places', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await mount([], { account: null, mobileBar: { more: false } })
      const bar = await found('shell-phone-bar')
      expect(places(bar)).toEqual(['Main, 6', 'Admin', 'Ops, new', 'Docs', 'Later, 1'])
      expect(slot('shell-phone-rail')).toBeNull()
      expect(warn).not.toHaveBeenCalled()
    } finally {
      warn.mockRestore()
    }
  })

  test('the act stands in the middle, takes a place and is never current', async () => {
    const onPress = mock(() => {})
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await mount([], { account: null, mobileBar: { more: false, action: { ...act, onPress } } })
      const bar = await found('shell-phone-bar')
      expect(places(bar)).toEqual(['Main, 6', 'Admin', 'Record', 'Ops, new', 'Docs'])
      const button = screen.getByRole('button', { name: 'Record' })
      expect(button.hasAttribute('aria-current')).toBe(false)
      fireEvent.click(button)
      expect(onPress).toHaveBeenCalledTimes(1)
    } finally {
      warn.mockRestore()
    }
  })

  test('an act with a target on its own page is a link that is not current', async () => {
    await mount([], {
      mobileBar: { action: { label: 'Home act', icon: Icon, href: '#record' } },
    })
    const bar = await found('shell-phone-bar')
    expect(places(bar)).toEqual(['Main, 6', 'Admin', 'Home act', 'Ops, new', 'More, 1'])
    expect(screen.getByRole('link', { name: 'Home act' }).hasAttribute('aria-current')).toBe(false)
  })

  test('a route act on its own page is not current either', async () => {
    await mount([], {
      mobileBar: {
        action: { label: 'Home act', icon: Icon, href: navTarget({ to: '/home' } as never) },
      },
    })
    await found('shell-phone-bar')
    const link = screen.getByRole('link', { name: 'Home act' })
    expect(link.getAttribute('href')).toBe('/home')
    expect(link.hasAttribute('aria-current')).toBe(false)
  })

  test('a dev warning names what is left without a way', async () => {
    const warn = spyOn(console, 'warn').mockImplementation(() => {})
    try {
      await mount([], {
        blocks: [{ kind: 'custom', id: 'state', render: () => <span /> }],
        mobileBar: { more: false, action: act },
      })
      await found('shell-phone-bar')
      await waitFor(() => expect(warn).toHaveBeenCalledTimes(1))
      const message = String(warn.mock.calls[0]?.[0])
      for (const name of ['Old', 'Older', 'rail block "state"', 'the account']) {
        expect(message).toContain(name)
      }
    } finally {
      warn.mockRestore()
    }
  })
})
