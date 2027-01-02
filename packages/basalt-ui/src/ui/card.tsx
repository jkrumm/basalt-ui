import { renderElement } from '@ui-sdk/react/primitive'
import type { RenderProp } from '@ui-sdk/react/primitive'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { isValidElement, useContext } from 'react'
import type { ComponentProps, CSSProperties, ReactElement, ReactNode } from 'react'
import { HostTitleContext } from '../core/could-not-load'
import { common } from '../core/messages/common'
import { useMessages } from '../core/messages/use-messages'
import { cn } from '../core/cn'
import { AppLink } from '../core/link'
import { resolveFrame } from '../core/phase'
import type {
  CardMenu as CardMenuEntries,
  Empty,
  ErrorKind,
  FrameHead,
  FrameState,
  HeadActions,
  HeadControls,
} from '../core/phase'
import { CardHeadBand, ICON_TILE } from '../core/frame-head'
import { PhaseBoundary } from '../core/phase-boundary'
import { RetryElsewhere, useRetryRole } from '../core/retry-owner'
import type { Box, BoxSlot, LinkHref } from '../core/ports'

/**
 * The `Card` cva table: the card surface with its soft lit edge, or with `pane` the same fill as a region
 * without radius or edge. `flush` drops the padding so a band sits on the
 * shell and an `Inset` takes the gutter. The gutter is the radius difference (card 14 minus inset
 * 10), so the inset corner is concentric with the card's by construction. `edge` sets
 * `--basalt-card-edge`, which the padding, the bands and the inset all read.
 *
 * @example
 * cardVariants({ flush: true }) // class string for a non-`Card` element
 */
export const cardVariants = cva(
  'flex flex-col overflow-clip bg-card-face text-foreground data-open:bg-accent [--basalt-card-gutter:calc(var(--radius-card)_-_var(--radius-inset))] [--basalt-card-inset-x:calc(var(--basalt-card-edge)_-_var(--basalt-card-gutter))] [--basalt-card-region-x:var(--basalt-card-inset-x)]',
  {
    variants: {
      flush: {
        true: 'p-0',
        false: 'p-(--basalt-card-edge)',
      },
      pane: {
        true: 'h-full min-h-0 flex-1',
        false: 'rounded-card shadow-card',
      },
      edge: {
        default: '[--basalt-card-edge:1rem] @max-regular:[--basalt-card-edge:0.75rem]',
        compact: '[--basalt-card-edge:0.5rem]',
      },
    },
    defaultVariants: { flush: false, pane: false, edge: 'default' },
  },
)

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const cardParts = [
  'card',
  'card-band',
  'icon-tile',
  'inset',
  'card-phase',
  'card-link',
] as const

/**
 * A card that is its parent's only child takes the parent's height, so a card inside a wrapper ends
 * on its row's line. `min-h-fit` keeps it never shorter than its content, so a sized parent cannot
 * clip it; a card with siblings keeps its own height, and two stacked in one cell never claim it twice.
 */
const FILL_CELL =
  '[:where(&:nth-child(1_of_:not([popover])):nth-last-child(1_of_:not([popover])))]:h-full [:where(&:nth-child(1_of_:not([popover])):nth-last-child(1_of_:not([popover])))]:min-h-fit'

/** A height in `className` (an ejected or unlinted card) is the card's own: the fill stays off it (`min-h-fit` would beat a max). */
const OWN_HEIGHT = /(?:^|[\s:])(?:h|min-h|max-h|size)-/

export type CardProps = Omit<ComponentProps<'div'>, 'className'> &
  VariantProps<typeof cardVariants> & {
    /** Layout only (`w-full`, `col-span-2`, `mt-4`). Display and padding belong to `flush` and `edge`. */
    className?: string
    /**
     * Whether a card that is its parent's only child takes the parent's height. Default true; `false`
     * keeps the content height, for a card its parent centres.
     */
    fill?: boolean | undefined
    /** The element to draw in place of the `div`, or a function of the card's props. */
    render?: RenderProp | undefined
  }

