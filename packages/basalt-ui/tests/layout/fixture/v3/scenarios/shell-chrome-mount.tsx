/**
 * The shell-chrome scenario's browser half: `AppShell` under a memory router, built from the 2.x
 * nav-shape spec. The spec describes a NAV SHAPE; the rendering is the v3 shell's, unmodified.
 * `shell-chrome.ts` loads it on mount.
 */
import '../../tailwind-layers.css'
import '../../tailwind.generated.css'
import '../../../../../src/css/prose.css'
import {
  Outlet,
  RouterProvider,
  useLocation,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  linkOptions,
} from '@tanstack/react-router'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { memoryHandle } from '../../../../../src/controls/control-view.handles'
import { globalControls } from '../../../../../src/controls/globals'
import { filter as filterSpec } from '../../../../../src/controls/spec'
import { LinkContext } from '../../../../../src/core/link'
import type { ControlsSlot, IconComponent } from '../../../../../src/core/ports'
import { ArticleLayout } from '../../../../../src/page/article-layout'
import { Page } from '../../../../../src/page/page'
import { PageAside } from '../../../../../src/page/page-aside'
import { PageBar } from '../../../../../src/page/page-bar'
import { Button, Pressable } from '../../../../../src/ui/button'
import { routerDefaults } from '../../../../../src/router/defaults'
import { Section } from '../../../../../src/page/section'
import { AppShell } from '../../../../../src/shell/app-shell'
import { Segmented, SegmentedItem } from '../../../../../src/ui/segmented'
import type {
  Account,
  AppShellProps,
  GlobalAction,
  RailBlock,
  SettingsConfig,
} from '../../../../../src/shell/contract'
import type { AnyNavItem, AnyNavSection, NavBadges } from '../../../../../src/router/nav/types'
import { defineNav, navTarget } from '../../../../support/router-nav'
import type { FixtureSpec, ItemSpec, SectionSpec } from '../../spec'
import type { ShellChromeSpec } from './shell-chrome'

const RESET = document.createElement('style')
RESET.textContent = '*,::before,::after{box-sizing:border-box}body{margin:0}'

function linkStylesheet(): Promise<void> {
  if (document.querySelector('link[data-shell-chrome]') !== null) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = '/main.css'
    link.dataset['shellChrome'] = ''
    link.addEventListener('load', () => resolve())
    link.addEventListener('error', () =>
      reject(new Error('LAYOUT: the fixture bundle emitted no main.css')),
    )
    document.head.append(link)
  })
}

