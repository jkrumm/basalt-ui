/**
 * The shipped blocks' figures, dates and restores, on a small fixture: a block folder holds only the
 * files its `block.json` names, so their tests live with the app that renders them.
 */
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from '@tanstack/react-router'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { BasaltProvider, createFormat } from 'basalt-ui'
import type { View } from 'basalt-ui/table'
import { afterEach, describe, expect, test } from 'bun:test'
import { NewOrderDialog } from '../../../../packages/basalt-ui/blocks/create-flow/NewOrderDialog'
import {
  ListPage,
  createPartViews,
  partsControls,
} from '../../../../packages/basalt-ui/blocks/list-page/ListPage'
import type { Part } from '../../../../packages/basalt-ui/blocks/list-page/model'
import { PartRecord } from '../../../../packages/basalt-ui/blocks/list-page/PartRecord'
import { NEW_ORDER_WORDS } from '../../../../packages/basalt-ui/blocks/create-flow/words'
import { LIST_PAGE_WORDS } from '../../../../packages/basalt-ui/blocks/list-page/words'

const NEW_YORK = 'America/New_York'
/** 20:00 on 23 November in New York, already the 24th in UTC. */
const EVENING = Date.UTC(2026, 10, 24, 1, 0)

const part = (id: string, nextDelivery: string): Part => ({
  id,
  sku: id,
  name: `Part ${id}`,
  category: 'seals',
  supplierId: 'sup-1',
  supplier: 'Supplier',
  buyer: 'Buyer',
  tags: [],
  stock: 'in-stock',
  plan: 'No action',
  onHand: 1,
  reorderAt: 1,
  unitCost: 1,
  value: 1,
  nextDelivery,
})

afterEach(() => {
  cleanup()
  localStorage.clear()
})

describe('list page: Deliveries in 7 days', () => {
  const figure = async (dates: string[], now: number, timeZone: string): Promise<string> => {
    const parts = dates.map((day, i) => part(`p-${i}`, day))
    const root = createRootRoute({
      validateSearch: partsControls.validateSearch,
      search: { middlewares: partsControls.middlewares },
      component: () => (
        <ListPage
          parts={{ data: parts, isPending: false, isError: false, error: null }}
          viewStore={createPartViews(parts)}
          now={now}
          baseline={{ stockValue: 0, deliveries: 0 }}
          supplierHref={() => '/' as never}
          onReplan={() => undefined}
          onSave={() => undefined}
        />
      ),
    })
    const router = createRouter({ routeTree: root, history: createMemoryHistory() })
    await router.load()
    render(
      <BasaltProvider timeZone={timeZone}>
        <RouterProvider router={router as never} />
      </BasaltProvider>,
    )
    const title = await screen.findByText(LIST_PAGE_WORDS.summary.deliveries)
    const cell = title.closest('[data-slot="stat-cell"]')
    const value = cell?.querySelector('[data-basalt-figure]')?.textContent ?? ''
    cleanup()
    return value
  }

  test('counts today and the seventh day, not an overdue or an eighth day', async () => {
    const days = ['2026-11-22', '2026-11-23', '2026-11-30', '2026-12-01']
    expect(await figure(days, Date.UTC(2026, 10, 23, 9, 0), 'UTC')).toBe('2')
  })

  test("today is the day in the app's zone", async () => {
    const days = ['2026-11-22', '2026-11-23', '2026-11-30']
    expect(await figure(days, EVENING, NEW_YORK)).toBe('2')
  })
})

test('a saved view with a search term has no count', async () => {
  const store = createPartViews([part('a', '2026-11-23')])
  const [seeded] = await store.list('ref-parts')
  const all: View = {
    ...seeded!,
    state: { ...seeded!.state, request: { ...seeded!.state.request, filters: [] } },
  }
  const searched: View = {
    ...all,
    state: { ...all.state, request: { ...all.state.request, q: 'bolt' } },
  }
  expect(await store.count?.('ref-parts', all)).toBe(1)
  expect(await store.count?.('ref-parts', searched)).toBeUndefined()
})

test('a calendar day prints as that day west of UTC', () => {
  render(
    <BasaltProvider timeZone={NEW_YORK}>
      <PartRecord part={part('a', '2026-11-23')} onSave={() => undefined} words={LIST_PAGE_WORDS} />
    </BasaltProvider>,
  )
  const day = createFormat({ timeZone: 'UTC' }).date('2026-11-23')
  expect(screen.getByText(day)).toBeDefined()
})

test("the default due day counts the lead time from today in the app's zone", async () => {
  render(
    <BasaltProvider timeZone={NEW_YORK}>
      <NewOrderDialog
        supplier={{ id: 'sup-1', name: 'Supplier', leadDays: 5 }}
        suppliers={[{ id: 'sup-1', name: 'Supplier', leadDays: 5 }]}
        parts={[]}
        now={EVENING}
        open
        onOpenChange={() => undefined}
        save={() => Promise.resolve()}
        onCreated={() => undefined}
      />
    </BasaltProvider>,
  )
  const due = createFormat({ timeZone: 'UTC' }).date('2026-11-28')
  expect(await screen.findByText(due)).toBeDefined()
})

test('a draft left on the first step survives a reload', async () => {
  const open = (): void => {
    render(
      <BasaltProvider>
        <NewOrderDialog
          supplier={{ id: 'sup-1', name: 'Supplier', leadDays: 5 }}
          suppliers={[{ id: 'sup-1', name: 'Supplier', leadDays: 5 }]}
          parts={[]}
          now={EVENING}
          open
          onOpenChange={() => undefined}
          save={() => Promise.resolve()}
          onCreated={() => undefined}
        />
      </BasaltProvider>,
    )
  }
  open()
  fireEvent.change(await screen.findByLabelText(/^Reference/), { target: { value: 'PO-77' } })
  cleanup()
  open()
  // A restored draft opens on its first unfinished step; the preview beside it names the reference.
  expect(await screen.findByText(NEW_ORDER_WORDS.preview.reference('PO-77'))).toBeDefined()
})