/**
 * The base card: a surface with a radius and a soft lit edge, no ring. Works with no provider; polymorphism only
 * through `render`. A card with a header band, a body and a footer is `Card flush` with `CardBand`
 * (or a header row of your own), an `Inset` and `CardFooter` (`basalt-ui/cards`); `CardLink` makes
 * the whole card one link. A card that is its parent's only child fills its height and is never
 * shorter than its content, so the cards of one grid row end on one line whatever wraps them;
 * `fill={false}` keeps the content height, for a card its parent centres. `edge="compact"` narrows the edge to 8 px at every
 * width, for a card around one control: with a 56 px key it is 72 px high. `pane` makes the card a
 * region of a split instead of a card on the page: the same fill with no radius and no edge, filling the
 * height of its box, for a `ResizablePanel` or a column flush with the page edges. Give it `flush`, a
 * `CardBand` as its head and a `ScrollArea` as its body, which needs no class to scroll.
 *
 * @useWhen a group of content needs a surface of its own in a hand-built layout
 * @neverWhen a part already frames the content (ChartCard, StatCard, Section), or the content is page text (no surface)
 * @instead ChartCard, StatCard, DataPanel
 * @example
 * <Card>Revenue</Card>
 * <Card flush render={<section aria-label="Orders" />}>…</Card>
 * <Card edge="compact"><Button size="key">Lamp</Button></Card>
 * <div className="flex min-h-96 items-center justify-center"><Card fill={false} className="w-full max-w-sm">Join</Card></div>
 *
 * @example
 * <Card flush pane render={<aside aria-label="Comments" />}>
 *   <CardBand title="Comments" />
 *   <ScrollArea>
 *     <p className="px-(--basalt-card-edge) py-3">No comments yet.</p>
 *   </ScrollArea>
 * </Card>
 */
export function Card({
  flush,
  pane,
  edge,
  fill,
  className,
  render,
  ref,
  ...props
}: CardProps): ReactElement {
  return renderElement(
    'div',
    {
      ...props,
      ref,
      'data-slot': 'card',
      'data-surface': 'card',
      // A `CardLink` positions the card and gives it a hover fill, at any depth: a link wrapped in a
      // body row still covers the whole card. The classes are the part's, not the surface recipe's.
      className: cn(
        // cva drops a whole group on null: without the default a card would lose its radius and edge.
        cardVariants({ flush, pane: pane ?? false, edge }),
        !pane && fill !== false && !OWN_HEIGHT.test(className ?? '') && FILL_CELL,
        'has-[[data-slot=card-link]]:relative has-[[data-slot=card-link]]:transition-colors has-[[data-slot=card-link]]:hover:bg-accent motion-reduce:transition-none',
        className,
      ),
    },
    render,
  )
}

// ── Card parts ───────────────────────────────────────────────────────────────────────────────────

type PartProps<E extends 'div' | 'span'> = Omit<ComponentProps<E>, 'className'> & {
  /** Layout only (`w-full`, `col-span-2`, `mt-4`). */
  className?: string
}

/**
 * A recessed region of a flush card: one surface step down, inside the card's gutter
 * (`--basalt-card-gutter`, 4 px), with the concentric inset radius, so the shell shows as a frame around
 * it. Its content still starts on the shared left edge (`--basalt-card-edge`) the bands use. The last
 * inset of a card keeps the gutter below it too.
 *
 * @example
 * <Card flush><CardBand title="Shipped" /><Inset>…</Inset></Card>
 */
export function Inset({ className, ...props }: PartProps<'div'>): ReactElement {
  return (
    <div
      {...props}
      data-slot="inset"
      data-surface="inset"
      className={cn(
        'mx-(--basalt-card-gutter) rounded-inset bg-inset px-[calc(var(--basalt-card-edge)_-_var(--basalt-card-gutter))] py-3 first:mt-(--basalt-card-gutter) last:mb-(--basalt-card-gutter) [[data-slot=card-link]:first-child+&]:mt-(--basalt-card-gutter)',
        className,
      )}
    />
  )
}

/**
 * The neutral tile behind a band icon. It has no tone: color belongs to a verdict, not to a card.
 *
 * @example
 * <IconTile><GitMerge className="size-icon" aria-hidden /></IconTile>
 */
export function IconTile({ className, ...props }: PartProps<'span'>): ReactElement {
  return (
    <span
      aria-hidden="true"
      {...props}
      data-slot="icon-tile"
      className={cn(ICON_TILE, className)}
    />
  )
}

