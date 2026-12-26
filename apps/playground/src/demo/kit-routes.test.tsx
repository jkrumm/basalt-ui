/**
 * The Kit gallery: every destination is one click from the nav, and each renders a page
 * with real content through the app's own route tree, shell and peek layer (memory history, no server).
 */
import { QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider, createMemoryHistory, createRouter } from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { persisted } from 'basalt-ui'
import { createQueryClient } from 'basalt-ui/data'
import { BasaltProvider, routerDefaults } from 'basalt-ui/router'
import { afterEach, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { ReactNode } from 'react'
import { localeStore } from './i18n'
import { PHOTOS } from './kit-photos'
import { LocalizedProvider } from './localized-provider'
import { OVERLAYS } from './overlays'
import { NAV } from './nav-model'
import { supplierOf } from './ref-inventory'
import { WordsProvider } from './words-provider'

afterEach(cleanup)

// The route tree is generated (gitignored). Every run writes it again: a file already there may be another commit's
// (the factory's step host keeps ignored files between trees), and its imports then name routes that are gone.
const PLAYGROUND = join(import.meta.dir, '..', '..')
const generated = Bun.spawnSync(['bunx', 'tsr', 'generate'], { cwd: PLAYGROUND })
if (generated.exitCode !== 0) throw new Error(`tsr generate failed: ${generated.stderr.toString()}`)
const { routeTree } = await import('../routeTree.gen')

const first = PHOTOS[0]
const second = PHOTOS[1]
if (first === undefined || second === undefined)
  throw new Error('kit fixture: fewer than two photos')

function makeRouter(url: string) {
  const queryClient = createQueryClient()
  const defaults = routerDefaults()
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [url] }),
    context: { queryClient },
    ...defaults.options,
    Wrap: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  })
  defaults.bind(router)
  return { router, link: defaults.link }
}

// The app registers its router in `main.tsx`, which this test program does not include: `defineNav` checks every
// `to` against the registered tree, so the test registers the same tree here.
declare module '@tanstack/react-router' {
  interface Register {
    router: ReturnType<typeof makeRouter>['router']
  }
}

function mount(url: string): ReturnType<typeof makeRouter>['router'] {
  const { router, link } = makeRouter(url)
  render(
    <WordsProvider>
      <BasaltProvider link={link}>
        <RouterProvider router={router} />
      </BasaltProvider>
    </WordsProvider>,
  )
  return router
}

/** As `main.tsx` mounts it: the provider follows the reader's language. */
function mountLocalized(url: string): void {
  const { router, link } = makeRouter(url)
  render(
    <LocalizedProvider link={link}>
      <RouterProvider router={router} />
    </LocalizedProvider>,
  )
}

describe('the nav', () => {
  test('is ten examples in order and then All pages, none with a column', () => {
    expect(NAV.sections.map((s) => s.id)).toEqual(['examples', 'index'])
    expect(NAV.sections[1]!.items.map((item) => String(item.link.to))).toEqual(['/all'])
    const items = NAV.sections[0]!.items
    expect(items.map((item) => String(item.link.to))).toEqual([
      '/',
      '/ref/parts',
      '/table',
      '/kit/board',
      '/kit/dashboard',
      '/charts',
      '/kit/forms/whole',
      '/ref/settings',
      '/ref/mail',
      '/ref/assistant',
    ])
    expect(items.filter((item) => 'sections' in item)).toEqual([])
    expect(items.length).toBeLessThanOrEqual(10)
  })
})

describe('the tree pages', () => {
  test('both tree pages draw their tree', async () => {
    mount('/kit/tree')
    expect((await screen.findAllByRole('tree')).length).toBeGreaterThan(0)
    cleanup()
    mount('/kit/tree-record')
    expect((await screen.findAllByRole('tree')).length).toBeGreaterThan(0)
  })
})

