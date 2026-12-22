/**
 * What a record's menu offers wherever the table draws it (a row, a gallery card): its actions,
 * then Open (the row's activation), Open in new tab and Copy link where its name is a link, and
 * Copy value for the cell that was hit. A record with no action and no declared activation keeps
 * the browser's menu.
 */
import type { Action } from '../../core/action'
import type { ContextHit } from '../../core/context-trigger'
import { useStandardActions } from '../../core/use-standard-actions'
import { recordUrl } from '../../core/record-address'
import { elementTarget } from '../../core/standard-actions'
import { isAbsent } from '../core/kinds-cells'
import { copiedText } from '../core/kinds-spec'
import type { KindSpec } from '../core/kinds-spec'
import type { ModelRow, TableModel } from '../use-data-table'

/** A cell or a gallery fact names its column, so a hit reads that column's value. */
const COLUMN = '[data-column]'

/**
 * The column under the hit. A gallery card's title stretches over the whole card, so a pointer is
 * matched against the columns' boxes first: a fact under it is the one that was meant.
 */
function columnAt(hit: ContextHit): Element | null {
  const { at } = hit
  const under =
    at === undefined
      ? undefined
      : [...hit.host.querySelectorAll(`dl > ${COLUMN}, span${COLUMN}`)].find((el) => {
          const box = el.getBoundingClientRect()
          return (
            box.width > 0 &&
            at.x >= box.left &&
            at.x <= box.right &&
            at.y >= box.top &&
            at.y <= box.bottom
          )
        })
  return under ?? hit.target.closest(COLUMN)
}

/** What Copy value takes from a cell: its value as text, and nothing for an absent one. */
function copyText<T>(spec: KindSpec<T>, row: T, model: TableModel<T>): string | undefined {
  if (spec.kind === 'actions' || (spec.absent ?? isAbsent)(spec.value(row))) return undefined
  return copiedText(spec, row, model.format, model.now, model.zone) || undefined
}

export function useRowMenu<T>(
  model: TableModel<T>,
  row: ModelRow<T>,
): { enabled: boolean; standard: (hit: ContextHit | null) => Action[] } {
  const standard = useStandardActions()
  const actions = model.rowMenu?.length ?? 0
  return {
    enabled:
      model.contextMenu &&
      (actions > 0 || model.activation.kind === 'row' || model.activation.kind === 'detail'),
    standard: (hit) => {
      const cell = hit === null ? null : columnAt(hit)
      const spec = model.specs.find((s) => s.id === cell?.getAttribute('data-column'))
      const value = spec === undefined ? undefined : copyText(spec, row.original, model)
      // The record's own address; a link in another cell is that cell's.
      // A card carries it in a hidden anchor; a row draws it as the link on the record's name.
      const url =
        recordUrl(hit?.host) ??
        elementTarget(hit?.host.querySelector('[data-record-name] a[href]') ?? null).url
      return standard({
        ...(model.activation.kind !== 'none' && { open: () => model.activate(row.id) }),
        url,
        value,
      })
    },
  }
}