export type CardBandProps = Omit<FrameHead, 'title'> & {
  title: string
  /** One to three header buttons, toggles or a check menu; a fourth does not compile. */
  actions?: HeadActions | undefined
  /** One or two controls; a third does not compile. */
  controls?: HeadControls | undefined
  /** The card's menu: two or more actions. */
  menu?: CardMenuEntries | undefined
  /** Whether a right click, a long press or Shift+F10 on the card opens its menu at the pointer. Default true. */
  contextMenu?: boolean | undefined
  /** The title wraps onto further lines instead of ending in an ellipsis: set it where the title is a sentence. */
  wrap?: boolean | undefined
  /** The title is a link to this target, and the words stay the title. Actions and the menu stay separate targets. */
  titleHref?: LinkHref | undefined
}

/**
 * The head every frame shares, for a hand-built card: the icon tile, the title with its definition
 * glyph and badge, a subtitle of facts, up to three actions, up to two controls and the menu, on the
 * card's left edge. `StatCard`, `ChartCard` and `DataPanel` draw this same part, so a hand-built frame
 * reads as a shipped one. Data only: no node, no class. The title is one line that ends in an ellipsis;
 * `wrap` lets a title that is a sentence take as many lines as it needs. The `info` glyph, the menu
 * and the actions load as a chunk of their own, so a head without them ships none of their code.
 *
 * @example
 * <CardBand icon={GitMerge} title="Shipped" subtitle={['vs last week', '12 repos']} badge={{ label: 'Live', tone: 'good', dot: true }} />
 *
 * @example
 * <CardBand wrap title="This page is out of date: reload to see the latest room" />
 *
 * @example
 * <CardBand title="Fix the login redirect" titleHref="https://example.com/issues/4" />
 */
export function CardBand(props: CardBandProps): ReactElement {
  return <CardHeadBand slot="card" {...props} />
}

export type CardLinkProps = {
  href: LinkHref
  /** The link's accessible name, usually the card's title. */
  label: string
  /** Layout only. */
  className?: string
}

/**
 * The stretched link of a hand-built card: one transparent link over the whole card, named by
 * `label`, with its focus ring inside the edge, and the card fills with the hover color. Place it as a direct child of `Card`, first. It
 * covers the card's content, a `CardPhase` body included; a second target after it (a link, a
 * button) needs `relative z-1` to sit above it; `CardBand`'s actions and menu already do.
 *
 * @example
 * <Card flush>
 *   <CardLink href="/issues/4" label="Fix the login redirect" />
 *   <Inset>Fix the login redirect</Inset>
 * </Card>
 */
export function CardLink({ href, label, className }: CardLinkProps): ReactElement {
  return (
    <AppLink
      data-slot="card-link"
      href={href}
      aria-label={label}
      className={cn(
        // The card's radius by name: an inherited one is 0 when the link sits in a body row.
        'absolute inset-0 z-1 rounded-card focus-ring focus-visible:-outline-offset-2',
        className,
      )}
    />
  )
}

// ── Phase ────────────────────────────────────────────────────────────────────────────────────────

const ACTION =
  'relative z-2 inline-flex h-6 shrink-0 items-center rounded-ctrl bg-secondary px-2 text-xs font-medium text-foreground shadow-raised hover:bg-accent focus-ring after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11'

const ERROR_KEY = {
  forbidden: 'common.error.forbidden',
  'not-found': 'common.error.notFound',
  default: 'common.error.default',
} as const

/** `stack` centres an arm in a box at least 96 px tall; `line` draws it as one row on the edge, its words wrapping. */
type Arms = 'stack' | 'line'

const ARM: Record<Arms, string> = {
  stack:
    'flex h-full min-h-24 flex-col items-center justify-center gap-2 px-(--basalt-card-edge) py-3 text-center',
  line: 'flex h-full min-w-0 items-center gap-2',
}

