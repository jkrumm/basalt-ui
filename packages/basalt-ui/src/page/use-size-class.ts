import { useSyncExternalStore } from 'react'
import { useMediaQuery } from '../common/use-media-query'
import { SIZE_CLASSES, sizeClassMaxEm, toEm } from '../tokens/size-classes'

/** The viewport classes: `compact` below 840 px, `medium` from it, `expanded` from 1200 px. */
export type SizeClass = keyof typeof SIZE_CLASSES

// Material's compact window width: below it a screen is a phone, from it a portrait tablet or more
const PHONE_MAX_PX = 600
const PHONE = `(max-width: ${sizeClassMaxEm(PHONE_MAX_PX)})`
const MEDIUM = `(min-width: ${toEm(SIZE_CLASSES.medium)})`
const EXPANDED = `(min-width: ${toEm(SIZE_CLASSES.expanded)})`

// the size class's viewport read; `usePhone` reads its own query through `useMediaQuery`
const list = (q: string): MediaQueryList | null => globalThis.window?.matchMedia?.(q) ?? null

function subscribe(notify: () => void): () => void {
  const lists = [list(MEDIUM), list(EXPANDED)].filter((l) => l !== null)
  for (const l of lists) l.addEventListener('change', notify)
  return () => {
    for (const l of lists) l.removeEventListener('change', notify)
  }
}

function read(): SizeClass {
  if (list(EXPANDED)?.matches === true) return 'expanded'
  return list(MEDIUM)?.matches === true ? 'medium' : 'compact'
}

const readServer = (): SizeClass => 'compact'

/**
 * The viewport class, `'compact' | 'medium' | 'expanded'`, for the one read CSS cannot make: which
 * of two components to mount (a docked aside or a sheet). The server and the hydration pass read
 * `'compact'`, so the markup always matches and the real class lands one commit later; a
 * client-rendered app reads it on its first render. Chrome only: a page lays out by container
 * (`CardGrid`), never by this.
 *
 * @useWhen frame chrome must mount one of two components by viewport width (a docked aside or a sheet)
 * @neverWhen the layout of page content changes with width (use a container tier, `CardGrid`) or only the look changes (use CSS)
 * @instead CardGrid
 *
 * @example
 * const docked = useSizeClass() === 'expanded'
 * return docked ? <Inspector /> : <InspectorSheet />
 */
export function useSizeClass(): SizeClass {
  return useSyncExternalStore(subscribe, read, readServer)
}

/**
 * Whether the viewport is a phone, under 600 px wide: `true` at 390 px, `false` at a portrait
 * iPad's 768 to 820 px, which `useSizeClass()` still reads `'compact'`. The server and the
 * hydration pass read `true` (the mobile-first answer, as `useSizeClass` reads `'compact'`), so the
 * markup always matches and the real answer lands one commit later; a client-rendered app reads it
 * on its first render. It is a width read only: the overlay sheet rule (`ui/overlay-presenter`) also
 * asks for a coarse pointer under 840 px, so a touch iPad can present a sheet while this reads
 * `false`. For a behavior the screen's size decides (a read-only view, a touch editor),
 * never for page layout (use a container tier) and never to move shell chrome (that follows
 * `useSizeClass`).
 *
 * @useWhen an app must tell a phone from a tablet (open a view read-only, mount a touch editor)
 * @neverWhen page content lays out by width (use a container tier, `CardGrid`), only the look changes (use CSS) or shell chrome mounts by width (use `useSizeClass`)
 * @instead useSizeClass
 *
 * @example
 * const phone = usePhone()
 * return <Canvas readOnly={phone} />
 */
export function usePhone(): boolean {
  return useMediaQuery(PHONE, true)
}
