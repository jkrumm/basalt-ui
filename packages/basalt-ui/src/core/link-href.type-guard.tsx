/**
 * Compile-time proof of the link prop type (`LinkHref`), checked by `tsc --noEmit`. A bare in-app path
 * does not compile; a route is a `NavTarget`, an outside URL a literal or `externalHref(url)`.
 */
import type { ReactElement } from 'react'
import { StatCard } from '../cards/stat-card'
import { PageBar } from '../page/page-bar'
import { col } from '../table/core/kinds'
import { externalHref, inAppHref } from './href'
import type { LinkHref, NavTarget } from './ports'

declare const target: NavTarget
declare const someUrl: string

// @ts-expect-error a root-relative path is neither an external URL nor a route
export const barePath: LinkHref = '/runs'

export const literals: readonly LinkHref[] = [
  'https://example.com',
  'mailto:a@b.c',
  '#row',
  externalHref(someUrl),
  inAppHref(someUrl),
  target,
]

export const pageBarParent: ReactElement = (
  // @ts-expect-error PageBar parent.href takes a LinkHref, not a bare path
  <PageBar title="Run" parent={{ label: 'Runs', href: '/runs' }} />
)

export const pageBarRoute: ReactElement = (
  <PageBar title="Run" parent={{ label: 'Runs', href: target }} />
)

// @ts-expect-error StatCard href takes a LinkHref, not a bare path
export const statHref: ReactElement = <StatCard title="Runs" value={1} href="/runs" />

export const statExternal: ReactElement = (
  <StatCard title="Runs" value={1} href="https://example.com" />
)

// @ts-expect-error a column href takes a LinkHref, not a bare path
export const entityColumn = col<{ name: string }>().entity('name', { href: () => '/runs' })

export const entityColumnRow = col<{ name: string }>().entity('name', { href: () => '#row' })
