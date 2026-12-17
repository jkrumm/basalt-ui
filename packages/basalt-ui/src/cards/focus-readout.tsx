import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import type { Tone } from '../core/ports'
import { Badge } from '../ui/badge'
import { cards } from '../core/messages/cards'
import { useMessages } from '../core/messages/use-messages'
import { Card } from '../ui/card'

/** What a panel says about the focused datum: a name, its status, labelled figures, a sentence and an action. */
export type Reading = {
  title: string
  /** The title in the mono face, for an id or a path. */
  mono?: boolean
  subtitle?: string
  /** Chips at the right of the title. */
  status?: readonly { label: string; tone: Tone }[]
  /** Label over value: at most 3 at `card`, 5 at `tall`; the rest are not drawn. */
  figures?: readonly { label: string; value: string }[]
  /** One sentence on what the datum means: two lines at `card`, six at `tall`, then it clips. */
  meaning?: string
  /** What to do about it, after "Do: ". */
  action?: string
  /** A short note at the right end of the action line. */
  hint?: string
  /** `tall` only: a second column of rows under a heading, and an optional line for what it leaves out. */
  list?: { heading: string; rows: readonly { label: string; value: string }[]; more?: string }
}

type Focus<D> = { readonly readout: <R>(rest: R, read: (d: D) => R) => R }

export type FocusReadoutProps<D> = {
  /** The `useChartFocus` handle (or any `readout` of the same shape) the marks are bound to. */
  focus: Focus<D>
  /** What the box shows while nothing is focused. */
  rest: ReactNode
  /** Names the region for assistive technology. */
  label: string
  testId?: string
} & ({ size: 'line'; read: (d: D) => string } | { size?: 'card' | 'tall'; read: (d: D) => Reading })

const FIGURES = { card: 3, tall: 5 } as const
const MEANING = { card: 'line-clamp-2 text-xs', tall: 'line-clamp-6 text-sm' } as const
// The box is the content height inside a default card (16 px of padding each side, 12 px under @max-regular, so
// the box only gains room). Card: 144 px holds title row 36, figures 36, two meaning lines 32, action 16 and
// three 2 px gaps. Tall: 224 px holds the same rows with a six-line meaning (120) and action (20) at 4 px gaps.
const GAP = { card: 'gap-0.5', tall: 'gap-1' } as const
const ACTION = { card: 'text-xs', tall: 'text-sm' } as const
const HEIGHT = { card: 'h-44', tall: 'h-64' } as const

function Body({ reading, size }: { reading: Reading; size: 'card' | 'tall' }): ReactElement {
  const t = useMessages(cards)
  const { title, mono, subtitle, status, figures, meaning, action, hint, list } = reading
  return (
    <div className="flex h-full min-h-0 gap-4 overflow-clip">
      <div className={cn('flex min-w-0 flex-1 flex-col justify-between', GAP[size])}>
        <div className={cn('flex min-h-0 flex-col', GAP[size])}>
          <div className="flex items-start gap-2">
            <div className="min-w-0 flex-1">
              <p className={cn('truncate text-sm font-medium', mono === true && 'font-mono')}>
                {title}
              </p>
              {subtitle === undefined ? null : (
                <p className="truncate text-xs text-muted-foreground">{subtitle}</p>
              )}
            </div>
            {status === undefined || status.length === 0 ? null : (
              <div className="flex shrink-0 items-center gap-1">
                {status.map((s) => (
                  <Badge key={s.label} tone={s.tone}>
                    {s.label}
                  </Badge>
                ))}
              </div>
            )}
          </div>
          {figures === undefined || figures.length === 0 ? null : (
            <dl className="flex gap-4">
              {figures.slice(0, FIGURES[size]).map((f) => (
                <div key={f.label} className="min-w-0">
                  <dt className="truncate text-xs text-muted-foreground">{f.label}</dt>
                  <dd className="truncate text-sm font-semibold tabular-nums">{f.value}</dd>
                </div>
              ))}
            </dl>
          )}
          {meaning === undefined ? null : <p className={MEANING[size]}>{meaning}</p>}
        </div>
        {action === undefined && hint === undefined ? null : (
          <p className={cn('flex min-w-0 items-baseline gap-2', ACTION[size])}>
            <span className="min-w-0 flex-1 truncate">
              {action === undefined ? null : t('cards.doAction', action)}
            </span>
            {hint === undefined ? null : (
              <span className="shrink-0 text-xs text-muted-foreground">{hint}</span>
            )}
          </p>
        )}
      </div>
      {size === 'tall' && list !== undefined ? (
        <div className="flex min-h-0 w-2/5 shrink-0 flex-col gap-1 overflow-clip">
          <p className="truncate text-xs text-muted-foreground">{list.heading}</p>
          <ul className="flex min-h-0 flex-col gap-1 overflow-clip text-sm">
            {list.rows.map((row) => (
              <li key={row.label} className="flex items-baseline justify-between gap-2">
                <span className="min-w-0 truncate">{row.label}</span>
                <span className="shrink-0 tabular-nums">{row.value}</span>
              </li>
            ))}
          </ul>
          {list.more === undefined ? null : (
            <p className="truncate text-xs text-muted-foreground">{list.more}</p>
          )}
        </div>
      ) : null}
    </div>
  )
}

/**
 * A fixed-height panel for the focused datum, in three sizes: `line` is a 40 px sentence in a two-line
 * clamp with no surface, `card` a 176 px card and `tall` a 256 px card (144 and 224 px of content inside the
 * default card edge) that adds a second column of rows; a `tall` meaning clips after six lines. A `rest` that is
 * a string reads in the muted ink at `card` and `tall`. The box shows `rest` while nothing is focused and `read(datum)` while one is, so it never grows,
 * shrinks or clips what sits under it. A `card` or `tall` reading is a name with a subtitle and status
 * chips, labelled figures, a sentence on what it means and a line "Do: action" with a hint. It never
 * renders `focus.live`: the owner of the marks renders that polite live region once, so the datum is not announced twice.
 *
 * @useWhen a chart or hand-drawn marks bind useChartFocus and the page prints the focused datum in a box that must not move
 * @neverWhen the fact is one line that fits a ChartCard figure's period or a tooltip row (RichTooltip)
 * @instead ChartCard, Tooltip
 *
 * @example
 * const focus = useChartFocus(items, { announce: (i) => i.name })
 * <FocusReadout
 *   focus={focus}
 *   label="Selected service"
 *   rest="Point at a service."
 *   read={(i) => ({ title: i.name, status: [{ label: 'Late', tone: 'warn' }], meaning: i.why, action: i.fix })}
 * />
 */
export function FocusReadout<D>(props: FocusReadoutProps<D>): ReactElement {
  const { focus, rest, label, testId } = props
  if (props.size === 'line') {
    const { read } = props
    return (
      <section
        aria-label={label}
        data-testid={testId}
        className="flex h-10 items-center overflow-clip text-sm"
      >
        {focus.readout<ReactNode>(rest, (d) => (
          <p className="line-clamp-2">{read(d)}</p>
        ))}
      </section>
    )
  }
  const size = props.size ?? 'card'
  const { read } = props
  const restNode = typeof rest === 'string' ? <p className="text-muted-foreground">{rest}</p> : rest
  return (
    <Card className={HEIGHT[size]} render={<section aria-label={label} data-testid={testId} />}>
      {focus.readout<ReactNode>(restNode, (d) => (
        <Body reading={read(d)} size={size} />
      ))}
    </Card>
  )
}
