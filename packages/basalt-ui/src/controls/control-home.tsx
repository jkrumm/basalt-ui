/**
 * `ControlHome`: the one place that decides how a control looks. A control never takes a `variant`;
 * the home that hosts it does, so a page author cannot pick the wrong form.
 *
 * | home | presentation |
 * |-|-|
 * | `page-bar`, `section-header`, `view-mode` | `pill` |
 * | `card-header`, `tool`, `cell` | `inline` |
 * | `form-row`, `aside`, `sheet`, `side-panel`, `overlay`, `command`, `picker` | `row` |
 *
 * Four homes hold controls that are no filter, so they draw a plain box, not the group named
 * "Filters", and each control carries its own name: `command` (using one sends a request: a volume
 * released, a lamp switched), `view-mode` (a switch of how the same data is drawn), `cell` (the
 * control of one table or list row) and `picker` (a choice that is the page body's own content,
 * such as a grid of `ChoiceCard`).
 *
 * `tool` sits in a toolbar row, so it draws a `Toolbar` with one `ToolbarGroup`. A pill that a
 * fold moves into a popover draws the `row` form (`FoldedControls`): a pill inside a pill would nest
 * a portal, and a nested portal is not an outside click.
 */
import { Children, createContext, use } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { cn } from '../core/cn'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { SlotHomeContext } from '../core/slot-home'
import type { FoldingHome } from '../core/slot-home'
import { home as homeMessages } from '../core/messages/home'
import { Toolbar, ToolbarGroup } from '../ui/toolbar'
import type {
  ControlHome as HomeName,
  ControlHomeProps,
  ControlPresentation,
  HomePresentation,
} from './contract'
import { ControlPresentationContext } from './control-frame'

/** The presentation of every home. The contract's `HomePresentation` pins each entry. */
export const HOME_PRESENTATION = {
  'page-bar': 'pill',
  'section-header': 'pill',
  'view-mode': 'pill',
  'card-header': 'inline',
  cell: 'inline',
  picker: 'row',
  tool: 'inline',
  'form-row': 'row',
  aside: 'row',
  sheet: 'row',
  'side-panel': 'row',
  overlay: 'row',
  command: 'row',
} as const satisfies HomePresentation

/** Homes whose controls are no filter: a plain box with no group name, under its own `data-slot`. */
const PLAIN_SLOT: Partial<Record<HomeName, string>> = {
  command: 'control-command',
  'view-mode': 'control-view-mode',
  cell: 'control-cell',
  picker: 'control-picker',
}

/** Homes whose `filterSlot` draws the folding `FilterSet`. */
const FOLDING_HOMES: ReadonlySet<HomeName> = new Set<HomeName>(['page-bar', 'section-header'])

/** `true` inside `FoldedControls`: a home there keeps the row form whatever its own presentation. */
const FoldedContext = createContext(false)

/** The presentation a home gives its controls, outside any fold. */
export function presentationOf(home: HomeName): ControlPresentation {
  return HOME_PRESENTATION[home]
}

const FRAME: Record<ControlPresentation, string> = {
  pill: 'flex min-w-0 max-w-full flex-wrap items-center gap-2',
  inline: 'flex min-w-0 max-w-full flex-wrap items-center gap-1.5',
  row: 'flex w-full min-w-0 flex-col gap-4',
}

/** The `data-slot` of each presentation's frame. */
const SLOT: Record<ControlPresentation, string> = {
  pill: 'filter-pill',
  inline: 'filter-inline',
  row: 'filter-row',
}

/**
 * Hosts controls and gives them the presentation of its `home`. A `FilterSet` or a `filterSlot`
 * inside reads it; with no home around, a control is a `pill`. A home with nothing to draw renders
 * nothing, so an empty slot leaves no gap. A control that sends a request and holds no stored value
 * (an absolute volume sent on release) goes in `home="command"`: it is named by its own label, and
 * the app owns the shown value (the reported one, or the pick until the request answers). A view
 * switch inside your own toolbar goes in `home="view-mode"`, a per-row control in `home="cell"`
 * and a card picker in the page body in `home="picker"`.
 *
 * @useWhen you place controls in a surface that is not a slot of a composite (an aside, a sheet, a toolbar)
 * @neverWhen you want a different look for one control: the home decides the look, never a prop
 * @instead filterSlot, FilterSet
 *
 * @example
 * <ControlHome home="aside">{filterSlot([spec(overview.field.q, 'Search')]).render()}</ControlHome>
 */
export function ControlHome({ home, children }: ControlHomeProps): ReactElement | null {
  const t = useMessages(homeMessages, common)
  const folded = use(FoldedContext)
  if (Children.toArray(children).length === 0) return null
  const presentation = folded ? 'row' : presentationOf(home)
  const toolbar = home === 'tool' && !folded
  const plainSlot = PLAIN_SLOT[home]
  const slotHome = !folded && FOLDING_HOMES.has(home) ? (home as FoldingHome) : undefined
  const frame = cn('m-0 border-0 p-0 empty:hidden', FRAME[presentation])
  return (
    <ControlPresentationContext value={presentation}>
      <SlotHomeContext value={slotHome}>
        {plainSlot !== undefined ? (
          <div data-slot={plainSlot} data-home={home} className={frame}>
            {children}
          </div>
        ) : toolbar ? (
          <Toolbar
            aria-label={t('common.filters')}
            data-home={home}
            className="min-h-0 min-w-0 max-w-full empty:hidden"
          >
            <ToolbarGroup className="h-auto min-w-0 max-w-full flex-wrap gap-2 empty:hidden">
              {children}
            </ToolbarGroup>
          </Toolbar>
        ) : (
          <fieldset
            data-slot={SLOT[presentation]}
            data-home={home}
            aria-label={t('common.filters')}
            className={frame}
          >
            {children}
          </fieldset>
        )}
      </SlotHomeContext>
    </ControlPresentationContext>
  )
}

/**
 * The `row` form for controls a fold moves into a popover or a sheet. A `ControlHome` inside keeps
 * it, so a pill never renders nested in another pill's popup.
 *
 * @example
 * <PopoverContent aria-label="Filters"><FoldedControls>{slot.render()}</FoldedControls></PopoverContent>
 */
export function FoldedControls({ children }: { children?: ReactNode }): ReactElement {
  return (
    <FoldedContext value>
      <SlotHomeContext value={undefined}>
        <ControlPresentationContext value="row">{children}</ControlPresentationContext>
      </SlotHomeContext>
    </FoldedContext>
  )
}
