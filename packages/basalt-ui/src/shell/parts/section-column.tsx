/**
 * The section column: the second nav column an item with `sections` opens, between the rail (or,
 * in the top layout, the window's start edge) and the work surface, from `md` up. It is the
 * projection of the active item's `sections` (`core/column.ts`): each group a heading over rail
 * rows, so a row links, badges and lights exactly as it does in the rail. A typed footer
 * (`AppShell columnFooter`, keyed by the item's id) closes it with a meter or two facts. On a phone
 * the column's items are the item's rows in the phone nav instead.
 */
import { Fragment, useId, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import { Progress } from '../../ui/progress'
import type { ColumnFooter } from '../contract'
import { projectColumn } from '../core/column'
import type { ColumnGroup } from '../core/column'
import type { NavRuntime } from '../core/nav-runtime'
import type { BadgeMap } from '../core/types'
import { RailControlProvider, useRailControl } from './grid'
import { RailRowView } from './rail-rows'

const LABEL = 'min-w-0 truncate text-micro font-medium uppercase tracking-wide text-faint'

export type SectionColumnProps = {
  runtime: NavRuntime
  badges: BadgeMap | undefined
  footers: Readonly<Partial<Record<string, ColumnFooter>>> | undefined
}

/** A group is its heading over its rows, as a rail section is: the heading names them in the outline. An empty label draws none. */
function Group({ group }: { group: ColumnGroup }): ReactElement {
  return (
    <div data-slot="shell-column-group" className="mt-4 flex flex-col gap-px first:mt-1.5">
      {group.label !== '' && (
        <h2 data-slot="shell-column-group-label" className={cn(LABEL, 'px-2.5 pb-1')}>
          {group.label}
        </h2>
      )}
      <ul className="flex flex-col gap-px">
        {group.rows.map((row) => (
          <li key={row.id}>
            <RailRowView row={row} />
          </li>
        ))}
      </ul>
    </div>
  )
}

/** A meter (`value` 0 to 1) under its label, or one or two facts: data, never a node. */
function Footer({ footer }: { footer: ColumnFooter }): ReactElement {
  const format = useFormat()
  const frame = 'flex shrink-0 flex-col gap-1.5 border-t border-border px-4 py-3'
  if (footer.kind === 'progress') {
    const fraction = Math.min(1, Math.max(0, footer.value))
    return (
      <div data-slot="shell-column-footer" data-kind="progress" className={frame}>
        <span className="flex items-baseline justify-between gap-2 text-xs">
          <span className="min-w-0 truncate text-muted-foreground">{footer.label}</span>
          <span className="shrink-0 text-faint tabular-nums">{format.percent(fraction)}</span>
        </span>
        <Progress value={fraction * 100} aria-label={footer.label} />
        {footer.detail !== undefined && (
          <span className="truncate text-xs text-muted-foreground tabular-nums">
            {footer.detail}
          </span>
        )}
      </div>
    )
  }
  return (
    <dl
      data-slot="shell-column-footer"
      data-kind="facts"
      className={cn(frame, 'm-0 grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 text-xs')}
    >
      {footer.facts.map((fact) => (
        <Fragment key={fact.label}>
          <dt className="min-w-0 truncate text-muted-foreground">{fact.label}</dt>
          <dd className="m-0 text-end text-foreground tabular-nums">
            {typeof fact.value === 'number' ? format.number(fact.value) : fact.value}
          </dd>
        </Fragment>
      ))}
    </dl>
  )
}

export function SectionColumn({
  runtime,
  badges,
  footers,
}: SectionColumnProps): ReactElement | null {
  const state = useSyncExternalStore(runtime.subscribe, runtime.getState, runtime.getState)
  const rail = useRailControl()
  const titleId = useId()
  const model = projectColumn({ nav: runtime.nav, state, badges })
  if (model === undefined) return null
  const footer = footers?.[model.id]
  return (
    // The column is never the collapsed rail: its rows keep their labels, no tooltip, no popover.
    <RailControlProvider value={{ ...rail, collapsed: false }}>
      <nav
        data-slot="shell-column"
        data-column={model.id}
        aria-labelledby={titleId}
        className="@container flex h-full min-h-0 flex-col"
      >
        <p
          id={titleId}
          data-slot="shell-column-title"
          className="m-0 flex h-10 shrink-0 items-center truncate px-4 font-head text-sm font-semibold text-foreground"
        >
          {model.label}
        </p>
        <div
          data-slot="shell-column-viewport"
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-3"
        >
          {model.groups.map((group) => (
            <Group key={group.id} group={group} />
          ))}
        </div>
        {footer !== undefined && <Footer footer={footer} />}
      </nav>
    </RailControlProvider>
  )
}
