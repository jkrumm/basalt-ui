import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The picture viewer's strings (`ui/lightbox`); its close, previous and next buttons are `common.*`.
 *
 * - `lightbox.position`: the counter, "3 of 12", also `content/document-viewer`'s page field and page names;
 * - `lightbox.pictures`: the name of the thumbnail strip.
 */
export type LightboxMessages = Record<'lightbox.pictures', string> &
  Record<'lightbox.position', (f: Format, n: number, total: number) => string>

export const lightbox = {
  'lightbox.pictures': 'Pictures',
  'lightbox.position': (f, n, total) => `${f.number(n)} of ${f.number(total)}`,
} satisfies Partial<BasaltMessages>
