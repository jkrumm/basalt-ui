/**
 * What the side panels remember on the device, one `persisted` key per panel kind: the width the
 * reader dragged a panel to, a record kind's presentation (`peek`, `window` or `page`) and its
 * window's size. `Peek`, `Dock` and `PageAside` read them; `basalt-ui/page` exports `widthStore` alone, for
 * an app's own panel presentation (`docs/panel-core.md`).
 */
import { persisted } from '../../core/persisted'
import type { Persisted, PersistedSchema } from '../../core/persisted'

/**
 * How a record opens: a side panel, a floating window, the whole main area, a short drawer at its
 * foot or a small panel in its bottom corner.
 */
export type Presentation = 'peek' | 'window' | 'page' | 'drawer' | 'corner'

export const PRESENTATIONS: readonly Presentation[] = ['peek', 'window', 'page', 'drawer', 'corner']

/** A window's size in px. */
export type WindowSize = { w: number; h: number }

function schema<T>(accept: (value: unknown) => value is T): PersistedSchema<T> {
  return {
    '~standard': {
      validate: (value) => (accept(value) ? { value } : { issues: [{ message: 'rejected' }] }),
    },
  }
}

const isWidth = (value: unknown): value is number | null =>
  value === null || (typeof value === 'number' && Number.isFinite(value) && value > 0)

const isPresentation = (value: unknown): value is Presentation =>
  typeof value === 'string' && (PRESENTATIONS as readonly string[]).includes(value)

const isSize = (value: unknown): value is WindowSize | null =>
  value === null ||
  (typeof value === 'object' &&
    isWidth((value as WindowSize).w) &&
    isWidth((value as WindowSize).h) &&
    (value as WindowSize).w !== null)

/**
 * The width a panel kind was dragged to, remembered on the device; `null` is its default.
 * The shipped panels hold `peek:<record kind>`, `dock`, `rail` (`PanelRail`) and
 * `aside:<declared width>` (an inspector declared at 360 and an editor at 640 are two kinds).
 *
 * @useWhen a panel of your own is resizable and keeps the width the reader chose
 * @neverWhen the panel is a `PageAside`, a `Dock` or a `Peek`: each keeps its own width
 * @instead PageAside, Dock, Peek
 *
 * @example
 * const [width, setWidth] = widthStore('layers').useValue()
 */
export function widthStore(kind: string): Persisted<number | null> {
  return persisted(`panel:${kind}:width`, { version: 1, initial: null, schema: schema(isWidth) })
}

/** The presentation a record kind opens in; `initial` (`peek`) until the reader picks another. */
export function presentationStore(kind: string, initial?: Presentation): Persisted<Presentation> {
  return persisted(`panel:${kind}:present`, {
    version: 1,
    initial: initial ?? 'peek',
    schema: schema(isPresentation),
  })
}

/** The height a record kind's drawer was dragged to, in px; `null` is its default, a third of the main area. */
export function drawerStore(kind: string): Persisted<number | null> {
  return persisted(`panel:${kind}:drawer`, { version: 1, initial: null, schema: schema(isWidth) })
}

/** A record kind's window size; `null` until the reader resizes it. */
export function windowStore(kind: string): Persisted<WindowSize | null> {
  return persisted(`panel:${kind}:window`, { version: 1, initial: null, schema: schema(isSize) })
}
