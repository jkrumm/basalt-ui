/**
 * A page head over a `PageBar` of link tabs in an `AppShell`. The URL hash `wrapped` puts the page's
 * blocks inside an app's own `div`, where the page's flex gap reaches none of them.
 */
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { createRoot } from 'react-dom/client'
import { Page } from '../../../src/page/page'
import { PageBar } from '../../../src/page/page-bar'
import { PageSummary } from '../../../src/page/page-summary'
import { AppShell } from '../../../src/shell/app-shell'
import { defineNav } from '../../support/router-nav'

const NAV = defineNav({
  sections: [
    { id: 'main', label: 'Main', items: [{ id: 'home', label: 'Overview', link: { to: '/' } }] },
  ],
})

const ROOMS = ['Inbox', 'Queued', 'Waiting', 'Running', 'Shipped', 'Dropped', 'Archived', 'Errands']

function Screen() {
  const body = (
    <>
      <PageSummary size="page" sentence="12 in line" facts={['3 can start']} />
      <PageBar
        title="Queued"
        tabs={{
          label: 'Rooms',
          links: ROOMS.map((label) => ({
            label,
            href: `#${label}` as const,
            current: label === 'Archived',
            count: 3,
          })),
        }}
      />
      <p data-testid="first">first section</p>
    </>
  )
  return <Page>{location.hash === '#wrapped' ? <div>{body}</div> : body}</Page>
}

const root = createRootRoute({
  component: () => (
    <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
      <Screen />
    </AppShell>
  ),
})
const home = createRoute({ getParentRoute: () => root, path: '/', component: () => null })

;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {
    const router = createRouter({
      routeTree: root.addChildren([home]),
      history: createMemoryHistory({ initialEntries: ['/'] }),
    })
    await router.load()
    const app = createRoot(document.getElementById('root')!)
    const draw = (): void => app.render(<RouterProvider key={location.hash} router={router} />)
    window.addEventListener('hashchange', draw)
    draw()
  }
