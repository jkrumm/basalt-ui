/**
 * The rail's `list` block, drawn: a heading with its link, then groups of a head row (name, sign,
 * number) over rows of one or two lines. One DOM for the open rail and the popover the collapsed
 * rail's icon opens.
 *
 * The whole list is one Tab stop: Up, Down, Home and End move over its rows, Right goes to a row's
 * "..." (then a head's number and plus) and Left back. Every row takes its menu on a right click, a
 * long press, Shift+F10 and "...": its facts, its own actions, then Open and Copy link, each only
 * where the row has no such line of its own. "..." asks for that same menu, so no popup code is
 * loaded before a reader wants one. Facts also show in a `RichTooltip` beside the row.
 *
 * A head, the block's label line and a row without `say` (its state's sign first) are one dense line:
 * 28 px by mouse, 44 by touch.
 *
 * Nothing moves when a sign changes: the sign's end of a row has a floor width, and "..." lies over
 * that end instead of taking room beside it.
 */
import { useEffect, useId, useRef, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import { cardMenuChunk } from '../../core/card-menu-chunk'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import type { Format } from '../../core/format'
import { AppLink } from '../../core/link'
import { readLabel } from '../../core/label'
import { common } from '../../core/messages/common'
import { shell } from '../../core/messages/shell'
import { useMessages } from '../../core/messages/use-messages'
import type { Translate } from '../../core/messages/use-messages'
import type { MenuEntry } from '../../core/action'
import { ObjectMenu } from '../../core/object-menu'
import { RichTooltip } from '../../core/rich-tooltip'
import { elementTarget } from '../../core/standard-actions'
import type { DragData, DragLike } from '../../core/ports'
import { useLocale } from '../../core/use-locale'
import { useStandardActions } from '../../core/use-standard-actions'
import type {
  RailBlock,
  RailListAct,
  RailListFacts,
  RailListGroup,
  RailListHead,
  RailListRow,
  RailListRowState,
  RailListSign,
} from '../contract'

export type ListBlock = Extract<RailBlock, { kind: 'list' }>

/** What the folded list's one lamp can say: a head's sign, else that something is at work. */
export type FoldedSign = RailListSign | 'work'

export const SIGN_FILL: Record<FoldedSign, string> = {
  broken: 'bg-bad',
  new: 'bg-brand',
  work: 'bg-good',
}

const SIGN_WORD = {
  broken: 'shell.signBroken',
  new: 'shell.signNew',
  work: 'shell.signWork',
} as const

/** The sign the folded list wears: broken over new over at work. */
export function listSign(groups: readonly RailListGroup[]): FoldedSign | undefined {
  const signs = new Set<FoldedSign | undefined>(groups.map((group) => group.head?.sign))
  if (groups.some((group) => (group.head?.work ?? 0) > 0)) signs.add('work')
  return (['broken', 'new', 'work'] as const).find((sign) => signs.has(sign))
}

/** A sign as a word: `broken`, `new`, `at work`. */
export function signWord(sign: FoldedSign, text: Translate<typeof shell>): string {
  return text(SIGN_WORD[sign])
}

/** A row's seven signs: a shape, an ink and a name each, so neither shape nor color stands alone. */
const STATE_SIGNS = {
  asks: {
    word: 'shell.signAsks',
    mark: <path className="fill-warn" d="M1.5 2h11v8H7l-3 2.5V10H1.5z" />,
  },
  stuck: { word: 'shell.signStuck', mark: <path className="fill-bad" d="M7 1.5 13 12H1z" /> },
  work: {
    word: 'shell.signWork',
    mark: (
      <circle
        className="stroke-good"
        cx="7"
        cy="7"
        r="5"
        fill="none"
        strokeWidth="2"
        strokeDasharray="23 9"
      />
    ),
  },
  waits: {
    word: 'shell.signWaits',
    mark: <path className="fill-foreground" d="M3 2.5h2.75v9H3zM8.25 2.5H11v9H8.25z" />,
  },
  new: { word: 'shell.signNew', mark: <circle className="fill-brand" cx="7" cy="7" r="4" /> },
  quiet: { word: 'shell.signQuiet', mark: <path className="fill-faint" d="M3 6h8v2H3z" /> },
  ended: {
    word: 'shell.signEnded',
    mark: (
      <path
        className="stroke-muted-foreground"
        d="M2.5 7.5 5.5 10.5 11.5 3.5"
        fill="none"
        strokeWidth="1.75"
      />
    ),
  },
} as const satisfies Record<RailListRowState, { word: string; mark: ReactElement }>

/** A state's sign, or the room it would take in a list that has signs. */
function StateSign({ state }: { state: RailListRowState | undefined }): ReactElement {
  const t = useMessages(shell)
  if (state === undefined) return <span aria-hidden="true" className="size-3.5 shrink-0" />
  const { word, mark } = STATE_SIGNS[state]
  return (
    <svg
      viewBox="0 0 14 14"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the inline SVG is the image
      role="img"
      aria-label={t(word)}
      data-state-sign={state}
      className="size-3.5 shrink-0 self-center"
    >
      {mark}
    </svg>
  )
}

/** The sign's column of a list with a sign button: wide enough on touch that 44 px miss the title. */
const ACT_SLOT = 'flex size-3.5 shrink-0 justify-center self-center pointer-coarse:w-7'

/**
 * A row's sign as a button, a sibling of the link that lies over the room the link keeps for the
 * sign: a link cannot hold a button, and a press must not follow the row.
 */
function SignAct({
  act,
  titleId,
  under,
  said,
}: {
  act: NonNullable<RailListRow['signAct']>
  titleId: string
  under: boolean
  /** The row has a second line, so its sign stands at the top and not in the middle. */
  said: boolean
}): ReactElement {
  const id = useId()
  const Icon = act.icon
  return (
    <button
      type="button"
      tabIndex={-1}
      id={id}
      aria-label={act.label}
      aria-labelledby={`${id} ${titleId}`}
      data-slot="shell-rail-list-sign-act"
      onClick={act.onPress}
      className={cn(
        'absolute z-1 flex size-6 items-center justify-center rounded-ctrl text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-ring pointer-coarse:top-0 pointer-coarse:size-11',
        under ? 'start-3.75 pointer-coarse:start-2.5' : 'start-1.25 pointer-coarse:start-0',
        said ? 'top-1 pointer-coarse:items-start pointer-coarse:pt-2.25' : 'top-0.5',
      )}
    >
      <Icon className="size-3.5" aria-hidden />
    </button>
  )
}

/** The delay of a row's facts, on hover and on keyboard focus. */
export const FACTS_DELAY = 400

/** The pairs under a fact's title and line. */
function FactPairs({ pairs }: { pairs: NonNullable<RailListFacts['pairs']> }): ReactElement {
  const format = useFormat()
  return (
    <>
      {pairs.slice(0, 4).map(({ label, value }) => (
        <span key={label} className="flex justify-between gap-3">
          <span className="text-muted-foreground">{label}</span>
          <span className="tabular-nums">
            {typeof value === 'number' ? format.number(value) : value}
          </span>
        </span>
      ))}
    </>
  )
}

/** The first lines of a row's menu: what a finger, which has no hover, reads. */
function MenuFacts({ facts }: { facts: RailListFacts }): ReactElement {
  return (
    <div
      data-slot="shell-rail-list-facts"
      className="mb-1 flex max-w-72 flex-col gap-0.5 border-b border-border px-2 pt-1 pb-1.5 text-xs"
    >
      <span className="font-medium">{facts.title}</span>
      {facts.line !== undefined && <span className="text-muted-foreground">{facts.line}</span>}
      {facts.pairs !== undefined && <FactPairs pairs={facts.pairs} />}
    </div>
  )
}

/**
 * A row's link, with its facts beside it in a list that has any. Every link of such a list is
 * wrapped, so facts that arrive on one row do not remount it.
 */
function Tipped({
  tipped,
  facts,
  children,
}: {
  tipped: boolean
  facts: RailListFacts | undefined
  children: ReactElement
}): ReactElement {
  if (!tipped) return children
  return (
    <RichTooltip
      title={facts?.title ?? ''}
      {...(facts?.line !== undefined && { description: facts.line })}
      {...(facts?.pairs !== undefined &&
        facts.pairs.length > 0 && { body: <FactPairs pairs={facts.pairs} /> })}
      disabled={facts === undefined}
      delay={FACTS_DELAY}
      focusDelay={FACTS_DELAY}
      side="right"
    >
      {children}
    </RichTooltip>
  )
}

/** What a head's two signs say after its name: `new, 2 at work`. */
function headWords(head: RailListHead, text: Translate<typeof shell>, format: Format): string[] {
  const { sign, work = 0 } = head
  return [
    ...(sign === undefined ? [] : [signWord(sign, text)]),
    ...(work > 0 ? [`${format.number(work)} ${signWord('work', text)}`] : []),
  ]
}

const HEAD_KEY = (group: RailListGroup): string => group.id
const ROW_KEY = (group: RailListGroup, row: RailListRow): string => `${group.id}/${row.id}`

/** The one row Tab reaches: the last focused, else the page on screen, else the first. */
function tabStop(
  groups: readonly RailListGroup[],
  focused: string | undefined,
): string | undefined {
  const rows = groups.flatMap((group) => [
    ...(group.head ? [{ key: HEAD_KEY(group), current: group.head.current }] : []),
    ...(group.rows ?? []).map((row) => ({ key: ROW_KEY(group, row), current: row.current })),
  ])
  const held = rows.find((row) => row.key === focused) ?? rows.find((row) => row.current === true)
  return (held ?? rows[0])?.key
}

/** Arrow keys within the list. Keys from a menu drawn inside it are the menu's. */
function moveFocus(event: KeyboardEvent<HTMLElement>): void {
  const target = event.target as HTMLElement
  const item = target.closest<HTMLElement>('[data-rail-list-item]')
  if (item === null || event.altKey || event.ctrlKey || event.metaKey) return
  const link = item.querySelector<HTMLElement>('a')
  if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    const rtl = getComputedStyle(item).direction === 'rtl'
    const forward = (event.key === 'ArrowRight') !== rtl
    // The link, its "...", then a head's number and plus.
    const controls = [...item.querySelectorAll<HTMLElement>('a, button')]
    const next = controls[controls.indexOf(target) + (forward ? 1 : -1)]
    if (next === undefined) return
    event.preventDefault()
    next.focus()
    return
  }
  const links = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-rail-list-item] a')]
  const at = link === null ? -1 : links.indexOf(link)
  const to = {
    ArrowUp: at - 1,
    ArrowDown: at + 1,
    Home: 0,
    End: links.length - 1,
  }[event.key]
  if (to === undefined || at < 0) return
  event.preventDefault()
  links[Math.min(links.length - 1, Math.max(0, to))]?.focus()
}

