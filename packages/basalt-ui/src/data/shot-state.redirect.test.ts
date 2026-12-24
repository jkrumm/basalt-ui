/**
 * `keepShotState` through a real redirect: the parameter arrives at the target and nothing else of the old search does.
 */
import { describe, expect, test } from 'bun:test'
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  redirect,
} from '@tanstack/react-router'
import { keepShotState } from './shot-state'

async function land(entry: string): Promise<unknown> {
  const root = createRootRoute()
  const router = createRouter({
    routeTree: root.addChildren([
      createRoute({ getParentRoute: () => root, path: '/mail' }),
      createRoute({
        getParentRoute: () => root,
        path: '/cleanup',
        beforeLoad: ({ location }) => {
          throw redirect({
            to: '/mail',
            search: { cleanup: true, ...keepShotState(location.search) },
          } as never)
        },
      }),
    ]),
    history: createMemoryHistory({ initialEntries: [entry] }),
  })
  await router.load()
  expect(router.state.location.pathname).toBe('/mail')
  return router.state.location.search
}

describe('keepShotState', () => {
  test('keeps shot-state through a redirect and adds no other key of the old search', async () => {
    expect(await land('/cleanup?shot-state=empty&q=1')).toEqual({
      cleanup: true,
      'shot-state': 'empty',
    })
  })

  test('adds nothing where the search has no shot-state', async () => {
    expect(await land('/cleanup?q=1')).toEqual({ cleanup: true })
  })
})
