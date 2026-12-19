import type { ComponentType } from 'react'
import type { CardMenuPopupProps } from './card-menu-popup'

/**
 * The card menu's popup loader, apart from `objectMenuChunk` so only a card's graph reaches the
 * submenu and the quick rows. A test swaps `load` to delay the chunk.
 */
export const cardMenuChunk: {
  load: () => Promise<{ ObjectMenuPopup: ComponentType<CardMenuPopupProps> }>
} = {
  load: () =>
    import('./card-menu-popup').then((chunk) => ({ ObjectMenuPopup: chunk.CardMenuPopup })),
}