/** "..." opens the row's own context menu under itself. */
function openMenu(event: MouseEvent<HTMLButtonElement>): void {
  const button = event.currentTarget
  const at = button.getBoundingClientRect()
  button.dispatchEvent(
    new window.MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: at.left,
      clientY: at.bottom,
    }),
  )
}

/** A head's number or plus: a control of its own at the end of the row. */
function Act({
  name,
  onPress,
  children,
}: {
  name: string
  onPress: () => void
  children: ReactNode
}): ReactElement {
  return (
    <button
      type="button"
      tabIndex={-1}
      aria-label={name}
      onClick={onPress}
      className="flex h-6 min-w-6 shrink-0 items-center justify-center self-center rounded-ctrl px-1 text-xs text-muted-foreground tabular-nums outline-none hover:bg-accent hover:text-foreground focus-ring pointer-coarse:h-9 pointer-coarse:min-w-9 touch-tablet:h-11 touch-tablet:min-w-11"
    >
      {children}
    </button>
  )
}

type DropTargetProps = { ref: (element: HTMLElement | null) => void; over: boolean }

/** Registers an element as a drop target of the port while it has data, and says when a drag is over it. */
function useDropTarget(port: DragLike | undefined, data: DragData | undefined): DropTargetProps {
  const [element, setElement] = useState<HTMLElement | null>(null)
  const [over, setOver] = useState(false)
  // By value: an app writes `drop` inline, and a new object must not register the row again mid-drag.
  const key = data === undefined ? undefined : JSON.stringify(data)
  useEffect(() => {
    if (port === undefined || element === null || key === undefined) return undefined
    const off = port.target({
      element,
      data: JSON.parse(key) as DragData,
      onHover: (edge) => setOver(edge !== null),
    })
    return () => {
      off()
      setOver(false)
    }
  }, [port, element, key])
  return { ref: setElement, over }
}