function ErrorArm({
  kind,
  label,
  message,
  raw = false,
  retry,
  caught = false,
  arms = 'stack',
}: {
  kind?: ErrorKind | undefined
  label?: string | undefined
  message?: string | undefined
  /** `message` is a failed query's own text, not a sentence the page wrote: a one-line arm names the frame instead. */
  raw?: boolean | undefined
  retry?: (() => void) | undefined
  caught?: boolean
  arms?: Arms
}): ReactElement {
  const detail = message !== undefined && kind === undefined ? message : undefined
  const host = useContext(HostTitleContext)?.trim()
  const { owner: showRetry, ownerName } = useRetryRole(retry, host || label)
  const t = useMessages(common)
  const noun = label?.trim() || host
  const text =
    kind === undefined && noun ? t('common.couldNotLoad', noun) : t(ERROR_KEY[kind ?? 'default'])
  return (
    <div role="alert" data-phase={caught ? 'error' : undefined} className={ARM[arms]}>
      <p className={cn('text-sm text-foreground', arms === 'line' && 'm-0 min-w-0')}>
        <span className="inline-flex max-w-full items-center gap-1.5">
          {/* The same dot as core/error-dot, drawn here: an ejected card imports only published modules. */}
          <span
            aria-hidden="true"
            data-slot="error-dot"
            className="size-1.5 shrink-0 rounded-full bg-bad"
          />
          <span>{arms === 'line' && !raw && detail?.trim() ? detail : text}</span>
        </span>
      </p>
      {detail !== undefined && arms === 'stack' && (
        <p className="text-xs text-muted-foreground">{detail}</p>
      )}
      {retry !== undefined &&
        (showRetry ? (
          <button type="button" className={ACTION} onClick={retry}>
            {t('common.retry')}
          </button>
        ) : (
          <RetryElsewhere ownerName={ownerName} />
        ))}
    </div>
  )
}

function OfflineArm({ arms }: { arms: Arms }): ReactElement {
  const t = useMessages(common)
  return (
    <output data-slot="card-offline" className={ARM[arms]}>
      <p className="m-0 text-sm text-muted-foreground">{t('common.offline')}</p>
    </output>
  )
}

function EmptyArm({ empty, arms }: { empty: Empty; arms: Arms }): ReactElement {
  const t = useMessages(common)
  const { cause, action, filtered } = empty
  return (
    <div className={ARM[arms]}>
      <p className={cn('text-sm text-muted-foreground', arms === 'line' && 'm-0 min-w-0')}>
        {cause}
      </p>
      {filtered !== undefined ? (
        <button type="button" className={ACTION} onClick={filtered.reset}>
          {t('common.clearFilters')}
        </button>
      ) : (
        action !== undefined &&
        ('href' in action ? (
          <AppLink href={action.href} className={ACTION}>
            {action.label}
          </AppLink>
        ) : (
          <button type="button" className={ACTION} onClick={action.onClick}>
            {action.label}
          </button>
        ))
      )}
    </div>
  )
}

function Skeleton({ shape }: { shape: CardPhaseProps['skeleton'] }): ReactElement {
  if (isValidElement(shape)) return shape
  const bar = 'animate-pulse rounded-chip bg-foreground/10 motion-reduce:animate-none'
  const bars =
    shape && 'rows' in shape
      ? Array.from({ length: shape.rows }, (): { width?: number; height?: number } => ({}))
      : shape && 'bars' in shape
        ? shape.bars
        : null
  if (bars) {
    return (
      <div aria-hidden="true" className="flex h-full flex-col gap-2 px-(--basalt-card-edge) py-3">
        {bars.map(({ width = 100, height = 16 }, i) => (
          <div key={i} className={bar} style={{ width: `${width}%`, height }} />
        ))}
      </div>
    )
  }
  return (
    <div aria-hidden="true" className="h-full px-(--basalt-card-edge) py-3">
      <div
        className={cn(bar, 'h-full min-h-4')}
        style={{ height: shape && 'height' in shape ? shape.height : undefined }}
      />
    </div>
  )
}

/** Calls the box slot as a component, so a throw lands in the boundary and not in the card. */
function Slot({ body, box }: { body: ReactNode | BoxSlot; box: Box }): ReactNode {
  return typeof body === 'function' ? body(box) : body
}