describe('the rebuilt references', () => {
  test('reliability index: four strip figures and the table', async () => {
    mount('/kit/reach/slo')
    expect(await screen.findByRole('table')).toBeDefined()
    expect(document.querySelectorAll('[data-slot="card-strip-stat"]').length).toBe(4)
  })
})

describe('the settings menu', () => {
  afterEach(() => {
    OVERLAYS.close({ all: true })
    localeStore.reset()
    localStorage.clear()
  })

  test('Language lists the five languages under their own names; a pick switches the package words', async () => {
    mountLocalized('/kit/board')
    fireEvent.click((await screen.findAllByRole('button', { name: 'Settings' }))[0]!)
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Language' }))
    const dialog = await screen.findByRole('dialog', { name: 'Language' })
    const radios = within(dialog).getAllByRole('radio')
    expect(
      radios.map((radio) => radio.getAttribute('aria-label') ?? radio.textContent),
    ).toHaveLength(5)
    for (const name of ['English', 'Deutsch', 'Español', 'Français', '简体中文']) {
      expect(within(dialog).getByText(name)).toBeDefined()
    }
    expect(
      within(dialog).getByRole('radio', { name: 'English' }).getAttribute('aria-checked'),
    ).toBe('true')
    fireEvent.click(within(dialog).getByRole('radio', { name: 'Deutsch' }))
    expect(localeStore.get()).toBe('de-DE')
    // The modal hides the page from the accessibility tree: close it, then read the shell's own word.
    OVERLAYS.close({ all: true })
    expect(
      (await screen.findAllByRole('button', { name: 'Einstellungen', hidden: true })).length,
    ).toBeGreaterThan(0)
  })
})

describe('the Kit pages', () => {
  test('page controls: the view tabs, the four filters and the photos table', async () => {
    mount('/kit/controls')
    expect(await screen.findByText(first.title)).toBeDefined()
    expect(screen.getAllByRole('tab', { name: 'Table' }).length).toBeGreaterThan(0)
    expect(screen.getAllByText('Search').length).toBeGreaterThan(0)
  })

  test('page controls: the cards view lists the same photos', async () => {
    mount('/kit/controls?as=cards')
    expect(await screen.findByText(first.title)).toBeDefined()
  })

  test('inspector aside: a selected row shows its facts, views and actions', async () => {
    mount(`/kit/aside?photo=${second.id}`)
    expect(await screen.findByRole('button', { name: 'Pick' })).toBeDefined()
    expect(screen.getAllByText('Exposure').length).toBeGreaterThan(0)
  })

  test('peek: the list links each photo, and an open peek shows the photo', async () => {
    mount(`/kit/peek?peek=photo/${first.id}`)
    const dialog = await screen.findByRole('dialog', { name: first.title })
    expect(within(dialog).getByText('Exposure')).toBeDefined()
    expect(screen.getAllByRole('link', { name: first.title }).length).toBeGreaterThan(0)
  })

  test('account settings: each section is a child route the inner nav marks', async () => {
    mount('/kit/account/notifications')
    const nav = await screen.findByRole('navigation', { name: 'Account settings' })
    await waitFor(() =>
      expect(nav.querySelector('[aria-current="page"]')?.textContent).toContain('Notifications'),
    )
    expect(
      within(nav)
        .getByRole('link', { name: /Billing/ })
        .getAttribute('href'),
    ).toBe('/kit/account/billing')
  })

  test('dependency chain: one dataset as the chain, the nested table and the flat table', async () => {
    mount('/kit/chain')
    expect((await screen.findAllByText('Provision the new cluster')).length).toBeGreaterThan(0)
    const chain = document.querySelector('[data-slot="chain-graph"]')
    expect(chain?.querySelectorAll('[data-slot="chain-node"]').length).toBe(14)
    expect(screen.queryByRole('table')).toBeNull()
    cleanup()
    mount('/kit/chain?as=nested')
    const tree = await screen.findByRole('treegrid')
    expect(tree.querySelectorAll('tbody tr[aria-level="3"]').length).toBeGreaterThan(0)
    expect(document.querySelector('[data-slot="chain-view"]')).toBeNull()
    cleanup()
    mount('/kit/chain?as=table')
    const flat = await screen.findByRole('table')
    expect(flat.querySelectorAll('tbody tr').length).toBe(14)
    expect(flat.querySelector('tbody tr[aria-level]')).toBeNull()
  })

  test("a photo's own page", async () => {
    mount(`/kit/photos/${first.id}`)
    expect(await screen.findByText('Exposure')).toBeDefined()
  })
})

