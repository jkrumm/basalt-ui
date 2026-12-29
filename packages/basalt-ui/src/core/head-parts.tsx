/**
 * The parts of a head that cost more than the head: the definition glyph, the menu and the actions.
 * `StatCard`, `ChartCard` and `DataPanel` draw them directly; `CardBand` loads them through
 * `head-deferred`, so a head without them ships none.
 */
import type { ReactElement } from 'react'
import type { Action } from './action'
import { CardMenu } from './card-menu'
import { InfoGlyph, InfoText } from './info-hint'
import { common } from './messages/common'
import { useMessages } from './messages/use-messages'
import type { InfoEntry } from './phase'

export { HeadTool } from './head-tools'

export type HeadInfoProps = {
  title: string
  info: string | readonly InfoEntry[]
  className: string
}

export function HeadInfo({ title, info, className }: HeadInfoProps): ReactElement {
  return (
    <InfoGlyph title={title} className={className}>
      <InfoText info={info} />
    </InfoGlyph>
  )
}

export type HeadMenuProps = {
  title: string
  menu: readonly Action[]
  contextMenu: boolean
  standard: ((card: HTMLElement) => readonly Action[]) | undefined
}

export function HeadMenu({ title, menu, contextMenu, standard }: HeadMenuProps): ReactElement {
  const t = useMessages(common)
  return (
    <CardMenu
      menu={menu}
      label={t('common.actionsFor', title)}
      contextMenu={contextMenu}
      standard={standard}
    />
  )
}