export type CardPhaseProps = FrameState & {
  /** The box height the body gets and every other phase holds; `fill` takes the card's remainder. */
  height?: number | 'fill'
  /**
   * The loading shape, at the final box. Default: one block filling the box. `rows` stacks equal
   * lines, `bars` the loaded card's own bars, each a `width` in percent (default 100) and a `height` in px (default 16) (a tall short figure, then a full line, then a half
   * one: `[{ width: 30, height: 28 }, {}, { width: 50 }]`). An element draws a composite's own
   * anatomy (the stat card's figure, sub line and chart).
   */
  skeleton?:
    | { rows: number }
    | { height: number }
    | { bars: readonly { width?: number; height?: number }[] }
    | ReactElement
  /** The noun the error arm names: "Could not load <label>" (a capitalised one quoted). A 403 or 404 keeps its own words. Default: the enclosing title's noun, else bare. */
  label?: string
  /**
   * The body. A box slot is called with the box only in `ready` and `stale`, so a loading, error or
   * empty card never runs it.
   */
  children: ReactNode | BoxSlot
  /**
   * How the empty and error arms sit: `stack` (default) centres them in a box at least 96 px tall;
   * `line` draws each as one row on the card's left edge, for a box as short as one figure row.
   */
  arms?: Arms
  /**
   * `corner` (default) draws the stale line over the body's top-right corner; `body` leaves it to
   * the body, which places it in its own flow (the stat card's figure row).
   */
  staleLine?: 'corner' | 'body'
  className?: string
  /**
   * Replaces the inline `height` a numeric `height` sets, for a height CSS decides (a calc on a token).
   * A frame passes it only where the server and the browser must draw one height.
   */
  style?: CSSProperties | undefined
}

/**
 * Renders the phase for every frame: the skeleton, the error arm, the empty arm and the stale line
 * around the body, inside one box. A throwing box slot renders the error arm and leaves the
 * neighbouring cards alone; Retry runs the slot again. Frames given one `retry` function (one query
 * result, one `Phase`) draw Retry once, on the first frame to mount; the others show their message and say where Retry is (`Retry is on “Revenue”.`).
 * `empty` follows the one rule of every frame (`settledEmpty`): with a query of array data it holds
 * once the settled array is empty, so there it can be passed unconditionally; rows the page derived,
 * or a query of object data, say so with `when`.
 *
 * @example
 * <CardPhase phase={query} empty={{ cause: 'No merges yet' }} height={72}>
 *   {(box) => <Sparkline points={rows} height={box.height} sentence="Shipped per day" />}
 * </CardPhase>
 */
export function CardPhase({
  phase,
  empty,
  height = 'fill',
  skeleton,
  children,
  arms = 'stack',
  staleLine = 'corner',
  className,
  style,
  label,
}: CardPhaseProps): ReactElement {
  const t = useMessages(common)
  const resolved = resolveFrame({ phase, empty }, 'CardPhase')
  const box: Box = { height, phase: resolved.tag === 'stale' ? 'stale' : 'ready' }
  // Only a frame fed a phase can take the state a shot forces; static items with an `empty` cannot.
  const printed = phase !== undefined || resolved.tag !== 'ready'
  const fill = arms === 'stack' ? 'min-h-24 flex-1' : 'flex-1'
  return (
    <div
      data-slot="card-phase"
      data-phase={printed ? resolved.tag : undefined}
      aria-busy={resolved.tag === 'loading' || undefined}
      style={typeof height === 'number' ? { height, ...style } : style}
      className={cn(
        'relative min-w-0',
        height === 'fill' ? fill : 'shrink-0 overflow-clip',
        className,
      )}
    >
      {resolved.tag === 'loading' && <Skeleton shape={skeleton} />}
      {resolved.tag === 'offline' && <OfflineArm arms={arms} />}
      {resolved.tag === 'error' && (
        <ErrorArm
          kind={resolved.kind}
          label={label}
          message={resolved.message}
          raw={resolved.raw === true}
          retry={resolved.retry}
          arms={arms}
        />
      )}
      {resolved.tag === 'empty' && <EmptyArm empty={resolved.empty} arms={arms} />}
      {resolved.body && (
        <>
          <PhaseBoundary
            fallback={({ reset }) => <ErrorArm retry={reset} caught label={label} arms={arms} />}
          >
            <Slot body={children} box={box} />
          </PhaseBoundary>
          {resolved.tag === 'stale' && staleLine === 'corner' && (
            <output className="absolute top-0 right-(--basalt-card-edge) rounded-chip bg-card-face px-1.5 text-micro text-muted-foreground">
              {resolved.refreshFailed ? t('common.refreshFailed') : t('common.updating')}
            </output>
          )}
        </>
      )}
    </div>
  )
}