describe('the Kit forms', () => {
  test('inputs: every control in its five states', async () => {
    mount('/kit/forms/inputs')
    const text = await screen.findByRole('region', { name: 'Text' })
    expect(within(text).getAllByRole('textbox').length).toBe(5)
    expect(within(text).getByRole('textbox', { name: 'Read-only' })).toHaveProperty(
      'readOnly',
      true,
    )
    expect(within(text).getByText('Enter a full address, like ada@example.com.')).toBeDefined()
    const checks = screen.getByRole('region', { name: 'Checkbox' })
    expect(within(checks).getByRole('checkbox', { name: 'Filled' })).toBeDefined()
  })

  test('choices: select, segmented, radios and a checkbox group', async () => {
    mount('/kit/forms/choices')
    expect(await screen.findByRole('radiogroup', { name: 'Rollout' })).toBeDefined()
    const events = screen.getByRole('group', { name: 'Notify me when' })
    expect(within(events).getAllByRole('checkbox').length).toBe(4)
  })

  test('dates and numbers: the two pickers and the sliders', async () => {
    mount('/kit/forms/dates')
    expect(await screen.findByRole('button', { name: /^Launch day: / })).toBeDefined()
    expect(screen.getAllByRole('slider').length).toBe(3)
  })

  test('buttons: variants, icons, states and the menu button', async () => {
    mount('/kit/forms/buttons')
    expect((await screen.findAllByRole('button', { name: 'Deploy' })).length).toBeGreaterThan(1)
    // The header's kebab carries the same name: the query stays inside the page.
    expect(
      within(screen.getByRole('main')).getByRole('button', { name: 'More actions' }),
    ).toBeDefined()
  })

  test('whole forms: the create dialog, the settings form and the steps, each on TanStack Form', async () => {
    mount('/kit/forms/whole')
    expect(await screen.findByRole('button', { name: 'New service' })).toBeDefined()
    expect(screen.getByText('checkout')).toBeDefined()
    cleanup()
    mount('/kit/forms/whole?form=settings')
    expect(await screen.findByRole('button', { name: 'Save settings' })).toBeDefined()
    cleanup()
    mount('/kit/forms/whole?form=steps')
    const steps = await screen.findByRole('navigation', { name: 'Progress' })
    expect(within(steps).getAllByText('Basics').length).toBeGreaterThan(0)
  })
})