/**
 * The one watch of a drawn list: a drag that ends on one of its own rows calls `onDrop`. `list`
 * tells this drawing's targets from another's (the open rail and the popover hold the same rows).
 */
function useDropWatch(block: ListBlock, list: string): void {
  const port = block.drop?.port
  const latest = useRef(block.drop?.onDrop)
  useEffect(() => {
    latest.current = block.drop?.onDrop
  })
  useEffect(
    () =>
      port?.watch({
        onDrop: ({ source, target }) => {
          if (target?.['list'] === list) latest.current?.(source, String(target['row']))
        },
      }),
    [port, list],
  )
}

/** A row with its link, its menu and its "...". */
function Item({
  name,
  actions,
  facts,
  className,
  tight = false,
  acts,
  target,
  onFocus,
  children,
}: {
  /** What a drag may land on: the row without its head's acts. */
  target?: DropTargetProps | undefined
  facts: RailListFacts | undefined
  /** A 28 px row: "..." sits closer to its top. */
  tight?: boolean
  /** A head's number and plus. */
  acts?: ReactNode
  onFocus: () => void
  /** The row's name, for "Actions for <name>". */
  name: string
  actions: readonly MenuEntry[] | undefined
  className: string
  children: ReactNode
}): ReactElement {
  const t = useMessages(common)
  const standard = useStandardActions()
  const locale = useLocale()
  const own = actions ?? []
  // A standard line the row already has (by id or by its words) is not added.
  const has = (line: MenuEntry): boolean =>
    own.some(
      (act) => act.id === line.id || readLabel(act.label, locale) === readLabel(line.label, locale),
    )
  return (
    <ObjectMenu
      enabled
      chunk={cardMenuChunk}
      {...(facts !== undefined && { lead: <MenuFacts facts={facts} /> })}
      groups={({ host }) => [
        own,
        standard(elementTarget(host.querySelector('a'))).filter((line) => !has(line)),
      ]}
    >
      {(menu) => (
        <div
          {...menu}
          // Focus on the link or its "..." marks the row Tab returns to.
          onFocus={onFocus}
          data-rail-list-item=""
          className={cn(
            'group/item relative flex rounded-ctrl hover:bg-accent has-aria-[current=page]:bg-selected data-open:bg-accent',
            className,
          )}
        >
          <div
            ref={target?.ref}
            {...(target?.over === true && { 'data-drop-over': '' })}
            className="relative flex min-w-0 flex-1 rounded-ctrl data-drop-over:bg-accent data-drop-over:ring-1 data-drop-over:ring-brand data-drop-over:ring-inset"
          >
            {children}
            <button
              type="button"
              tabIndex={-1}
              aria-haspopup="menu"
              aria-label={t('common.actionsFor', name)}
              onClick={openMenu}
              className={cn(
                'absolute end-1 top-1 flex size-6 items-center justify-center rounded-ctrl text-muted-foreground opacity-0 outline-none group-focus-within/item:opacity-100 group-hover/item:opacity-100 group-data-open/item:opacity-100 pointer-coarse:size-9 pointer-coarse:opacity-100 touch-tablet:size-11 touch-tablet:top-0 hover:text-foreground focus-ring',
                tight && 'top-0.5 pointer-coarse:top-1',
              )}
            >
              <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
                <circle cx="3" cy="8" r="1.3" />
                <circle cx="8" cy="8" r="1.3" />
                <circle cx="13" cy="8" r="1.3" />
              </svg>
            </button>
          </div>
          {acts}
        </div>
      )}
    </ObjectMenu>
  )
}

