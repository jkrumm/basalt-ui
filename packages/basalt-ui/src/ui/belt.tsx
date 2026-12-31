import { cva } from 'class-variance-authority'
import { useRef, useState } from 'react'
import type { CSSProperties, FocusEvent, KeyboardEvent, ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { useFormat } from '../core/format'
import { AppLink } from '../core/link'
import type { LinkHref } from '../core/ports'
import { ChangeMark } from './change-mark'
import type { ChangeState } from './change-mark'
import { ContextMenu, ContextMenuContent, ContextMenuTrigger } from './context-menu'

/**
 * The `Belt` cva table: the box the well's layout is measured in. No axes.
 *
 * @example
 * beltVariants() // class string for a hand-built belt
 */
export const beltVariants = cva('@container w-full min-w-0')

/** Every `data-slot` this module renders, in export order. Read by the generator for `SLOTS`. */
export const beltParts = ['belt'] as const

export type BeltItem = {
  /** The change's id, shared with every other mark of it on the page. */
  id: string
  label: string
  /** Default `working`; `stuck` draws it amber. */
  state?: ChangeState | undefined
}

export type BeltStation = {
  id: string
  label: string
  /** One square each; the station's count is their number. */
  items: readonly BeltItem[]
  /** Draws a line around the station, to mark what holds the rest back now. Say why beside the belt. */
  outlined?: boolean | undefined
}

export type BeltPart = {
  id: string
  label: string
  value: number
  /** Where the legend entry leads, such as the list filtered to this part. */
  href?: LinkHref | undefined
}

/** A wider end of the belt: a count, and what it is made of as a split bar with its parts named. */
export type BeltEnd = {
  id: string
  /** The words beside the count ("queued", "shipped in 24 hours"). */
  label: string
  count: number
  /** One square each, as at a station. `count` stays the number shown, so it may be higher. */
  items?: readonly BeltItem[] | undefined
  parts?: readonly BeltPart[] | undefined
  /** As at a station: the end is what holds the rest back now. */
  outlined?: boolean | undefined
}

export type BeltProps = {
  /** Names the belt: "Changes on their way". */
  'aria-label': string
  start?: BeltEnd | undefined
  stations: readonly BeltStation[]
  end?: BeltEnd | undefined
  /** A press on a station or an end, by its id. */
  onStationPress?: ((station: string) => void) | undefined
  onItemPress?: ((item: string, station: string) => void) | undefined
  /** `MenuItem`s for a right click, long press or Shift+F10 on a station or an end. */
  stationMenu?: ((station: string) => ReactNode) | undefined
  /** `MenuItem`s for one square. */
  itemMenu?: ((item: string, station: string) => ReactNode) | undefined
  /** Layout only (`mt-2`). */
  className?: string | undefined
}

/** The split bar's shades and their legend's order, dark to light; the sixth part on repeats the last. */
const SHADES = [
  'bg-foreground',
  'bg-foreground/60',
  'bg-foreground/40',
  'bg-foreground/25',
  'bg-foreground/15',
] as const

// The notch and the point of the arrow, cut from the station's ground alone, so no ring or mark is clipped.
const CUT = {
  first: '[clip-path:polygon(0_0,calc(100%_-_10px)_0,100%_50%,calc(100%_-_10px)_100%,0_100%)]',
  middle:
    '[clip-path:polygon(0_0,calc(100%_-_10px)_0,100%_50%,calc(100%_-_10px)_100%,0_100%,10px_50%)]',
  last: '[clip-path:polygon(0_0,100%_0,100%_100%,0_100%,10px_50%)]',
  only: '',
} as const

type Place = keyof typeof CUT

// Under the `wide` size of its own box (a page under about 900 px) the arrows become tiles, and the two
// ends rows of their own. The ground is positioned first, so what follows it is `relative` to paint above.
const STATION =
  'group/station relative flex min-w-0 flex-col pointer-coarse:min-h-11 pt-3 pr-3 pb-3 @max-wide:ms-0 @max-wide:px-3 @max-wide:py-2'
const SHAPE = 'absolute @max-wide:rounded-ctrl @max-wide:[clip-path:none]'
const GROUND = 'bg-inset group-has-[[data-belt-station]:hover]/station:bg-selected'
// A linked legend entry takes its own press above the station's hit area, 44 px tall for a thumb.
const PART_LINK =
  'pointer-events-auto relative z-1 min-h-6 rounded-chip underline-offset-4 outline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-brand pointer-coarse:after:absolute pointer-coarse:after:inset-x-0 pointer-coarse:after:top-1/2 pointer-coarse:after:h-11 pointer-coarse:after:-translate-y-1/2'
// The whole station is the button's hit area; the squares sit above it.
const PRESS =
  'flex min-w-0 items-baseline gap-2 text-start text-sm whitespace-nowrap outline-offset-2 after:absolute after:inset-0 focus-visible:outline-2 focus-visible:outline-brand'

type Roving = { tabIndex: 0 | -1; 'data-belt-item': string }

function WithMenu({
  menu,
  children,
}: {
  menu: ReactNode
  children: ReactElement<Record<string, unknown>>
}): ReactElement {
  if (menu === undefined || menu === null || menu === false) return children
  return (
    <ContextMenu>
      <ContextMenuTrigger render={children} />
      <ContextMenuContent>{menu}</ContextMenuContent>
    </ContextMenu>
  )
}

type ShellProps = {
  id: string
  place: Place
  wide?: boolean
  outlined?: boolean
  menu: ReactNode
  press: (() => void) | undefined
  roving: Roving
  name: ReactNode
  nameClassName?: string | undefined
  children?: ReactNode
}

const shape = (place: Place): string =>
  cn(
    SHAPE,
    CUT[place],
    (place === 'first' || place === 'only') && 'rounded-s-ctrl',
    (place === 'last' || place === 'only') && 'rounded-e-ctrl',
  )

function Station({
  id,
  place,
  wide = false,
  outlined = false,
  menu,
  press,
  roving,
  name,
  nameClassName,
  children,
}: ShellProps): ReactElement {
  return (
    <div
      data-name="belt-station"
      data-station={id}
      data-outlined={outlined ? '' : undefined}
      className={cn(
        STATION,
        place === 'first' || place === 'only' ? 'ps-4' : '-ms-1.5 ps-6',
        wide && '@max-wide:col-span-full @max-wide:py-3',
      )}
    >
      {outlined && (
        // the line is the same shape under a smaller ground; a border would be cut off the arrow
        <>
          <span aria-hidden="true" className={cn(shape(place), 'inset-0 bg-foreground/60')} />
          <span aria-hidden="true" className={cn(shape(place), 'inset-0.5 bg-inset')} />
        </>
      )}
      <span
        aria-hidden="true"
        className={cn(shape(place), GROUND, outlined ? 'inset-0.5' : 'inset-0')}
      />
      <WithMenu menu={menu}>
        <button
          type="button"
          {...roving}
          data-belt-station=""
          className={cn(PRESS, nameClassName)}
          onClick={press}
        >
          <span className="relative flex min-w-0 items-baseline gap-2">{name}</span>
        </button>
      </WithMenu>
      {children}
    </div>
  )
}

type SplitProps = {
  parts: readonly BeltPart[]
  roving: (part: string) => Roving
}

function Split({ parts, roving }: SplitProps): ReactElement {
  const format = useFormat()
  return (
    <>
      <span aria-hidden="true" className="pointer-events-none relative mt-1 flex h-2 gap-0.5">
        {parts.map((part, i) =>
          part.value > 0 ? (
            <span
              key={part.id}
              data-part={part.id}
              style={{ '--part': part.value } as CSSProperties}
              className={cn(
                'min-w-[3px] grow-(--part) basis-0 rounded-[2px]',
                SHADES[Math.min(i, SHADES.length - 1)],
              )}
            />
          ) : null,
        )}
      </span>
      <span
        className={cn(
          'pointer-events-none relative mt-2 flex flex-wrap items-center gap-x-3 text-xs text-muted-foreground',
          // Wrapped rows of links sit 44 px apart for a thumb, so no two hit areas overlap.
          parts.some((part) => part.href !== undefined) && 'pointer-coarse:gap-y-5',
        )}
      >
        {parts.map((part, i) => {
          const content = (
            <>
              <span
                aria-hidden="true"
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  SHADES[Math.min(i, SHADES.length - 1)],
                )}
              />
              <span className="text-foreground tabular-nums">{format.number(part.value)}</span>
              {part.label}
            </>
          )
          if (part.href === undefined) {
            return (
              <span key={part.id} data-legend={part.id} className="inline-flex items-center gap-1">
                {content}
              </span>
            )
          }
          const { tabIndex, 'data-belt-item': key } = roving(part.id)
          return (
            // the installed link takes no data attribute, so its key sits on a box around it
            <span key={part.id} data-legend={part.id} data-belt-item={key} className="contents">
              <AppLink
                href={part.href}
                tabIndex={tabIndex}
                className={cn('inline-flex items-center gap-1', PART_LINK)}
              >
                {content}
              </AppLink>
            </span>
          )
        })}
      </span>
    </>
  )
}