describe('the reference pages', () => {
  test('list: the parts load into the grid under the saved views', async () => {
    mount('/ref/parts')
    expect(await screen.findByText('Hex bolt M8 x 40, A2 stainless')).toBeDefined()
    expect(await screen.findByText('To reorder')).toBeDefined()
  })

  test('list: New part says it does nothing', async () => {
    mount('/ref/parts')
    fireEvent.click(await screen.findByRole('button', { name: 'New part' }))
    expect(await screen.findByText('Sample page: this action does nothing')).toBeDefined()
  })

  test('the shell draws no made-up progress', async () => {
    mount('/ref/parts')
    expect(await screen.findByText('To reorder')).toBeDefined()
    expect(screen.queryByText('Getting started')).toBeNull()
  })

  test('list: a saved view and a filter go into the address, which mounts the same rows', async () => {
    const router = mount('/ref/parts')
    fireEvent.click(await screen.findByRole('tab', { name: /^To reorder/ }))
    await waitFor(() => expect(router.state.location.searchStr).toContain('ref-parts.view=reorder'))
    expect(router.state.location.searchStr).toContain('ref-parts.table.')
    const rows = (): string[] => screen.getAllByRole('row').map((row) => row.textContent ?? '')
    const shown = rows()
    const url = router.state.location.href
    cleanup()
    localStorage.clear()
    mount(url)
    await waitFor(() => expect(rows()).toEqual(shown))
  })

  test('mail: the inbox lists the mail under day groups and opens a thread from the address', async () => {
    mount('/ref/mail?mail=mail-4')
    expect(await screen.findByRole('list', { name: 'Inbox' })).toBeDefined()
    expect(
      await screen.findByRole('region', { name: 'Re: Thread pitch on the M8 batch' }),
    ).toBeDefined()
    expect(await screen.findByRole('region', { name: /· \d+ messages?$/ })).toBeDefined()
  })

  test('mail: E archives the open mail and opens the next, Z brings it back', async () => {
    const router = mount('/ref/mail?mail=mail-4')
    await screen.findByRole('region', { name: 'Re: Thread pitch on the M8 batch' })
    fireEvent.keyDown(document.body, { key: 'e' })
    await waitFor(() => expect(router.state.location.search).not.toMatchObject({ mail: 'mail-4' }))
    expect(router.state.location.searchStr).toMatch(/mail=mail-\d+/)
    expect(screen.queryByRole('region', { name: 'Re: Thread pitch on the M8 batch' })).toBeNull()
    fireEvent.keyDown(document.body, { key: 'z' })
    await waitFor(() => expect(router.state.location.searchStr).toMatch(/mail=mail-4(?!\d)/))
    expect(
      await screen.findByRole('region', { name: 'Re: Thread pitch on the M8 batch' }),
    ).toBeDefined()
  })

  test('notes: a note named in the address opens beside the list', async () => {
    mount('/ref/notes?note=note-3')
    const titles = await screen.findAllByText('Shaft seals leaking at 3 bar')
    expect(titles.length).toBeGreaterThan(1)
  })

  test('record: the overview shows the contact and the orders tab lists the orders', async () => {
    mount('/ref/suppliers/sup-4')
    expect(await screen.findByRole('button', { name: 'Edit Contact' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Edit Contact' }).textContent).toBe('Lukas Gruber')
    cleanup()
    mount('/ref/suppliers/sup-4?tab=orders')
    expect((await screen.findAllByText(/^PO-2026-/)).length).toBeGreaterThan(0)
  })

  test('record: the supplier is named once, in the band, and its lead time edits in place', async () => {
    mount('/ref/suppliers/sup-4')
    const lead = await screen.findByRole('button', { name: 'Edit Quoted lead time' })
    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]!.closest('[data-slot="page-bar"]')).not.toBeNull()
    const name = supplierOf('sup-4')!.name
    expect(
      [...document.querySelectorAll('[data-slot="entity-title"]')].filter((el) =>
        el.textContent?.includes(name),
      ),
    ).toHaveLength(1)
    // The band prints it twice (breadcrumb leaf and heading); nothing below the band repeats it.
    const outside = screen
      .getAllByText(name)
      .filter(
        (el) =>
          el.closest('[data-slot="page-bar"]') === null &&
          el.getAttribute('data-slot') !== 'page-breadcrumb-leaf',
      )
    expect(outside).toHaveLength(0)
    fireEvent.click(lead)
    const input = screen.getByRole('textbox', { name: 'Quoted lead time' })
    fireEvent.change(input, { target: { value: '21' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByRole('button', { name: 'Edit Quoted lead time' }).textContent).toBe(
      '21 days',
    )
  })

  test('record: the overview relates the parts it supplies as cards that link their record', async () => {
    mount('/ref/suppliers/sup-4')
    await screen.findByRole('button', { name: 'Edit Quoted lead time' })
    const cards = document.querySelectorAll('[data-slot="relationship-card"]')
    expect(cards.length).toBeGreaterThan(0)
    expect(cards.length).toBeLessThanOrEqual(4)
    for (const card of cards) {
      const href = card.querySelector('[data-slot="relationship-link"]')?.getAttribute('href')
      expect(href).toMatch(/^\/ref\/part\/[^/]+$/)
      expect(card.querySelectorAll('dt').length).toBe(3)
    }
  })

  test('record: the tabs carry counts and the activity tab heads its feed by period', async () => {
    mount('/ref/suppliers/sup-4?tab=activity')
    await screen.findByRole('tab', { name: /^Activity \d+$/ })
    for (const tab of ['Orders', 'Parts', 'Notes']) {
      expect(screen.getByRole('tab', { name: new RegExp(`^${tab} \\d+$`) })).toBeDefined()
    }
    const headings = [...document.querySelectorAll('[data-slot="event-list-header"]')].map((h) =>
      (h.firstChild?.textContent ?? '').trim(),
    )
    expect(headings.length).toBeGreaterThan(0)
    expect(
      headings.every((h) => /^(This week|Earlier this month|[A-Z][a-z]+|\d{4})$/.test(h)),
    ).toBe(true)
    expect(headings).not.toContain('Today')
  })

  test('create flow: the new-order wizard opens on its first step', async () => {
    mount('/ref/suppliers/sup-4?order=true')
    expect(await screen.findByText('Who is the order for?')).toBeDefined()
  })

  test('create flow: a placed order shows on the orders tab of its supplier', async () => {
    const router = mount('/ref/suppliers/sup-4?order=true')
    await screen.findByText('Who is the order for?')
    const primary = (): HTMLButtonElement =>
      document.querySelector<HTMLButtonElement>('[data-slot="wizard-footer"] button')!
    fireEvent.click(primary())
    fireEvent.click(screen.getByRole('combobox', { name: /^Part/ }))
    const option = (await screen.findAllByRole('option'))[0]!
    fireEvent.pointerDown(option)
    fireEvent.click(option)
    const quantity = screen.getByRole('textbox', { name: /^Quantity/ })
    fireEvent.change(quantity, { target: { value: '3' } })
    fireEvent.blur(quantity)
    await waitFor(() => expect(primary().hasAttribute('data-disabled')).toBe(false))
    fireEvent.click(primary())
    fireEvent.click(primary())
    expect(primary().textContent).toBe('Place order')
    fireEvent.click(primary())
    expect(await screen.findByText('PO-2026-0143')).toBeDefined()
    expect(router.state.location.href).toBe('/ref/suppliers/sup-4?tab=orders')
    expect(localStorage.getItem('basalt:form:ref-new-order-sup-4')).toBeNull()
  })

  test('builder: the workflow groups draw on the canvas and the checklist names the open issue', async () => {
    mount('/ref/flow')
    expect(await screen.findByText('Stock drops under its minimum')).toBeDefined()
    expect(
      screen.getByRole('button', { name: /Connect the accounting app so step 3/ }),
    ).toBeDefined()
  })

  test('schedule: the week of deliveries and calls, and an entry by its address', async () => {
    mount('/ref/schedule')
    expect((await screen.findAllByLabelText(/ call, /)).length).toBeGreaterThan(0)
    cleanup()
    mount('/ref/events/e-197')
    expect((await screen.findAllByText('Delivery')).length).toBeGreaterThan(0)
  })

  test('schedule: a reload keeps the view and the date', async () => {
    const router = mount('/ref/schedule')
    const month = (): Element | null => document.querySelector('[data-slot="schedule-month"]')
    const range = (): string | null | undefined =>
      document.querySelector('[data-slot="schedule-range"]')?.textContent
    // The header's switch is drawn once per size tier; either one writes the field.
    fireEvent.click((await screen.findAllByText('Month'))[0]!)
    await waitFor(() => expect(month()).not.toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    await waitFor(() => expect(range()).toBe('December 2026'))
    const address = router.state.location.href
    cleanup()
    mount(address)
    await waitFor(() => expect(range()).toBe('December 2026'))
    expect(month()).not.toBeNull()
  })

  test('settings: the matrix and the danger row sit in their sections', async () => {
    mount('/ref/settings?section=notifications')
    expect((await screen.findAllByText('Events and channels')).length).toBeGreaterThan(0)
    cleanup()
    mount('/ref/settings?section=workspace')
    expect((await screen.findAllByText('Delete inventory')).length).toBeGreaterThan(0)
  })
})

describe('the mailbox composer', () => {
  const home = persisted<'inline' | 'surface'>('ref-mail:composer', {
    version: 1,
    initial: 'inline',
  })
  const present = persisted<'peek' | 'window' | 'page'>('panel:compose:present', {
    version: 1,
    initial: 'window',
  })
  const SUBJECT = 'Re: Thread pitch on the M8 batch'

  afterEach(() => {
    home.reset()
    present.reset()
    localStorage.clear()
  })

  test('a reply opens under the thread; moved to the surface, it opens as a window there next time', async () => {
    mount('/ref/mail?mail=mail-4&compose=reply')
    const lead = await screen.findByText('Reply to Katrin Brenner')
    expect(lead.closest('[data-slot="peek"]')).toBeNull()
    expect(lead.closest('[data-slot="mail-thread"]')).not.toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Pop out' }))
    const panel = await screen.findByRole('dialog', { name: SUBJECT })
    expect(panel.getAttribute('data-present')).toBe('window')
    expect(home.get()).toBe('surface')
    cleanup()
    mount('/ref/mail?mail=mail-4&compose=reply')
    expect(
      (await screen.findByRole('dialog', { name: SUBJECT })).getAttribute('data-present'),
    ).toBe('window')
    fireEvent.click(screen.getByRole('button', { name: 'Reply under the thread' }))
    expect(await screen.findByText('Reply to Katrin Brenner')).toBeDefined()
    expect(home.get()).toBe('inline')
  })

  for (const choice of ['peek', 'page'] as const) {
    test(`a new mail opens as the ${choice} the reader picked for the compose kind`, async () => {
      present.set(choice)
      mount('/ref/mail?compose=new')
      const dialog = await screen.findByRole('dialog', { name: 'New email' })
      expect(dialog.getAttribute('data-present')).toBe(choice)
    })
  }

  // Unmounting closes the composer as a close does (the panel's close is the browser's to prove: happy-dom stalls on it).
  test('a draft survives closing the composer and comes back when it opens again', async () => {
    mount('/ref/mail?compose=new')
    const dialog = await screen.findByRole('dialog', { name: 'New email' })
    fireEvent.change(within(dialog).getByRole('textbox', { name: /^To/ }), {
      target: { value: 'erik.holm@nordlager.example' },
    })
    fireEvent.input(within(dialog).getByRole('textbox', { name: 'Message' }), {
      target: { value: 'Please confirm the new delivery date.' },
    })
    cleanup()
    mount('/ref/mail?compose=new')
    const again = await screen.findByRole('dialog', { name: 'New email' })
    await waitFor(() =>
      expect(
        (within(again).getByRole('textbox', { name: 'Message' }) as HTMLTextAreaElement).value,
      ).toBe('Please confirm the new delivery date.'),
    )
    expect((within(again).getByRole('textbox', { name: /^To/ }) as HTMLInputElement).value).toBe(
      'erik.holm@nordlager.example',
    )
  })
})

describe('the auth pages', () => {
  const field = (token: string): HTMLInputElement => {
    const found = document.querySelector<HTMLInputElement>(`input[autocomplete="${token}"]`)
    if (found === null) throw new Error(`no field with autocomplete ${token}`)
    return found
  }

  test('sign in draws outside the shell, each field names its autofill token', async () => {
    mount('/sign-in')
    expect(await screen.findByRole('heading', { level: 1, name: 'Sign in' })).toBeDefined()
    expect(document.querySelector('[data-slot="shell-main"]')).toBeNull()
    expect(field('username')).toBeDefined()
    expect(field('current-password')).toBeDefined()
  })

  test('sign in: a wrong pair shows the error, demo and demo lands on the tour', async () => {
    mount('/sign-in')
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    fireEvent.input(field('username'), { target: { value: 'ada' } })
    fireEvent.input(field('current-password'), { target: { value: 'nope' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText(/The username or password is wrong/)).toBeDefined()
    fireEvent.input(field('username'), { target: { value: 'demo' } })
    fireEvent.input(field('current-password'), { target: { value: 'demo' } })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    await waitFor(() => expect(document.querySelector('[data-slot="shell-main"]')).not.toBeNull())
  })

  test('sign in: blur and submit check a field', async () => {
    mount('/sign-in')
    await screen.findByRole('heading', { level: 1, name: 'Sign in' })
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('Enter your username.')).toBeDefined()
    expect(screen.getByText('Enter your password.')).toBeDefined()
  })

  test('sign in: the forgotten-password link ends in a sent state', async () => {
    mount('/sign-in')
    fireEvent.click(await screen.findByRole('button', { name: 'Forgot your password?' }))
    fireEvent.input(field('email'), { target: { value: 'ada@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Send reset link' }))
    expect(await screen.findByText('Check your inbox')).toBeDefined()
    expect(screen.getByText(/ada@example.com, a reset link is on its way/)).toBeDefined()
  })

  test('register: the taken address comes back on its field, a new one lands on the tour', async () => {
    mount('/register')
    await screen.findByRole('heading', { level: 1, name: 'Create your account' })
    fireEvent.input(field('name'), { target: { value: 'Ada' } })
    fireEvent.input(field('email'), { target: { value: 'demo@example.com' } })
    fireEvent.input(field('new-password'), { target: { value: 'correct horse' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(
      await screen.findByText('An account with this address exists. Sign in instead.'),
    ).toBeDefined()
    fireEvent.input(field('email'), { target: { value: 'ada@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
    await waitFor(() => expect(document.querySelector('[data-slot="shell-main"]')).not.toBeNull())
  })
})

describe('all pages', () => {
  const UNLISTED = ['/cards', '/overview', '/settings']

  test('the rail and All pages link every page without a parameter', async () => {
    const router = mount('/all')
    await screen.findByText('Rebuilt references')
    const linked = new Set([
      ...screen.getAllByRole('link').map((link) => link.getAttribute('href')),
      ...NAV.sections.flatMap((s) => s.items.map((item) => String(item.link.to))),
    ])
    const paths = Object.keys(router.routesByPath)
      .map((path) => path.replace(/(?<=.)\/$/, ''))
      .filter(
        (path) =>
          !path.includes('$') &&
          !path.startsWith('/cycle/') &&
          // The account's sections are reached through their parent.
          !path.startsWith('/kit/account/') &&
          !UNLISTED.includes(path),
      )
    expect(paths.length).toBeGreaterThan(40)
    expect(paths.filter((path) => !linked.has(path))).toEqual([])
  })

  test('each entry is named as its page names itself, so the palette finds that name', async () => {
    const router = mount('/all')
    await screen.findByText('Rebuilt references')
    const titles = new Map(
      Object.entries(router.routesByPath).map(([path, route]) => [
        path,
        route.options.staticData?.title,
      ]),
    )
    const differing = screen.getAllByRole('link').flatMap((link) => {
      const href = link.getAttribute('href') ?? ''
      const own = titles.get(href)
      // The rail's links carry their short nav labels.
      const inRail = NAV.sections.some((s) => s.items.some((item) => item.link.to === href))
      if (own === undefined || inRail) return []
      return (link.textContent ?? '').startsWith(typeof own === 'function' ? own('en') : own)
        ? []
        : [href]
    })
    expect(differing).toEqual([])
  })
})
