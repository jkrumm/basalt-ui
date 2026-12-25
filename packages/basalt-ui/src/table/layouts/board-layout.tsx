/**
 * The board layout (docs/v3/concepts/data-table.md section 3, Layouts): `Board` from `./cards` over
 * the table's rows, one column per option of the axis: a `c.select` column, or a `c.status` column
 * with `board: true`. A card is a `KanbanCard` built from the row's card face; on a `select` axis its
 * menu moves it (the keyboard path), opens the record and ticks it.
 *
 * Law:
 * - A move between columns shows at once and calls the select's `commit(row, option)`; a commit that
 *   rejects or throws puts the card back and says so, so `commit` returns its promise. The card keeps
 *   the dropped place until the data agrees with the move or replaces the row.
 * - A move inside one column changes nothing: the order is the table's sort.
 * - A `status` axis is read-only: `Board move="static"`, so no drag and no move in a menu. A record
 *   with an address is a card that is its link; a plain click opens it as the table declares (a
 *   `detail` or `onRowActivate`), a modified click follows the link.
 * - The axis is the view's grouping when it names one (`boardAxis`); with two or more axes a Group by
 *   switch writes the grouping, so the table groups by the same column.
 */
import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import type { ComponentProps, MouseEvent, ReactElement } from 'react'
import { Board } from '../../cards/board'
import { RecordAddress } from '../../core/record-address'
import { bindActions } from '../../core/standard-actions'
import { KanbanCard } from '../../cards/kanban-card'
import type { CardChip, Move } from '../../cards/contract'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { table } from '../../core/messages/table'
import type { DragLike, TableVirtualLike } from '../../core/ports'
import { Segmented } from '../../ui/segmented'
import type { ModelRow, TableModel } from '../use-data-table'
import { CardTick, INTERACTIVE_IN_CARD } from './card-tick'
import { boardAxis, boardLanes, addressOf, cardFace, laneTotal, totalColumn } from './model'
import type { FaceValue, Pending } from './model'

/**
 * The px of one board card in a windowed column: a title of up to three lines (a coarse pointer's
 * 44 px menu is shorter), two meta lines and one row of chips. Measured by cards-kanban.browser.test.ts.
 */
export const BOARD_CARD_PX = 150

type Item<T> = { id: string; title: string; row: ModelRow<T> }

/** The card's figure with the column it reads, so a bare amount is never unnamed: `Revenue 28,557.00 USD`. */
const named = <T,>(value: FaceValue<T> | undefined): string | undefined =>
  value === undefined
    ? undefined
    : `${value.spec.unit === undefined ? value.label : value.label.replace(` (${value.spec.unit})`, '')} ${value.text}`

/**
 * A move in flight. `token` names the move, so an older move of the same card settling never
 * overwrites a newer one; `row` is the row object the drop saw, so a refresh that touched the row
 * ends the override; `done` once its commit resolved.
 */
type Flight<T> = Pending & { token: number; id: string; axis: string; row: T; done: boolean }

/** A flight's key: the axis and the card, so a card in flight on two axes keeps both drops. */
const flightKey = (axis: string, id: string): string => JSON.stringify([axis, id])

async function settle(run: () => unknown): Promise<boolean> {
  try {
    await run()
    return true
  } catch {
    return false
  }
}