type SquaresProps = {
  station: string
  items: readonly BeltItem[]
  roving: (item: string) => Roving
  onItemPress: BeltProps['onItemPress']
  itemMenu: BeltProps['itemMenu']
}

function Squares({
  station,
  items,
  roving,
  onItemPress,
  itemMenu,
}: SquaresProps): ReactElement | null {
  if (items.length === 0) return null
  return (
    <div className="relative mt-2 flex w-fit flex-wrap gap-(--basalt-hit-gap) [--basalt-hit-gap:4px] pointer-coarse:[--basalt-hit-gap:12px]">
      {items.map((item) => (
        <WithMenu key={item.id} menu={itemMenu?.(item.id, station)}>
          <ChangeMark
            {...roving(item.id)}
            change={item.id}
            label={item.label}
            state={item.state}
            onClick={onItemPress && (() => onItemPress(item.id, station))}
          />
        </WithMenu>
      ))}
    </div>
  )
}

/** The keys that move along the belt, and where each lands among `count` buttons. */
function step(key: string, at: number, count: number): number | undefined {
  if (key === 'ArrowRight' || key === 'ArrowDown') return Math.min(count - 1, at + 1)
  if (key === 'ArrowLeft' || key === 'ArrowUp') return Math.max(0, at - 1)
  if (key === 'Home') return 0
  if (key === 'End') return count - 1
  return undefined
}

