/**
 * The rail's `list` block, drawn: a heading with its link, then groups of a head row (name, sign,
 * number) over rows of one or two lines. One DOM for the open rail and the popover the collapsed
 * rail's icon opens.
 *
 * The whole list is one Tab stop: Up, Down, Home and End move over its rows, Right goes to a row's
 * "..." and Left back. Every row takes its menu on a right click, a long press, Shift+F10 and
 * "...": the row's own actions, then Open and Copy link. "..." asks for that same menu, so no popup
 * code is loaded before a reader wants one.
 *
 * Nothing moves when a sign changes: the sign's end of a row has a floor width, and "..." lies over
 * that end instead of taking room beside it.
 */
import { useId, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import { cardMenuChunk } from '../../core/card-menu-chunk'
import { cn } from '../../core/cn'
import { useFormat } from '../../core/format'
import type { Format } from '../../core/format'
import { AppLink } from '../../core/link'
import { common } from '../../core/messages/common'
import { shell } from '../../core/messages/shell'
import { useMessages } from '../../core/messages/use-messages'
import type { Translate } from '../../core/messages/use-messages'
import type { MenuEntry } from '../../core/action'
import { ObjectMenu } from '../../core/object-menu'
import { elementTarget } from '../../core/standard-actions'
import { useStandardActions } from '../../core/use-standard-actions'
import type { RailBlock, RailListGroup, RailListHead, RailListRow, RailListSign } from '../contract'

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
    const next = forward ? item.querySelector<HTMLElement>('button') : link
    if (next === null || next === target) return
    event.preventDefault()
    next.focus()
    return
  }
  const links = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-rail-list-item] > a')]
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

/** A row with its link, its menu and its "...". */
function Item({
  name,
  actions,
  className,
  onFocus,
  children,
}: {
  onFocus: () => void
  /** The row's name, for "Actions for <name>". */
  name: string
  actions: readonly MenuEntry[] | undefined
  className: string
  children: ReactNode
}): ReactElement {
  const t = useMessages(common)
  const standard = useStandardActions()
  return (
    <ObjectMenu
      enabled
      chunk={cardMenuChunk}
      groups={({ host }) => [actions ?? [], standard(elementTarget(host.querySelector('a')))]}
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
          {children}
          <button
            type="button"
            tabIndex={-1}
            aria-haspopup="menu"
            aria-label={t('common.actionsFor', name)}
            onClick={openMenu}
            className="absolute end-1 top-1 flex size-6 items-center justify-center rounded-ctrl text-muted-foreground opacity-0 outline-none group-focus-within/item:opacity-100 group-hover/item:opacity-100 group-data-open/item:opacity-100 pointer-coarse:size-9 pointer-coarse:opacity-100 touch-tablet:size-11 touch-tablet:top-0 hover:text-foreground focus-ring"
          >
            <svg viewBox="0 0 16 16" className="size-4" fill="currentColor" aria-hidden="true">
              <circle cx="3" cy="8" r="1.3" />
              <circle cx="8" cy="8" r="1.3" />
              <circle cx="13" cy="8" r="1.3" />
            </svg>
          </button>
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

function HeadRow({ head, stop, onFocus, onFollow }: { head: RailListHead } & LinkState) {
  const t = useMessages(shell)
  const format = useFormat()
  const { name, sign, work = 0 } = head
  const said = headWords(head, t, format).join(', ')
  return (
    <Item name={name} actions={head.actions} onFocus={onFocus} className="h-8 touch-tablet:h-11">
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
    </Item>
  )
}

function Row({
  row,
  under,
  stop,
  onFocus,
  onFollow,
}: { row: RailListRow; under: boolean } & LinkState) {
  return (
    <Item
      name={row.title}
      actions={row.actions}
      onFocus={onFocus}
      className={cn(
        under && 'before:absolute before:inset-y-1 before:start-3 before:w-px before:bg-border',
      )}
    >
      <AppLink
        href={row.href}
        tabIndex={stop ? 0 : -1}
        {...(onFollow !== undefined && { onClick: onFollow })}
        {...(row.current === true && { 'aria-current': 'page' as const })}
        data-slot="shell-rail-list-row"
        className={cn(
          LINK,
          'flex-col py-1.5 pe-2.5 touch-tablet:min-h-11',
          under ? 'ps-5' : 'ps-2.5',
        )}
      >
        <span className="flex w-full items-baseline gap-2">
          <span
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
          </span>
        </span>
        {row.say !== undefined && (
          <span className="w-full truncate text-xs leading-4 text-faint pointer-coarse:pe-9 touch-tablet:pe-10">
            {row.say}
          </span>
        )}
      </AppLink>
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
  const [focused, setFocused] = useState<string>()
  const stop = tabStop(block.groups, focused)
  const state = (key: string): LinkState => ({
    stop: key === stop,
    onFocus: () => setFocused(key),
    onFollow,
  })
  return (
    <div data-slot="shell-rail-list" className="flex flex-col gap-px">
      <div className="flex h-8 touch-tablet:h-11 items-center justify-between gap-2 px-2.5">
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
            className="relative shrink-0 -m-1.5 rounded-chip p-1.5 text-xs text-faint outline-none hover:text-foreground focus-ring pointer-coarse:-m-3.5 pointer-coarse:p-3.5"
          >
            {block.more.label}
          </AppLink>
        )}
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the rows' links are the interactive elements; this only moves focus between them */}
      <ul aria-labelledby={labelId} className="flex flex-col gap-px" onKeyDown={moveFocus}>
        {block.groups.map((group) => (
          <li key={group.id} className="flex flex-col gap-px">
            {group.head !== undefined && <HeadRow head={group.head} {...state(HEAD_KEY(group))} />}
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
