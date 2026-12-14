import type { CSSProperties, ReactElement } from 'react'
import { cn } from '../core/cn'

/** One turn of an agent run: what a side said, or one tool call with how it ended. */
export type SiteAgentTurn =
  | { role: 'user' | 'agent'; text: string }
  | {
      /** The tool's name. */
      tool: string
      /** What it was called with, on one line: a path, a command. */
      input?: string
      /** What it returned, on its own line. */
      output?: string
      state: 'ok' | 'failed'
      /** The state's word: "Passed", "Failed". */
      stateLabel: string
      /** How long it took: "1.2 s". */
      duration?: string
    }

export type SiteAgentRunProps = {
  /** The messages and tool calls, in the order they happened. */
  turns: readonly SiteAgentTurn[]
  /** Who a message is from, read aloud and not drawn. */
  roleLabels: { user: string; agent: string }
  /** The run's accessible name: "Agent run". */
  label: string
  /** Staggers the rows in on load, one after the other. Under reduced motion they just show. */
  reveal?: boolean
  /** On the part's own box: a width, a grid area, a background. */
  className?: string
}

const STATE = {
  ok: { box: 'bg-good-tint text-good', dot: 'bg-good' },
  failed: { box: 'bg-bad-tint text-bad', dot: 'bg-bad' },
} as const

function isToolCall(turn: SiteAgentTurn): turn is Extract<SiteAgentTurn, { tool: string }> {
  return 'tool' in turn
}

/**
 * The transcript of one finished agent run, as the body of a window: the user's messages in a
 * bubble at the end, the agent's as plain text with a mark, and each tool call as a mono row with
 * its input, a state chip, its duration and what it returned. It draws no frame: set it in a
 * `SiteWindow`. It is HTML and CSS and ships no script.
 *
 * @useWhen a landing page or a guide shows what a user asked, what the agent answered and which tools it called
 * @neverWhen the shell is live, or the text is source to paste (use `SiteTranscript` for a command's output, `SiteCodeBlock` for source)
 * @instead SiteTranscript
 *
 * @example
 * <SiteWindow title="~/app">
 *   <SiteAgentRun
 *     label="Agent run"
 *     roleLabels={{ user: 'You', agent: 'Agent' }}
 *     turns={[
 *       { role: 'user', text: 'The check fails. Fix it.' },
 *       {
 *         tool: 'bash',
 *         input: 'make check',
 *         output: '1 finding in src/page.tsx',
 *         state: 'failed',
 *         stateLabel: 'Failed',
 *         duration: '4.1 s',
 *       },
 *       { role: 'agent', text: 'One color literal. I replace it with the token.' },
 *     ]}
 *   />
 * </SiteWindow>
 */
export function SiteAgentRun({
  turns,
  roleLabels,
  label,
  reveal = false,
  className,
}: SiteAgentRunProps): ReactElement {
  const row = (index: number, classes: string): { className: string; style?: CSSProperties } =>
    reveal
      ? {
          className: cn('animate-enter-item stagger', classes),
          style: { '--i': index } as CSSProperties,
        }
      : { className: classes }
  return (
    <div
      data-slot="site-agent-run"
      role="log"
      aria-label={label}
      className={cn('@container min-w-0', className)}
    >
      <div className="flex flex-col gap-3 p-4 text-sm leading-relaxed @wide:p-5">
        {turns.map((turn, at) => {
          if (isToolCall(turn))
            return (
              // Indented by the agent mark and its gap, so a call lines up under what the agent says.
              <div
                key={at}
                data-turn="tool"
                data-state={turn.state}
                {...row(at, 'flex min-w-0 flex-col gap-1 ps-4 font-mono text-xs')}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 truncate font-medium text-foreground">{turn.tool}</span>
                  {turn.input !== undefined && (
                    <span className="min-w-0 flex-1 truncate text-muted-foreground">
                      {turn.input}
                    </span>
                  )}
                  <span
                    className={cn(
                      'ms-auto inline-flex h-5 shrink-0 items-center gap-1.5 rounded-chip px-1.5 font-sans font-medium whitespace-nowrap',
                      STATE[turn.state].box,
                    )}
                  >
                    <span
                      className={cn('size-1.5 rounded-full', STATE[turn.state].dot)}
                      aria-hidden="true"
                    />
                    {turn.stateLabel}
                  </span>
                  {turn.duration !== undefined && (
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {turn.duration}
                    </span>
                  )}
                </div>
                {turn.output !== undefined && (
                  <div className="break-words whitespace-pre-wrap text-muted-foreground">
                    {turn.output}
                  </div>
                )}
              </div>
            )
          if (turn.role === 'user')
            return (
              // The start padding keeps a long message from filling the row, so it still reads as the user's.
              <div key={at} data-turn="user" {...row(at, 'flex min-w-0 justify-end ps-12')}>
                <p className="min-w-0 rounded-card bg-inset px-3 py-2 break-words text-foreground">
                  <span className="sr-only">{roleLabels.user}</span> {turn.text}
                </p>
              </div>
            )
          return (
            <div key={at} data-turn="agent" {...row(at, 'flex min-w-0 gap-2 text-foreground')}>
              <span aria-hidden="true" className="flex h-[1lh] shrink-0 items-center">
                <span className="size-2 rounded-full bg-brand" />
              </span>
              <p className="min-w-0 break-words">
                <span className="sr-only">{roleLabels.agent}</span> {turn.text}
              </p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