/**
 * A way of stations, left to right: one well cut into arrows, each station with its name, its count
 * and one square per item (`ChangeMark`, so hovering one lights the same change elsewhere). The two
 * ends are wider, say what their count is made of (a part with an `href` links there) and hold squares
 * of their own. A station or an end can be `outlined`. A station and a square each take a press and a
 * menu; the belt is one tab stop, walked with the arrow keys, Home and End. Narrower than its `wide`
 * size the arrows become tiles and the ends rows.
 *
 * @useWhen items move through a fixed order of steps and the reader asks how many stand where, and which
 * @neverWhen the items are cards to move by hand (use Board), or only the counts matter (use Meter parts or Waffle)
 * @instead Meter, Waffle, Board
 * @example
 * <Belt
 *   aria-label="Changes on their way"
 *   start={{ id: 'queued', label: 'queued', count: 17, parts: [{ id: 'ready', label: 'can start', value: 3 }] }}
 *   stations={[{ id: 'building', label: 'Building', items: [{ id: '12646', label: 'A belt' }] }]}
 *   end={{ id: 'shipped', label: 'shipped in 24 hours', count: 59 }}
 *   onItemPress={open}
 * />
 */
export function Belt({
  'aria-label': label,
  start,
  stations,
  end,
  onStationPress,
  onItemPress,
  stationMenu,
  itemMenu,
  className,
}: BeltProps): ReactElement {
  const format = useFormat()
  const root = useRef<HTMLDivElement>(null)
  const [active, setActive] = useState<string | null>(null)
  const keysOf = (of: BeltStation | BeltEnd): string[] => [
    `s:${of.id}`,
    ...(of.items ?? []).map((i) => `i:${of.id}:${i.id}`),
    ...('parts' in of ? (of.parts ?? []) : [])
      .filter((part) => part.href !== undefined)
      .map((part) => `p:${of.id}:${part.id}`),
  ]
  const keys = [start, ...stations, end].flatMap((of) => (of ? keysOf(of) : []))
  const stop = active !== null && keys.includes(active) ? active : keys[0]
  const roving = (key: string): Roving => ({
    tabIndex: key === stop ? 0 : -1,
    'data-belt-item': key,
  })
  // a part's key sits on the box around its link, so the link is what takes the focus
  const buttons = (): HTMLElement[] =>
    [...(root.current?.querySelectorAll<HTMLElement>('[data-belt-item]') ?? [])].map(
      (el) => el.querySelector<HTMLElement>(':scope > a') ?? el,
    )
  const onKeyDown = (event: KeyboardEvent): void => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const all = buttons()
    const at = all.indexOf(event.target as HTMLElement)
    if (at < 0) return
    const next = step(event.key, at, all.length)
    if (next === undefined) return
    event.preventDefault()
    all[next]?.focus()
  }
  const onFocus = (event: FocusEvent<HTMLElement>): void => {
    const key = event.target.closest('[data-belt-item]')?.getAttribute('data-belt-item')
    if (key !== null && key !== undefined) setActive(key)
  }
  const last = (start ? 1 : 0) + stations.length + (end ? 1 : 0) - 1
  const placeOf = (i: number): Place => {
    if (last === 0) return 'only'
    if (i === 0) return 'first'
    return i === last ? 'last' : 'middle'
  }
  const columns = [
    start ? 'minmax(0,2.9fr)' : '',
    stations.length > 0 ? `repeat(${stations.length},minmax(0,1fr))` : '',
    end ? 'minmax(0,2.35fr)' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const endOf = (of: BeltEnd, i: number): ReactElement => (
    <Station
      key={of.id}
      id={of.id}
      wide
      place={placeOf(i)}
      outlined={of.outlined === true}
      menu={stationMenu?.(of.id)}
      press={onStationPress && (() => onStationPress(of.id))}
      roving={roving(`s:${of.id}`)}
      nameClassName="text-muted-foreground"
      name={
        <>
          <span className="text-lg font-semibold text-foreground tabular-nums">
            {format.number(of.count)}
          </span>
          <span className="truncate">{of.label}</span>
        </>
      }
    >
      <Squares
        station={of.id}
        items={of.items ?? []}
        roving={(item) => roving(`i:${of.id}:${item}`)}
        onItemPress={onItemPress}
        itemMenu={itemMenu}
      />
      {of.parts !== undefined && (
        <Split parts={of.parts} roving={(part) => roving(`p:${of.id}:${part}`)} />
      )}
    </Station>
  )

  return (
    <div
      ref={root}
      role="toolbar"
      // the buttons hold the one tab stop; the toolbar itself is only focusable by script
      tabIndex={-1}
      aria-label={label}
      data-slot="belt"
      data-name="belt"
      className={cn(beltVariants(), className)}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
    >
      <div
        style={{ '--belt-columns': columns } as CSSProperties}
        className="grid grid-cols-(--belt-columns) @max-wide:grid-cols-6 @max-wide:gap-1 @max-regular:grid-cols-3"
      >
        {start !== undefined && endOf(start, 0)}
        {stations.map((station, i) => (
          <Station
            key={station.id}
            id={station.id}
            place={placeOf(i + (start ? 1 : 0))}
            outlined={station.outlined === true}
            menu={stationMenu?.(station.id)}
            press={onStationPress && (() => onStationPress(station.id))}
            roving={roving(`s:${station.id}`)}
            nameClassName="text-muted-foreground"
            name={
              <>
                <span className="truncate">{station.label}</span>
                {station.items.length > 0 && (
                  <span className="font-semibold text-foreground tabular-nums">
                    {format.number(station.items.length)}
                  </span>
                )}
              </>
            }
          >
            <Squares
              station={station.id}
              items={station.items}
              roving={(item) => roving(`i:${station.id}:${item}`)}
              onItemPress={onItemPress}
              itemMenu={itemMenu}
            />
          </Station>
        ))}
        {end !== undefined && endOf(end, last)}
      </div>
    </div>
  )
}
