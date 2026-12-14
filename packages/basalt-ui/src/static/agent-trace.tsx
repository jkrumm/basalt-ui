import type { CSSProperties, ReactElement } from 'react'
import { cn } from '../core/cn'

/** One step of an agent run: when it started, how long it took and the steps it ran. */
export type SiteTraceSpan = {
  label: string
  /** From the start of the run, in the trace's `unit`. */
  start: number
  duration: number
  /** The bar's color: an agent, a model call, a tool call (the default) or time spent waiting. */
  kind?: 'agent' | 'model' | 'tool' | 'wait'
  /** A muted line under the label: a model, a command, why the step failed. */
  detail?: string
  /** `failed` draws the bar in the bad tone. The tone is not read aloud: say what failed in `detail`. */
  state?: 'ok' | 'failed'
  /** The steps this one ran, drawn below it and indented. */
  children?: readonly SiteTraceSpan[]
}

export type SiteTraceProps = {
  /** The run's top steps, in the order they are drawn. */
  spans: readonly SiteTraceSpan[]
  /** The length of the run: the ruler's end, and what every bar is measured against. */
  total: number
  /** The word after a number: "s". */
  unit: string
  /** The name of the group: "Run trace". */
  label: string
  /** Staggers the rows in on load, one after the other. Under reduced motion they just show. */
  reveal?: boolean
  /** On the part's own box: a width, a grid area, a background. */
  className?: string
}

const BAR = {
  agent: 'bg-info',
  model: 'bg-brand',
  tool: 'bg-muted-foreground',
  wait: 'bg-border',
} as const

const SUBGRID = 'col-span-full grid grid-cols-subgrid'

type Row = { span: SiteTraceSpan; depth: number; kind: NonNullable<SiteTraceSpan['kind']> }

function rowsOf(spans: readonly SiteTraceSpan[], depth: number): Row[] {
  return spans.flatMap((span) => [
    { span, depth, kind: span.kind ?? 'tool' },
    ...rowsOf(span.children ?? [], depth + 1),
  ])
}

function amount(value: number, unit: string): string {
  return `${Math.round(value * 100) / 100} ${unit}`
}

/**
 * The waterfall of one agent run: a ruler, then a row per step with its label, a bar placed on the
 * run's time axis and its duration. Model calls, tool calls, subagents (nested `children`) and
 * waits take their own color; a failed step takes the bad tone. It is HTML and CSS, draws no
 * frame and is the box its own text sizes by: narrow, the duration moves under the label.
 *
 * @useWhen a landing page or a guide shows where the time of a finished run went
 * @neverWhen the run is live, or the data is a chart of an app (use the `Waterfall` chart)
 * @instead Waterfall
 *
 * @example
 * <SiteTrace
 *   label="Run trace"
 *   unit="s"
 *   total={12}
 *   spans={[
 *     {
 *       label: 'Agent',
 *       kind: 'agent',
 *       start: 0,
 *       duration: 12,
 *       children: [
 *         { label: 'Plan', kind: 'model', start: 0, duration: 3 },
 *         { label: 'Run tests', start: 3, duration: 9, state: 'failed', detail: 'exit 1' },
 *       ],
 *     },
 *   ]}
 * />
 */
export function SiteTrace({
  spans,
  total,
  unit,
  label,
  reveal = false,
  className,
}: SiteTraceProps): ReactElement {
  const share = (value: number): string => `${total > 0 ? (value / total) * 100 : 0}%`
  const tick = (quarter: number): string => amount((total * quarter) / 4, unit)
  return (
    <div
      data-slot="site-trace"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a named group of a drawing and its rows; fieldset is for form controls
      role="group"
      aria-label={label}
      className={cn('@container min-w-0', className)}
    >
      <div className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3 gap-y-2 p-4 text-xs leading-relaxed @regular:grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] @wide:p-5 @wide:text-sm">
        <div data-slot="site-trace-ruler" aria-hidden="true" className={SUBGRID}>
          <div className="col-start-2 grid grid-cols-4 border-b border-border pb-1 text-xs whitespace-nowrap text-muted-foreground">
            <span data-numeric>{tick(0)}</span>
            <span data-numeric className="invisible @regular:visible">
              {tick(1)}
            </span>
            <span data-numeric>{tick(2)}</span>
            <span className="flex justify-between">
              <span data-numeric className="invisible @regular:visible">
                {tick(3)}
              </span>
              <span data-numeric>{tick(4)}</span>
            </span>
          </div>
        </div>
        <ol className={cn(SUBGRID, 'gap-y-2')}>
          {rowsOf(spans, 0).map(({ span, depth, kind }, at) => (
            <li
              key={at}
              data-kind={kind}
              data-state={span.state ?? 'ok'}
              className={cn(SUBGRID, 'items-start', reveal && 'animate-enter-item stagger')}
              style={{ '--indent': `${depth}rem`, ...(reveal && { '--i': at }) } as CSSProperties}
            >
              <div className="col-start-1 row-start-1 flex min-w-0 flex-col ps-(--indent) break-words">
                <span className="text-foreground">{span.label}</span>
                {span.detail !== undefined && (
                  <span className="font-mono text-xs text-muted-foreground">{span.detail}</span>
                )}
              </div>
              <span
                data-numeric
                className="col-start-1 row-start-2 ps-(--indent) whitespace-nowrap text-muted-foreground @regular:col-start-3 @regular:row-start-1 @regular:ps-0 @regular:text-end"
              >
                {amount(span.duration, unit)}
              </span>
              <div aria-hidden="true" className="col-start-2 row-start-1 flex h-[1lh] items-center">
                <span
                  className={cn(
                    'ms-(--from) h-2 w-(--span) min-w-0.5 rounded-chip',
                    span.state === 'failed' ? 'bg-bad' : BAR[kind],
                  )}
                  style={
                    {
                      '--from': share(span.start),
                      '--span': share(span.duration),
                    } as CSSProperties
                  }
                />
              </div>
            </li>
          ))}
        </ol>
      </div>
    </div>
  )
}