export function BoardLayout<T>({
  model,
  drag,
  virtual,
}: {
  model: TableModel<T>
  drag: DragLike | undefined
  virtual: TableVirtualLike | undefined
}): ReactElement | null {
  const t = useMessages(table, common)
  const [flights, setFlights] = useState<ReadonlyMap<string, Flight<T>>>(new Map())
  const tokens = useRef(0)
  // The newest move per card and axis: only its own settle may speak or move the card.
  const newest = useRef(new Map<string, number>())
  const [said, setSaid] = useState('')
  const axis = boardAxis(model)
  const spec = model.specs.find((s) => s.id === axis)
  const valueOf = (row: ModelRow<T>): string => {
    const raw = spec?.value(row.original)
    return raw === null || raw === undefined ? '' : String(raw)
  }
  const byId = new Map(model.rows.map((row) => [row.id, row]))
  // A move ends once the data agrees with it, or once a committed move meets a row the data replaced
  // (a refresh that refused it, another writer): from then the data, never the drop, places the card.
  const landed = (f: Flight<T>): boolean => {
    const row = byId.get(f.id)
    if (row === undefined || valueOf(row) === f.to) return true
    return f.done && row.original !== f.row
  }
  // A flight belongs to the axis it was dropped on: only that axis reads its option or sees it land,
  // so a drop on another axis keeps it.
  const kept = new Map([...flights].filter(([, f]) => f.axis !== axis || !landed(f)))
  const pending = new Map(
    [...kept.values()].filter((f) => f.axis === axis).map((f) => [f.id, f] as const),
  )
  if (axis === undefined || spec === undefined) return null
  // Without an edit the axis is read-only: something else owns the state, so no card moves.
  const edit = spec.edit
  const lanes = boardLanes(model, axis, pending)
  const total = totalColumn(model)
  const items = Object.fromEntries(
    lanes.map((lane) => [
      lane.id,
      lane.rows.map((row): Item<T> => ({
        id: row.id,
        title: cardFace(model, row.original, axis).title,
        row,
      })),
    ]),
  ) as Record<string, readonly Item<T>[]>

  const onMove = (move: Move<string>): void => {
    if (edit === undefined || move.from === move.to) return
    const row = byId.get(move.id)
    if (row === undefined) return
    const title = cardFace(model, row.original, axis).title
    const token = (tokens.current += 1)
    const key = flightKey(axis, move.id)
    newest.current.set(key, token)
    // A live region speaks only a change: the last failure's words go first, so the same ones can return.
    flushSync(() => setSaid(''))
    const flight = { to: move.to, index: move.index, token, id: move.id, axis, row: row.original }
    setFlights(new Map(kept).set(key, { ...flight, done: false }))
    const land = async (): Promise<void> => {
      const ok = await settle(() => edit.commit(row.original, move.to))
      setFlights((prev) => {
        // A newer move of this card owns the entry now: this one settles nothing.
        if (prev.get(key)?.token !== token) return prev
        const next = new Map(prev)
        if (ok) next.set(key, { ...flight, done: true })
        else next.delete(key)
        return next
      })
      if (!ok && newest.current.get(key) === token) setSaid(t('table.boardFailed', title))
    }
    void land()
  }

  const open = (id: string) => (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest(INTERACTIVE_IN_CARD) !== null) return
    model.activate(id)
  }
  // A linked card's overlay anchor takes every click. Where the table declares an activation, a plain
  // one runs it (before the router sees the anchor); a modified one stays the link's.
  const openLinked = (id: string) => (event: MouseEvent<HTMLElement>) => {
    const { kind } = model.activation
    if (kind === 'auto' || kind === 'none' || event.button !== 0) return
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if ((event.target as Element).closest('[data-slot="kanban-target"]') === null) return
    event.preventDefault()
    model.activate(id)
  }
  const selection = model.selection

  const card = (item: Item<T>, move: ComponentProps<typeof KanbanCard<string>>['move']) => {
    const face = cardFace(model, item.row.original, axis)
    const lines = [face.subtitle?.text, named(face.value)].filter(
      (line): line is string => line !== undefined && line !== '',
    )
    const chips = face.badges.map((b): CardChip => ({ label: b.text }))
    const ticked = selection?.isSelected(item.id) === true
    const { href } = addressOf(model, item.row.original)
    // A read-only card with an address is its link; a movable one stays draggable, with none.
    const linked = move === 'static' && href !== undefined
    return (
      // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- the card's link or its menu's Open is the keyboard path; a click on the face is the pointer shortcut
      <div
        data-slot="table-board-card"
        {...(model.activation.kind !== 'none' && { 'data-activatable': '' })}
        data-selected={ticked ? '' : undefined}
        className="relative h-full rounded-inset data-selected:ring-2 data-selected:ring-brand"
        onClick={open(item.id)}
        {...(linked && { onClickCapture: openLinked(item.id) })}
      >
        {!linked && <RecordAddress href={href} name={face.title} />}
        <KanbanCard
          id={item.id}
          title={face.title}
          {...(linked && { href })}
          {...(lines.length > 0 && {
            meta: lines.slice(0, 2) as [string] | [string, string],
          })}
          {...(chips.length > 0 && { chips: chips as [CardChip] })}
          contextMenu={model.contextMenu}
          menu={[
            ...bindActions(model.rowActions, item.row.original),
            // A linked card is its own Open, in the right-click menu too.
            ...(linked || model.activation.kind === 'none'
              ? []
              : [
                  { id: 'table:open', label: t('common.open'), run: () => model.activate(item.id) },
                ]),
            ...(selection === undefined
              ? []
              : [
                  {
                    id: 'table:select',
                    label: ticked ? t('table.cardDeselect') : t('table.cardSelect'),
                    run: () => selection.toggle(item.id),
                  },
                ]),
          ]}
          move={move}
        />
        {selection !== undefined && (
          <span className="absolute end-3 bottom-2.5 z-1 inline-flex">
            <CardTick selection={selection} id={item.id} title={face.title} />
          </span>
        )}
      </div>
    )
  }

  return (
    <div data-slot="table-board" className="flex min-w-0 flex-col gap-2.5">
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5">
        {model.boardAxes.length > 1 && (
          <span className="inline-flex items-center gap-2">
            <span className="text-xs text-muted-foreground">{t('table.boardGroupBy')}</span>
            <Segmented
              aria-label={t('table.boardGroupBy')}
              size="sm"
              value={axis}
              onValueChange={(next) => model.setGroupBy(next)}
              options={model.boardAxes.map((id) => ({
                value: id,
                label: model.specs.find((s) => s.id === id)?.header ?? id,
              }))}
            />
          </span>
        )}
        {drag !== undefined && edit !== undefined && (
          <span data-slot="table-board-hint" className="px-2.5 text-xs text-muted-foreground">
            {t('table.boardHint', spec.header)}
          </span>
        )}
      </div>
      <Board
        label={model.label}
        columns={lanes.map((lane) => ({
          id: lane.id,
          label: lane.label,
          tone: spec.tone?.(lane.id),
          total: laneTotal(model, total, lane.rows),
        }))}
        items={items}
        virtual={virtual === undefined ? undefined : { list: virtual, cardHeight: BOARD_CARD_PX }}
        {...(edit === undefined
          ? { move: 'static' as const, card: (item: Item<T>) => card(item, 'static') }
          : { drag, onMove, card, sorted: true })}
      />
      <output className="sr-only" aria-live="polite">
        {said}
      </output>
    </div>
  )
}
