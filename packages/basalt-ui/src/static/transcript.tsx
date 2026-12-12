import type { CSSProperties, ReactElement } from 'react'
import { cn } from '../core/cn'

/** One finding of a lint or check run: where it sits, the rule, what it caught and the fix it names. */
export type SiteTranscriptFinding = {
  /** Where it sits: `:12`, `src/page.tsx:12`. */
  location: string
  rule: string
  /** The value or code the rule caught, set in the brand ink. */
  caught?: string
  /** The fix the run names, on its own line. */
  fix: string
}

/** A line a run printed: plain text, or a finding. */
export type SiteTranscriptLine = string | SiteTranscriptFinding

/** How a run ended: the code decides the tone (`0` good, anything else bad). */
export type SiteTranscriptExit = {
  code: number
  /** The chip's word: "Exit 1", "Passed". */
  label: string
  /** What follows the chip, set muted: "2 findings left". */
  note?: string
}

export type SiteTranscriptRun = {
  /** A line of prose above the command, in the sans face: what this run is for. */
  label?: string
  command: string
  lines?: readonly SiteTranscriptLine[]
  exit?: SiteTranscriptExit
}

export type SiteTranscriptProps = {
  /** One or more runs, in the order they happened. */
  runs: readonly SiteTranscriptRun[]
  /** Staggers the rows in on load, one after the other. Under reduced motion they just show. */
  reveal?: boolean
  /** `wrap` breaks a line wider than the box at its edge; `scroll` keeps each command, line and finding on one row that scrolls sideways, the run's label and exit chip stay put. */
  wrap?: 'wrap' | 'scroll'
  /** On the part's own box: a width, a grid area, a background. */
  className?: string
}

const ROW = 'animate-enter-item stagger'

const TEXT = {
  wrap: {
    command: 'break-all text-foreground',
    finding: 'flex min-w-0 flex-col gap-0.5',
    fix: 'break-words text-muted-foreground',
    head: 'flex flex-wrap items-baseline gap-x-2',
    line: 'break-words text-muted-foreground',
  },
  scroll: {
    command: 'overflow-x-auto whitespace-pre text-foreground',
    finding: 'flex min-w-0 flex-col gap-0.5 overflow-x-auto whitespace-pre',
    fix: 'block whitespace-pre text-muted-foreground',
    head: 'flex flex-nowrap items-baseline gap-x-2',
    line: 'overflow-x-auto whitespace-pre text-muted-foreground',
  },
} as const

function rowsOf(run: SiteTranscriptRun): number {
  return (
    (run.label === undefined ? 0 : 1) +
    1 +
    (run.lines?.length ?? 0) +
    (run.exit === undefined ? 0 : 1)
  )
}

function isFinding(line: SiteTranscriptLine): line is SiteTranscriptFinding {
  return typeof line !== 'string'
}

/**
 * The body of a terminal window: each run is a command (with an optional `label` line above it),
 * the lines it printed and how it ended, in the mono face, as a recording of a real run. A line is plain text or a finding (location, rule,
 * what it caught, the fix); a run may end in a chip with its exit code's tone. It draws no frame:
 * set it in a `SiteWindow`. It is the box its own text sizes by.
 *
 * @useWhen a landing page or a guide shows what a command printed, with an exit state or findings
 * @neverWhen the text is source a reader will paste (use `SiteCodeBlock`), or the shell is live
 * @instead SiteCodeBlock
 *
 * @example
 * <SiteWindow title="~/app">
 *   <SiteTranscript
 *     runs={[
 *       {
 *         command: 'basalt-ui lint',
 *         lines: [
 *           { location: ':12', rule: 'basalt/color-literal', caught: '#0077bd', fix: 'Use a token' },
 *         ],
 *         exit: { code: 1, label: 'Exit 1', note: '1 finding left' },
 *       },
 *     ]}
 *   />
 * </SiteWindow>
 */
export function SiteTranscript({
  runs,
  reveal = false,
  className,
  wrap = 'wrap',
}: SiteTranscriptProps): ReactElement {
  const text = TEXT[wrap]
  // The rows come in top to bottom: a row's index is its place across every run before it.
  const starts = runs.map((_, at) => runs.slice(0, at).reduce((n, run) => n + rowsOf(run), 0))
  const row = (index: number, extra?: string): { className: string; style?: CSSProperties } =>
    reveal
      ? { className: cn(ROW, extra), style: { '--i': index } as CSSProperties }
      : { className: extra ?? '' }
  return (
    <div data-slot="site-transcript" className={cn('@container min-w-0', className)}>
      <div className="flex flex-col gap-4 p-4 font-mono text-xs leading-relaxed @wide:p-5 @wide:text-sm">
        {runs.map((run, at) => {
          const first = (starts[at] ?? 0) + (run.label === undefined ? 0 : 1)
          return (
            <div key={at} className="flex flex-col gap-1.5">
              {run.label !== undefined && (
                <p {...row(first - 1, 'font-sans text-xs text-muted-foreground')}>{run.label}</p>
              )}
              <p {...row(first, text.command)}>
                <span className="text-muted-foreground" aria-hidden="true">
                  {'$ '}
                </span>
                {run.command}
              </p>
              {run.lines?.map((line, n) =>
                isFinding(line) ? (
                  <div key={n} {...row(first + 1 + n, text.finding)}>
                    <span className={text.head}>
                      <span className="text-muted-foreground">{line.location}</span>
                      <span className="font-medium text-foreground">{line.rule}</span>
                      {line.caught !== undefined && (
                        <code className="text-brand">{line.caught}</code>
                      )}
                    </span>
                    <span className={text.fix}>{line.fix}</span>
                  </div>
                ) : (
                  <p key={n} {...row(first + 1 + n, text.line)}>
                    {line}
                  </p>
                ),
              )}
              {run.exit !== undefined && (
                <p
                  data-exit={run.exit.code}
                  {...row(
                    first + 1 + (run.lines?.length ?? 0),
                    'flex flex-wrap items-center gap-x-2 gap-y-1 pt-1',
                  )}
                >
                  <span
                    className={cn(
                      'inline-flex h-5 items-center gap-1.5 rounded-chip px-1.5 font-sans text-xs font-medium whitespace-nowrap',
                      run.exit.code === 0 ? 'bg-good-tint text-good' : 'bg-bad-tint text-bad',
                    )}
                  >
                    <span
                      className={cn(
                        'size-1.5 rounded-full',
                        run.exit.code === 0 ? 'bg-good' : 'bg-bad',
                      )}
                      aria-hidden="true"
                    />
                    {run.exit.label}
                  </span>
                  {run.exit.note !== undefined && (
                    <span className="text-muted-foreground">{run.exit.note}</span>
                  )}
                </p>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}
