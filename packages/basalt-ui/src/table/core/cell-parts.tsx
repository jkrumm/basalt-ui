/**
 * The two cell parts an own cell (`c.cell`) draws its value with, for the shapes the reference
 * tables repeat: a value over a muted second line (`CellStack`), and items joined by the separator
 * dot (`CellMeta`). Typed data only, no class, style or color: the table owns the cell's ink, its
 * alignment (inherited from the column) and its height.
 */
import type { ReactNode } from 'react'

import { cn } from '../../core/cn'
import type { Delta, IconComponent } from '../../core/ports'
import { DeltaBadge } from '../../ui/badge'

export type CellStackProps = {
  /** The first line: the value as the reader scans the column. */
  text: string
  /**
   * The muted second line under it: words (`85% of budget`, `+4.2% vs last week`), or the items of a
   * meta line (`DE · Prospecting`, an icon allowed). Absent draws one line.
   */
  sub?: string | readonly CellMetaItem[] | undefined
  /** The first line is a time or an id: the mono face with tabular numerals. */
  mono?: boolean | undefined
  /** The second line is a time or an id: the mono face with tabular numerals. */
  subMono?: boolean | undefined
}

/**
 * A value over a muted second line. A virtual table holds one row height, so there the second line
 * follows the first on one line, as `c.entity`'s `sub` does.
 *
 * @useWhen the `render` of a `c.cell` draws a value with a second line: a figure over its change or its share, a name over a meta line
 * @neverWhen the value is a `c.number` or `c.money` figure (use their `sub` and `delta` options), or a record name with a sub line (use `c.entity`)
 * @instead col
 *
 * @example
 * c.cell('plan', { value: (r) => r.plan, text: (p) => p.name, render: (p) => <CellStack text={p.name} sub={`${p.seats} seats`} /> })
 */
export function CellStack({ text, sub, mono = false, subMono = false }: CellStackProps): ReactNode {
  return (
    <SubLine sub={sub} subMono={subMono}>
      <span
        data-slot="table-cell-stack-text"
        data-monospace={mono ? '' : undefined}
        className={cn('min-w-0 truncate', mono && 'font-mono tabular-nums')}
      >
        {text}
      </span>
    </SubLine>
  )
}

/** One item of a meta line: a word, or a word after its icon (a flag, a channel). */
export type CellMetaItem = string | { icon: IconComponent; label: string }

export type CellMetaProps = {
  /** The items in reading order; an empty string is skipped, so an absent part leaves no stray dot. */
  items: readonly CellMetaItem[]
}

/**
 * Items on one line joined by the separator dot: `Acme · DE · Prospecting`.
 *
 * @useWhen the `render` of a `c.cell` draws a few short facts of one value on one line, an icon allowed
 * @neverWhen the facts are a list of chips (use `c.tags`) or people (use `c.people`)
 * @instead col
 *
 * @example
 * c.cell('account', { value: (r) => r.account, text: (a) => a.name, render: (a) => <CellMeta items={[a.name, { icon: Flag, label: a.country }]} /> })
 */
export function CellMeta({ items }: CellMetaProps): ReactNode {
  const shown = items.filter((item) => (typeof item === 'string' ? item : item.label) !== '')
  return (
    <span
      data-slot="table-cell-meta"
      className="inline-flex min-w-0 max-w-full items-center gap-1.5"
    >
      {shown.map((item, index) => {
        const label = typeof item === 'string' ? item : item.label
        const Icon = typeof item === 'string' ? undefined : item.icon
        return (
          <span key={`${index}:${label}`} className="contents">
            {index > 0 && (
              <span aria-hidden="true" className="shrink-0 text-muted-foreground">
                ·
              </span>
            )}
            <span
              data-slot="table-cell-meta-item"
              className={cn(
                'inline-flex min-w-0 items-center gap-1',
                index === 0 ? 'shrink truncate' : 'shrink-0',
              )}
            >
              {Icon !== undefined && (
                <Icon aria-hidden="true" size={16} className="shrink-0 text-muted-foreground" />
              )}
              <span className="truncate">{label}</span>
            </span>
          </span>
        )
      })}
    </span>
  )
}

/**
 * A cell's figure over its second line (`delta` and `sub` on `c.number` and `c.money`, `sub` on
 * `c.status`, and `CellStack`): the change first, then the muted words; two lines in the row, one in a
 * virtual table. A phone card's title and meta lines keep the change and drop the words. Without a
 * second line the figure is drawn as it is.
 */
export function SubLine({
  sub,
  subMono = false,
  delta,
  children,
}: {
  sub: string | readonly CellMetaItem[] | null | undefined
  subMono?: boolean
  /** The figure's toned change, first on the second line. */
  delta?: Delta | null | undefined
  children: ReactNode
}): ReactNode {
  const words = sub !== undefined && sub !== null && sub.length > 0 ? sub : undefined
  const change = delta !== undefined && delta !== null && delta.value !== '' ? delta : undefined
  if (words === undefined && change === undefined) return children
  const line = words !== undefined && (
    <span
      data-slot="table-cell-stack-sub"
      data-monospace={subMono ? '' : undefined}
      className={cn(
        'min-w-0 truncate text-xs text-muted-foreground',
        subMono && 'font-mono tabular-nums',
      )}
    >
      {typeof words === 'string' ? words : <CellMeta items={words} />}
    </span>
  )
  return (
    <span data-slot="table-cell-stack" className="grid max-w-full min-w-0">
      {children}
      {change === undefined ? (
        line
      ) : (
        // a grid item, so a block of its own; a virtual table's one-line rule makes it inline
        <span data-slot="table-cell-stack-change" className="min-w-0 truncate">
          <DeltaBadge
            value={change.value}
            polarity={change.polarity}
            {...(change.label !== undefined && { label: change.label })}
          />{' '}
          {line}
        </span>
      )}
    </span>
  )
}
