import type { ReactElement } from 'react'
import { LIST_POPUP } from '../../core/list-popup'
import { useMessages } from '../../core/messages/use-messages'
import { common } from '../../core/messages/common'
import { table } from '../../core/messages/table'
import { Checkbox } from '../../ui/checkbox'
import type { SelectionApi } from '../core/selection'

/** The tick of a board or gallery card: the same selection the table's tick column writes. */
export function CardTick<T>({
  selection,
  id,
  title,
  className,
}: {
  selection: SelectionApi<T>
  id: string
  title: string
  className?: string
}): ReactElement {
  const t = useMessages(table, common)
  return (
    <Checkbox
      data-slot="table-card-tick"
      aria-label={t('common.selectNamed', title)}
      checked={selection.isSelected(id)}
      onCheckedChange={() => selection.toggle(id)}
      {...(className !== undefined && { className })}
    />
  )
}

/**
 * A click that lands on a control or a definition's panel inside a card belongs to it, never to
 * the card.
 */
export const INTERACTIVE_IN_CARD = `a, button, input, select, textarea, [role="checkbox"], [role="menuitem"], [role="combobox"], [data-info-panel], ${LIST_POPUP}`
