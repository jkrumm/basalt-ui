import { isValidElement } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { RetryButton } from '../common/retry-button'
import { cn } from '../core/cn'
import { HeadTool } from '../core/frame-head'
import { home } from '../core/messages/home'
import { common } from '../core/messages/common'
import { useMessages } from '../core/messages/use-messages'
import { OfflineLine } from '../core/offline-line'
import { resolvePhase } from '../core/phase'
import type { ErrorKind, Fact as LabelledFact, HeadActions } from '../core/phase'
import type { Phase, QueryStateLike } from '../core/ports'
import { Skeleton } from '../ui/skeleton'
import { errorCause, RETRY_KEY } from './error-cause'
import type { ERROR_KEYS } from './error-cause'

/**
 * A fact is a node, or a label and a value as a footer fact is: `{ label: 'Last reindex', value,
 * mono: true }` sets a time or an id in the mono face, which a node cannot ask for.
 */
type SummaryFact = Pick<LabelledFact, 'label' | 'value' | 'mono'>
type Fact = ReactNode | SummaryFact | null | false | undefined

type PageSummaryContent = {
  /** The headline sentence. It must state a live number: never describe the page. */
  sentence: ReactNode
  /** Short facts under the headline, e.g. `['3 need you', { label: 'oldest', value: at, mono: true }]`. */
  facts?: readonly Fact[]
  /** After the headline: a date or a freshness word. */
  aside?: ReactNode
  /**
   * `page` is the head of a whole page: the sentence at 24/32 with 13 px facts under it.
   */
  size?: 'page'
  /**
   * The acts of the page, one to three, at the right end of the head on the headline's line; where
   * the head is too narrow they take their own line, still at the right. Drawn once the sentence is.
   */
  actions?: HeadActions
  phase?: 'ready'
}

/**
 * The load state of the sentence's data, as on every data part: a `Phase` or the query result. A
 * loading phase draws a skeleton of the same shape, so no content props are needed; a settled one
 * draws the sentence once it exists.
 */
type PageSummaryLoading = Partial<Omit<PageSummaryContent, 'phase'>> & {
  phase: Phase | QueryStateLike
}

export type PageSummaryProps = PageSummaryContent | PageSummaryLoading

const NO_FACTS: readonly Fact[] = []

/** The line a failed summary says: the kind's sentence, then the source's own message when it has no kind. */
function causeOf(
  t: (key: (typeof ERROR_KEYS)[ErrorKind | 'default']) => string,
  kind: ErrorKind | undefined,
  message: string | undefined,
): string {
  const { key, detail } = errorCause(kind, message)
  const line = t(key)
  return detail === undefined ? line : `${line} ${detail}`
}

const isShown = (fact: Fact): boolean =>
  fact !== null && fact !== false && fact !== undefined && fact !== ''

const isLabelled = (fact: Fact): fact is SummaryFact =>
  typeof fact === 'object' &&
  fact !== null &&
  !isValidElement(fact) &&
  !(Symbol.iterator in fact) &&
  'label' in fact &&
  'value' in fact

function FactText({ fact }: { fact: Fact }): ReactNode {
  if (!isLabelled(fact)) return fact as ReactNode
  return (
    <>
      {fact.label}{' '}
      <span
        data-monospace={fact.mono === true ? '' : undefined}
        className={cn(fact.mono === true && 'font-mono tabular-nums')}
      >
        {fact.value ?? '–'}
      </span>
    </>
  )
}

/**
 * Each fact draws its own dot one gap to its inline-start, centred in the gap, and the list clips
 * inline overflow: the fact that opens a wrapped line starts at the list's edge, so its dot falls
 * outside the clip and a line never begins with `·`. A focusable fact's ring sits outside its
 * glyphs (1px offset); the list pads its inline edges by 4px, so that ring is not clipped and the
 * dot of a line-leading fact, which lies beyond the content edge, stays clipped.
 */
const FACT =
  "relative min-w-0 before:absolute before:inset-s-[calc(-1*var(--facts-gap))] before:w-(--facts-gap) before:text-center before:text-faint before:content-['·'] [&_:where(a,button,[tabindex])]:focus-visible:outline-offset-1"

/**
 * A page's opening: one headline sentence that carries a live number, an optional facts line under
 * it and an optional aside after it. It renders an `h2` at the headline step: the page's `h1` is
 * the `PageBar` title, and a second one would split the outline. The sentence states a fact, "12
 * open, 3 need you", never "Overview of your tickets"; the title already says what the page is.
 *
 * A fact is a node or a footer's `{ label, value, mono }`; `mono` sets a time or an id in the mono
 * face. `null`, `false`, `undefined` and `''` facts drop, so conditional facts pass inline. `phase="loading"`
 * renders a skeleton of the same shape, with a facts bar when `facts` is passed, so the page does
 * not jump when the numbers arrive. `phase` takes a `Phase` or the query itself, as on every data
 * part: a pending query that is fetching is the skeleton, one headline line by default (a short
 * sentence). One paused for lack of a connection with no data is not loading: it says "You are
 * offline", drops the sentence and is not busy. A `sentence`
 * passed while loading is the expected shape: it is held invisible, so a headline that wraps at a
 * phone width keeps its line count and the page does not jump. An `error` phase with no `sentence` draws
 * no skeleton and is not busy: it holds the headline's line height and says the cause with a Retry
 * when the phase carries them (a query always does), so a summary that is the only reader of its
 * source does not fail in silence. A bare `{ tag: 'error' }` holds the line empty: use it where a
 * frame on the page already shows that source's error. A settled phase with no `sentence` yet stays
 * the skeleton.
 *
 * `size="page"` is a whole page's head: the sentence at 24/32 and the facts at 13 px, the same in
 * every phase.
 *
 * @useWhen a page opens with a headline that carries its live number and a line of supporting facts
 * @neverWhen the headline would restate the page title (leave it out) or the figure is a KPI card (use `StatCard`)
 * @instead StatGroup, Facts
 *
 * @example
 * <PageSummary
 *   sentence={`${open} open, ${needYou} need you`}
 *   facts={[oldest && `oldest ${oldest}`, `${runs} runs today`]}
 *   aside="Today"
 * />
 *
 * @example
 * <PageSummary phase="loading" facts={[]} />
 */
