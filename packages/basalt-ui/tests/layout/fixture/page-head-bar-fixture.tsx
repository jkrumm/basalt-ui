/**
 * A page head over a `PageBar` of link tabs in an `AppShell`. The URL hash picks the form: `wrapped`
 * puts the page's blocks inside an app's own `div`, where the page's flex gap reaches none of them,
 * `boxed` puts only the `PageSummary` in a `div`, and `own` draws the app's own head with
 * `underHead` on the bar. A `-search` suffix gives the bar a search, which takes its own line on a
 * phone. The first link carries a `hint`.
 */
import {
  RouterProvider,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
} from '@tanstack/react-router'
import { useMemo } from 'react'
import { createRoot } from 'react-dom/client'
import { Page } from '../../../src/page/page'
import { memoryHandle } from '../../../src/controls/control-view.handles'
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
  const [form, searched] = location.hash.slice(1).split('-')
  const q = useMemo(() => memoryHandle<string>('q', '', { kind: 'string' }), [])
  const summary = <PageSummary size="page" sentence="12 in line" facts={['3 can start']} />
  const head =
    form === 'own' ? (
      <div data-testid="head">
        <h2>12 in line</h2>
      </div>
    ) : (
      <div data-testid="head">{summary}</div>
    )
  const body = (
    <>
      {form === 'boxed' || form === 'own' ? head : summary}
      <PageBar
        title="Queued"
        underHead={form === 'own'}
        {...(searched !== undefined && { search: { state: q, label: 'Search' } })}
        tabs={{
          label: 'Rooms',
          links: ROOMS.map((label, i) => ({
            label,
            ...(i === 0 && { hint: 'What has arrived and nobody has read.' }),
            href: `#${label}` as const,
            current: label === 'Archived',
            count: 3,
          })),
        }}
      />
      <p data-testid="first">first section</p>
    </>
  )
  return <Page>{form === 'wrapped' ? <div>{body}</div> : body}</Page>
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