/** The end of a row that "..." lies over: hidden under it, or kept clear of it on touch. */
const END =
  // Hidden by opacity, so its words stay in the link's name.
  'flex min-w-6 shrink-0 items-center justify-end gap-1.5 text-xs pointer-fine:group-focus-within/item:opacity-0 pointer-fine:group-hover/item:opacity-0 pointer-fine:group-data-open/item:opacity-0 pointer-coarse:me-9 touch-tablet:me-10'

const LINK =
  'flex w-full min-w-0 rounded-ctrl text-sm outline-none focus-ring focus-visible:-outline-offset-2'

type LinkState = { stop: boolean; onFocus: () => void; onFollow: (() => void) | undefined }

/** A head's number and plus. A press closes the collapsed rail's popover, as a followed link does. */
function HeadActs({
  count,
  add,
  onFollow,
}: {
  count: RailListHead['count']
  add: RailListAct | undefined
  onFollow: (() => void) | undefined
}): ReactElement {
  const format = useFormat()
  const press = (act: RailListAct) => (): void => {
    act.onPress()
    onFollow?.()
  }
  return (
    <>
      {count !== undefined && count.value > 0 && (
        <Act name={`${format.number(count.value)} ${count.label}`} onPress={press(count)}>
          {format.number(count.value)}
        </Act>
      )}
      {add !== undefined && (
        <Act name={add.label} onPress={press(add)}>
          <svg viewBox="0 0 16 16" className="size-3.5" fill="none" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </Act>
      )}
    </>
  )
}

