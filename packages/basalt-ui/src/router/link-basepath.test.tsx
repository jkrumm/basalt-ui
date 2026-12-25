/** An in-app path through the link adapter under a router base path: the anchor carries the base. */
import { act, cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'bun:test'
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { routerDefaults } from './defaults'

afterEach(cleanup)

const { link: Link } = routerDefaults()

async function mount(basepath?: string) {
  const root = createRootRoute({
    component: () => (
      <>
        <Link href="/orders?tab=open#top" aria-label="internal">
          internal
        </Link>
        <Link href="/app/orders" aria-label="based">
          based
        </Link>
        <Link {...{ download: true }} href="/orders.csv" aria-label="file">
          file
        </Link>
      </>
    ),
  })
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: '/' }),
      createRoute({ getParentRoute: () => root, path: '/orders' }),
    ]),
    history: createMemoryHistory({ initialEntries: [basepath ?? '/'] }),
    ...(basepath !== undefined && { basepath }),
  })
  await router.load()
  render(<RouterProvider router={router} />)
  await screen.findByLabelText('internal')
  return router
}

const hrefOf = (label: string) => screen.getByLabelText(label).getAttribute('href')

describe('InAppLink and the router base path', () => {
  test('writes the base path into href, once', async () => {
    await mount('/app')
    expect(hrefOf('internal')).toBe('/app/orders?tab=open#top')
    expect(hrefOf('based')).toBe('/app/orders')
    expect(hrefOf('file')).toBe('/orders.csv')
  })

  test('without a base path the href stays as written', async () => {
    await mount()
    expect(hrefOf('internal')).toBe('/orders?tab=open#top')
    expect(hrefOf('based')).toBe('/app/orders')
  })

  for (const label of ['internal', 'based']) {
    test(`a click on the ${label} link navigates once, under the base once`, async () => {
      const router = await mount('/app')
      const pushed: string[] = []
      router.history.subscribe(({ location }) => pushed.push(location.href))
      await act(async () => screen.getByLabelText(label).click())
      await waitFor(() => expect(router.state.location.pathname).toBe('/orders'))
      expect(pushed).toHaveLength(1)
      expect(pushed[0]).toStartWith('/app/orders')
      expect(pushed[0]).not.toContain('/app/app')
    })
  }
})