const Glyph: IconComponent = ({ className }) => (
  <svg viewBox="0 0 16 16" className={className} fill="none" aria-hidden="true">
    <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const slug = (label: string, index: number): string =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || `section-${index}`

function toItem(item: ItemSpec, icons: boolean): AnyNavItem {
  return {
    id: item.key,
    label: item.label,
    ...(item.short !== undefined && { short: item.short }),
    ...(icons && { icon: Glyph }),
    link: { to: `/${item.key}` },
    ...(item.children !== undefined && {
      children: item.children.map((child) => ({
        id: child.key,
        label: child.label,
        link: { to: `/${child.key}` },
      })),
    }),
  }
}

function toSection(section: SectionSpec, index: number, icons: boolean): AnyNavSection {
  return {
    id: slug(section.label, index),
    label: section.label,
    items: section.items.map((item) => toItem(item, icons)),
    ...(section.collapsible === true && { collapsible: true }),
    ...(section.defaultCollapsed === true && { defaultCollapsed: true }),
  }
}

/** A scheme switch as an app writes it: three icon options in one 32 px track, in the rail foot. */
const FOOT_GROUP: RailBlock = {
  kind: 'custom',
  id: 'scheme',
  placement: 'bottom',
  collapsed: { label: 'Scheme', icon: Glyph },
  render: () => (
    <div className="flex h-8 items-center px-1">
      <Segmented size="sm" aria-label="Scheme" defaultValue="auto">
        <SegmentedItem value="light" aria-label="Light">
          <Glyph className="size-icon" />
        </SegmentedItem>
        <SegmentedItem value="auto" aria-label="Auto">
          <Glyph className="size-icon" />
        </SegmentedItem>
        <SegmentedItem value="dark" aria-label="Dark">
          <Glyph className="size-icon" />
        </SegmentedItem>
      </Segmented>
    </div>
  ),
}

function flatItems(sections: readonly SectionSpec[]): ItemSpec[] {
  return sections.flatMap((section) => section.items.flatMap((i) => [i, ...(i.children ?? [])]))
}

const noop = (): void => {}

const ACCOUNT: Account = {
  status: 'signed-in',
  name: 'Ada Lovelace',
  detail: 'ada@example.com',
  rows: [{ label: 'Manage account', onClick: noop }],
  onSignOut: noop,
}

function globalActions(count: number): GlobalAction[] {
  return Array.from({ length: count }, (_, i) => ({
    kind: 'button' as const,
    id: `global-${i}`,
    label: `Action ${i + 1}`,
    icon: Glyph,
    onClick: noop,
    // A consumer's cluster: the first action never yields, the rest yield by tier and leave the
    // phone bar for the section bar's More.
    priority: Math.min(i + 1, 3),
  }))
}

/**
 * One `custom` action whose render holds a focusable control, a chip or an icon button: the header
 * clips it to its own row, around the control's touch reach.
 */
function customAction(kind: true | 'icon'): GlobalAction {
  return {
    kind: 'custom',
    id: 'custom',
    label: 'Sync',
    render: () =>
      kind === 'icon' ? (
        <Button variant="ghost" shape="icon" aria-label="Sync">
          ↻
        </Button>
      ) : (
        <Pressable size="chip" className="bg-inset text-xs whitespace-nowrap">
          Sync
        </Pressable>
      ),
  }
}

function statusActions(): GlobalAction[] {
  return ['3 agents', 'Load 42%'].map((label, i) => ({
    kind: 'custom' as const,
    id: `status-${i}`,
    label,
    render: () => (
      <span className="rounded-full bg-inset px-2.5 py-0.5 text-xs whitespace-nowrap">{label}</span>
    ),
  }))
}

/**
 * Spike S6's cluster, in declaration order: one status `custom` (3 badges, long text at the expanded
 * size class and short below), job progress at priority 2 and two quick actions at priority 3.
 */
function clusterActions(): GlobalAction[] {
  return [
    {
      kind: 'custom',
      id: 'status',
      label: 'Status',
      render: ({ sizeClass }) => {
        const long = sizeClass === 'expanded'
        const badges = long
          ? ['Card · 40 new', 'Queue · 3 jobs', 'Disk · 82% used']
          : ['Card 40', 'Queue 3', 'Disk 82%']
        return (
          <span data-testid="cluster-status" className="flex items-center gap-1.5 text-xs">
            {badges.map((badge) => (
              <span key={badge} className="rounded-full bg-inset px-2.5 py-0.5 whitespace-nowrap">
                {badge}
              </span>
            ))}
          </span>
        )
      },
    },
    {
      kind: 'custom',
      id: 'progress',
      label: 'Export progress',
      priority: 2,
      render: () => (
        <span className="flex items-center gap-2 text-xs whitespace-nowrap">
          Export 412 / 1,800
          <span className="block h-1.5 w-24 rounded-full bg-inset" />
        </span>
      ),
    },
    { kind: 'button', id: 'import', label: 'Import', icon: Glyph, priority: 3, onClick: noop },
    { kind: 'button', id: 'tag', label: 'Tag selection', icon: Glyph, priority: 3, onClick: noop },
  ]
}

/** Production-length labels: a loaded bar, so the row has to fit what a real page puts in it. */
const BAR_LABELS = ['New experiment', 'Export report', 'Share dashboard', 'Schedule digest']

function controls(count: number): ControlsSlot {
  return {
    kind: 'controls-slot',
    count,
    render: () => (
      <>
        {Array.from({ length: count }, (_, i) => (
          <button key={i} type="button" className="h-ctl rounded-ctrl bg-secondary px-3 text-sm">
            Filter {i + 1}
          </button>
        ))}
      </>
    ),
  }
}

/** Two global filters, one off its default: the header shows pills from md and `Filters (1)` below. */
const HEADER_GLOBALS = globalControls([
  filterSpec(
    memoryHandle('hdr-range', '30d', {
      kind: 'enum',
      options: [
        { value: '24h', label: 'Last 24 h' },
        { value: '30d', label: 'Last 30 days' },
      ],
    }),
    'Range',
  ),
  filterSpec(
    memoryHandle('hdr-region', 'all', {
      kind: 'enum',
      options: [
        { value: 'all', label: 'All regions' },
        { value: 'eu', label: 'Europe' },
      ],
    }),
    'Region',
  ),
])

/** The spec names a crumb parent as a path; the fixture routes it as a target of its own router. */
function parentTarget({ label, href }: { label: string; href: string }) {
  const url = new URL(href, 'https://fixture.invalid')
  return {
    label,
    href: navTarget(
      linkOptions({ to: url.pathname, search: Object.fromEntries(url.searchParams) }),
    ),
  }
}

/** The router's location, for a test that cannot read a memory history from the address bar. */
function LocationProbe(): ReactElement {
  const href = useLocation({ select: (location) => location.href })
  return <output data-testid="location">{href}</output>
}

function Body({ spec }: { spec: FixtureSpec }): ReactElement {
  const { bar, aside } = spec
  const actions =
    bar?.actions === undefined
      ? undefined
      : Array.from({ length: Math.min(bar.actions, 5) }, (_, i) => ({
          id: `action-${i}`,
          label: BAR_LABELS[i % BAR_LABELS.length] ?? `Action ${i + 1}`,
          ...(bar.actionIcons === true && { icon: Glyph }),
          ...(i === 0 && { primary: true }),
          onClick: noop,
        }))
  return (
    <Page area="chrome">
      {bar !== undefined && (
        <PageBar
          {...(bar.title !== undefined && { title: bar.title })}
          {...(bar.parent !== undefined && { parent: [bar.parent].flat().map(parentTarget) })}
          {...(bar.favorite === true && {
            favorite: {
              id: 'fixture-record',
              label: bar.title ?? 'Record',
              target: navTarget(linkOptions({ to: '/fixture-record' })),
            },
          })}
          {...(bar.pills !== undefined && bar.pills > 0 && { controls: controls(bar.pills) })}
          {...(actions !== undefined && {
            actions: actions as unknown as NonNullable<
              React.ComponentProps<typeof PageBar>['actions']
            >,
          })}
        />
      )}
      {bar?.parent !== undefined && <LocationProbe />}
      {spec.article === 'prose' ? (
        <ArticleLayout>
          {['Overview', 'Details', 'Results'].map((title) => (
            <div key={title}>
              <h2 id={`prose-${title.toLowerCase()}`}>{title}</h2>
              <div style={{ height: 700 }}>{title} content</div>
            </div>
          ))}
        </ArticleLayout>
      ) : spec.article ? (
        <ArticleLayout body="sections">
          {['Overview', 'Details', 'Results'].map((title) => (
            <Section key={title} title={title}>
              <div style={{ height: 700 }}>{title} content</div>
            </Section>
          ))}
        </ArticleLayout>
      ) : (
        <Section title="Overview">
          <div style={{ height: spec.bodyHeight ?? 200 }} data-testid="content-end" />
        </Section>
      )}
      {aside !== undefined && <PageAside title={aside.title} dock="always" />}
    </Page>
  )
}

let root: Root | null = null

export async function mount(spec: FixtureSpec, container: HTMLElement): Promise<void> {
  await linkStylesheet()
  root?.unmount()
  if (!RESET.isConnected) document.head.append(RESET)
  localStorage.clear()
  const options = spec as ShellChromeSpec
  if (options.rail !== undefined) {
    localStorage.setItem(
      'basalt:basalt-sidebar-collapsed',
      JSON.stringify({ v: 1, value: options.rail === 'collapsed' }),
    )
  }

  const icons = spec.icons !== false
  const nav = defineNav({ sections: spec.sections.map((s, i) => toSection(s, i, icons)) })
  const items = flatItems(spec.sections)
  const badges: NavBadges<typeof nav> = Object.fromEntries(
    items.flatMap((item) => (item.count === undefined ? [] : [[item.key, { count: item.count }]])),
  )
  const active = items.find((item) => item.active === true) ?? items[0]
  const settings: SettingsConfig | undefined =
    spec.sidebar?.settings === undefined
      ? undefined
      : {
          mode: 'menu',
          items: Array.from({ length: spec.sidebar.settings }, (_, i) => ({
            id: `setting-${i}`,
            label: `Setting ${i + 1}`,
            onClick: noop,
          })),
        }
  const props: AppShellProps<typeof nav> = {
    nav,
    brand: { name: 'Basalt' },
    badges,
    ...(spec.globals !== undefined && { globalActions: globalActions(spec.globals) }),
    ...(options.cluster === true && { globalActions: clusterActions() }),
    ...(spec.statusGroups === true && { globalActions: statusActions() }),
    ...(spec.customAction !== undefined && { globalActions: [customAction(spec.customAction)] }),
    ...(options.globalControls === true && { globalControls: HEADER_GLOBALS }),
    ...(options.footGroup === true && { blocks: [FOOT_GROUP] }),
    ...(settings !== undefined && { settings }),
    ...(spec.sidebar?.account === true && { account: ACCOUNT }),
  }

  const rootRoute = createRootRoute({
    component: () => (
      <AppShell {...props}>
        <Outlet />
      </AppShell>
    ),
  })
  const page = createRoute({
    getParentRoute: () => rootRoute,
    path: '$',
    component: () => <Body spec={spec} />,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([page]),
    history: createMemoryHistory({
      initialEntries: [options.entry ?? `/${active?.key ?? ''}`],
    }),
  })
  root = createRoot(container)
  const tree = <RouterProvider router={router} />
  // A crumb parent is a link: installed as an app installs it, a click stays in the router.
  root.render(
    spec.bar?.parent === undefined ? (
      tree
    ) : (
      <LinkContext value={routerDefaults().link}>{tree}</LinkContext>
    ),
  )
}