function HeadRow({
  head,
  tipped,
  stop,
  onFocus,
  onFollow,
}: { head: RailListHead; tipped: boolean } & LinkState) {
  const t = useMessages(shell)
  const format = useFormat()
  const { name, sign, work = 0 } = head
  const said = headWords(head, t, format).join(', ')
  return (
    <Item
      name={name}
      actions={head.actions}
      facts={head.facts}
      acts={<HeadActs count={head.count} add={head.add} onFollow={onFollow} />}
      onFocus={onFocus}
      tight
      className="h-7 pointer-coarse:h-11"
    >
      <Tipped tipped={tipped} facts={head.facts}>
        <AppLink
          href={head.href}
          tabIndex={stop ? 0 : -1}
          {...(onFollow !== undefined && { onClick: onFollow })}
          {...(head.current === true && { 'aria-current': 'page' as const })}
          {...(said !== '' && { 'aria-label': `${name}, ${said}` })}
          data-slot="shell-rail-list-head"
          className={cn(LINK, 'items-center gap-2 px-2.5 text-foreground')}
        >
          <span className="min-w-0 flex-1 truncate">{name}</span>
          <span aria-hidden="true" className={cn(END, 'min-w-8 text-faint tabular-nums')}>
            {sign !== undefined && (
              <span data-sign={sign} className={cn('size-2 rounded-full', SIGN_FILL[sign])} />
            )}
            {work > 0 && (
              <span data-sign="work" className="flex items-center gap-1.5">
                <span className={cn('size-2 rounded-full', SIGN_FILL.work)} />
                {format.number(work)}
              </span>
            )}
          </span>
        </AppLink>
      </Tipped>
    </Item>
  )
}

function Row({
  row,
  under,
  signed,
  acted,
  tipped,
  stop,
  onFocus,
  onFollow,
  port,
  list,
  block,
}: {
  row: RailListRow
  under: boolean
  signed: boolean
  /** A row of the list makes its sign a button. */
  acted: boolean
  tipped: boolean
  port: DragLike | undefined
  list: string
  block: string
} & LinkState) {
  const dense = row.say === undefined
  const target = useDropTarget(
    port,
    row.drop === undefined ? undefined : { ...row.drop, list, block, row: row.id },
  )
  const Glyph = row.icon
  const Mark = row.mark?.icon
  const titleId = useId()
  const t = useMessages(shell)
  const press = row.signAct
  return (
    <Item
      name={row.title}
      actions={row.actions}
      facts={row.facts}
      tight={dense}
      target={target}
      onFocus={onFocus}
      className={cn(
        under && 'before:absolute before:inset-y-1 before:start-3 before:w-px before:bg-border',
      )}
    >
      {press !== undefined && <SignAct act={press} titleId={titleId} under={under} said={!dense} />}
      <Tipped tipped={tipped} facts={row.facts}>
        <AppLink
          href={row.href}
          tabIndex={stop ? 0 : -1}
          {...(onFollow !== undefined && { onClick: onFollow })}
          {...(row.current === true && { 'aria-current': 'page' as const })}
          data-slot="shell-rail-list-row"
          className={cn(
            LINK,
            'flex-col pe-2.5 touch-tablet:min-h-11',
            dense ? 'min-h-7 justify-center py-1 pointer-coarse:min-h-11' : 'py-1.5',
            under ? 'ps-5' : 'ps-2.5',
          )}
        >
          <span className="flex w-full items-baseline gap-1.5">
            {press !== undefined ? (
              // The button covers this room; the link still says the state.
              <span className={ACT_SLOT}>
                {row.state !== undefined && (
                  <span className="sr-only">{t(STATE_SIGNS[row.state].word)}</span>
                )}
              </span>
            ) : acted ? (
              <span className={ACT_SLOT}>
                <StateSign state={row.state} />
              </span>
            ) : (
              signed && <StateSign state={row.state} />
            )}
            {Glyph !== undefined && (
              <Glyph className="size-3.5 shrink-0 self-center text-muted-foreground" aria-hidden />
            )}
            <span
              id={titleId}
              className={cn(
                'min-w-0 flex-1 truncate text-foreground',
                row.fresh === true && 'font-semibold',
              )}
            >
              {row.title}
            </span>
            {/* Drawn empty too: it is the room "..." lies over, never the title. */}
            <span className={cn(END, row.asks === true ? 'text-brand' : 'text-faint')}>
              {row.end}
              {Mark !== undefined && (
                <span
                  // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the glyph is the image
                  role="img"
                  aria-label={row.mark?.label}
                  data-slot="shell-rail-list-mark"
                  className="flex self-center"
                >
                  <Mark className="size-3.5" aria-hidden />
                </span>
              )}
            </span>
          </span>
          {row.say !== undefined && (
            <span
              className={cn(
                'w-full truncate text-xs leading-4 text-faint pointer-coarse:pe-9 touch-tablet:pe-10',
                // Under the title: past the sign and the glyph, where the row has them.
                signed && Glyph !== undefined ? 'ps-10' : (signed || Glyph !== undefined) && 'ps-5',
                acted && (Glyph !== undefined ? 'pointer-coarse:ps-13.5' : 'pointer-coarse:ps-8.5'),
              )}
            >
              {row.say}
            </span>
          )}
        </AppLink>
      </Tipped>
    </Item>
  )
}

