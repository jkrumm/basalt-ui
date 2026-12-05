import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The overlay primitives' strings: the accessible names Base UI would otherwise hardcode in English
 * (the toast region and the close controls). Keys keep their component prefix (`dialog.`, `sheet.`,
 * `toast.`); `messages.coverage.test.ts` maps those prefixes to this area.
 *
 * - `toast.viewport`: the name of the toast region;
 * - `toast.undo`: the label of a toast's Undo action;
 * - `toast.details`: the label of the disclosure that reveals a toast's detail lines.
 * - `lightbox.position`: the counter of a picture viewer, "3 of 12";
 * - `lightbox.pictures`: the name of its thumbnail strip.
 * The close buttons (`dialog.close`, `sheet.close`), the sheet's resize handle and done button are `common.*`.
 */
export type DialogsMessages = Record<
  'toast.viewport' | 'toast.undo' | 'toast.details' | 'lightbox.pictures',
  string
> &
  Record<'lightbox.position', (f: Format, n: number, total: number) => string>

export const dialogs = {
  'toast.viewport': 'Notifications',
  'toast.undo': 'Undo',
  'toast.details': 'Details',
  'lightbox.pictures': 'Pictures',
  'lightbox.position': (f, n, total) => `${f.number(n)} of ${f.number(total)}`,
} satisfies Partial<BasaltMessages>