export function PageSummary(props: PageSummaryProps): ReactElement {
  const t = useMessages(home, common)
  const page = props.size === 'page'
  const headText = page ? 'text-answer' : 'text-lg'
  const factText = page ? 'text-sm' : 'text-xs'
  const resolved = resolvePhase({ phase: props.phase })
  const tag = resolved.tag
  if (resolved.tag === 'error' && props.sentence === undefined) {
    const { kind, message, retry } = resolved
    const says = kind !== undefined || message !== undefined || retry !== undefined
    return (
      <div data-slot="page-summary" data-size={props.size} className="flex min-w-0 flex-col gap-1">
        {says ? (
          <div
            role="alert"
            data-slot="page-summary-error"
            className={cn('flex min-h-lh min-w-0 flex-wrap items-center gap-3', headText)}
          >
            <span className="min-w-0 text-sm wrap-break-word text-muted-foreground">
              {causeOf(t, kind, message)}
            </span>
            {retry !== undefined && (
              // One line tall, so a button taller than the headline line never grows the box.
              <span className="flex h-lh items-center">
                <RetryButton onClick={retry} label={t(RETRY_KEY)} />
              </span>
            )}
          </div>
        ) : (
          <div aria-hidden="true" className={cn('h-lh', headText)} />
        )}
        {props.facts !== undefined && <div aria-hidden="true" className={cn('h-lh', factText)} />}
      </div>
    )
  }
  if (tag === 'offline') {
    return (
      <div data-slot="page-summary" data-size={props.size} className="flex min-w-0 flex-col gap-1">
        <output className={cn('flex min-h-lh min-w-0 items-center', headText)}>
          <OfflineLine />
        </output>
        {props.facts !== undefined && <div aria-hidden="true" className={cn('h-lh', factText)} />}
      </div>
    )
  }
  if (tag === 'loading' || props.sentence === undefined) {
    return (
      <div
        data-slot="page-summary"
        data-size={props.size}
        aria-busy="true"
        className="@container flex min-w-0 flex-col gap-1"
      >
        {props.sentence === undefined ? (
          <div className={cn('flex flex-col', headText)}>
            <Skeleton className="w-3/5" />
          </div>
        ) : (
          // A sentence passed while loading is the shape the page expects: its box is held invisible, so the
          // line count at every width is the loaded one, and one skeleton bar stands where the first line will be.
          <div className={cn('relative min-w-0', headText)}>
            <div
              aria-hidden="true"
              className="invisible m-0 min-w-0 font-head font-semibold tracking-tight word-head text-balance"
            >
              {props.sentence}
            </div>
            <Skeleton className="absolute inset-s-0 top-0 w-3/5" />
          </div>
        )}
        {props.facts !== undefined && <Skeleton className={cn('w-2/5', factText)} />}
      </div>
    )
  }
  const { sentence, facts = NO_FACTS, aside, actions } = props
  const shown = facts.filter(isShown)
  const head = (
    <div className="flex min-w-0 flex-col gap-1">
      <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
        <h2
          className={cn(
            'm-0 min-w-0 font-head font-semibold tracking-tight word-head text-balance text-foreground',
            headText,
          )}
        >
          {sentence}
        </h2>
        {aside !== undefined && (
          <span
            data-slot="page-summary-aside"
            className="shrink-0 text-xs whitespace-nowrap text-muted-foreground"
          >
            {aside}
          </span>
        )}
      </div>
      {shown.length > 0 && (
        <p
          data-slot="page-summary-facts"
          className={cn(
            'my-0 -mx-1 flex flex-wrap gap-x-(--facts-gap) overflow-x-clip px-1 text-muted-foreground [--facts-gap:--spacing(3)]',
            factText,
          )}
        >
          {shown.map((fact, i) => (
            <span key={i} data-slot="page-summary-fact" className={FACT}>
              <FactText fact={fact} />
            </span>
          ))}
        </p>
      )}
    </div>
  )
  if (actions === undefined) {
    return (
      <div data-slot="page-summary" data-size={props.size}>
        {head}
      </div>
    )
  }
  return (
    <div
      data-slot="page-summary"
      data-size={props.size}
      className="flex min-w-0 flex-wrap items-start gap-x-4 gap-y-2"
    >
      <div className="min-w-0 flex-1 basis-64">{head}</div>
      {/* One headline line tall, so the acts sit at the same height under every head. */}
      <div
        data-slot="page-summary-actions"
        className={cn('ms-auto flex h-lh shrink-0 items-center gap-2', headText)}
      >
        {actions.map(
          (action) => action !== undefined && <HeadTool key={action.id} action={action} />,
        )}
      </div>
    </div>
  )
}