export function RailList({
  block,
  onFollow,
}: {
  block: ListBlock
  /** A followed link: the popover closes. */
  onFollow?: () => void
}): ReactElement {
  const labelId = useId()
  const list = useId()
  useDropWatch(block, list)
  const [focused, setFocused] = useState<string>()
  const stop = tabStop(block.groups, focused)
  const rows = block.groups.flatMap((group) => group.rows ?? [])
  const acted = rows.some((row) => row.signAct !== undefined)
  const signed = acted || rows.some((row) => row.state !== undefined)
  const tipped =
    rows.some((row) => row.facts !== undefined) ||
    block.groups.some((group) => group.head?.facts !== undefined)
  const state = (key: string): LinkState => ({
    stop: key === stop,
    onFocus: () => setFocused(key),
    onFollow,
  })
  return (
    <div data-slot="shell-rail-list" className="flex flex-col gap-px">
      <div className="flex h-7 pointer-coarse:h-11 items-center justify-between gap-2 px-2.5">
        <h2
          id={labelId}
          className="min-w-0 truncate text-micro font-medium tracking-wide text-faint uppercase"
        >
          {block.label}
        </h2>
        {block.more !== undefined && (
          <AppLink
            href={block.more.href}
            {...(onFollow !== undefined && { onClick: onFollow })}
            data-slot="shell-rail-list-more"
            className="relative shrink-0 -m-1.5 rounded-chip p-1.5 text-xs text-faint outline-none hover:text-foreground focus-ring pointer-coarse:-m-3.5 pointer-coarse:p-3.5 pointer-coarse:-me-2 pointer-coarse:min-w-11 pointer-coarse:pe-2 pointer-coarse:text-end"
          >
            {block.more.label}
          </AppLink>
        )}
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the rows' links are the interactive elements; this only moves focus between them */}
      <ul aria-labelledby={labelId} className="flex flex-col gap-px" onKeyDown={moveFocus}>
        {block.groups.map((group) => (
          <li key={group.id} className="flex flex-col gap-px">
            {group.head !== undefined && (
              <HeadRow head={group.head} tipped={tipped} {...state(HEAD_KEY(group))} />
            )}
            {group.rows !== undefined && group.rows.length > 0 && (
              <ul
                {...(group.head !== undefined && { 'aria-label': group.head.name })}
                className="flex flex-col gap-px"
              >
                {group.rows.map((row) => (
                  <li key={row.id}>
                    <Row
                      row={row}
                      under={group.head !== undefined}
                      signed={signed}
                      acted={acted}
                      tipped={tipped}
                      port={block.drop?.port}
                      list={list}
                      block={block.id}
                      {...state(ROW_KEY(group, row))}
                    />
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
