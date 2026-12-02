import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import type { ReactElement } from 'react'
import { LeaveGuardContext, createLeaveGuard } from '../core/leave-guard'
import { readLabel, readOptionalLabel } from '../core/label'
import { useLocale } from '../core/use-locale'
import { Dialog, DialogContent } from '../ui/dialog'
import { LeaveConfirm } from '../ui/leave-confirm'
import { Sheet, SheetContent } from '../ui/sheet'
import { overlayStoreOf } from './define-overlays'
import type {
  OverlayCall,
  OverlayEntry,
  OverlayMap,
  OverlayRegistry,
  OverlayStore,
} from './define-overlays'

export type OverlayHostProps<T extends OverlayMap> = {
  /** The registry `defineOverlays` returned. */
  overlays: OverlayRegistry<T>
  /** An overlay opened right after the first commit (never during server render or hydration), e.g. from a deep link. A key the registry lacks is a compile error. */
  defaultOpen?: OverlayCall<T>
}

const noEntries: readonly OverlayEntry[] = []

function Overlay({
  entry,
  store,
}: {
  entry: OverlayEntry
  store: OverlayStore
}): ReactElement | null {
  const [guard] = useState(createLeaveGuard)
  const locale = useLocale()
  const spec = store.specs[entry.key]
  if (spec === undefined) return null
  const title = readLabel(spec.title, locale)
  const description = readOptionalLabel(spec.description, locale)
  const api = { close: () => guard.request(() => store.dismiss(entry.id)) }
  const body = (spec.render as (props: unknown, api: { close: () => void }) => ReactElement)(
    entry.props,
    api,
  )
  const onOpenChange = (open: boolean): void => {
    if (!open) store.dismiss(entry.id)
  }
  const onOpenChangeComplete = (open: boolean): void => {
    if (!open) store.remove(entry.id)
  }
  // The entry owns the guard its body's forms hold, so `api.close()` asks like Escape does.
  return (
    <LeaveGuardContext value={guard}>
      {spec.present === 'sheet' ? (
        <Sheet
          open={entry.open}
          onOpenChange={onOpenChange}
          onOpenChangeComplete={onOpenChangeComplete}
        >
          <SheetContent title={title}>{body}</SheetContent>
        </Sheet>
      ) : (
        <Dialog
          open={entry.open}
          onOpenChange={onOpenChange}
          onOpenChangeComplete={onOpenChangeComplete}
        >
          <DialogContent
            title={title}
            {...(description !== undefined && { description })}
            {...(spec.size !== undefined && { size: spec.size })}
            {...(spec.split === true && { split: true })}
          >
            {body}
          </DialogContent>
        </Dialog>
      )}
      <LeaveConfirm guard={guard} />
    </LeaveGuardContext>
  )
}

/**
 * Renders the overlays a registry has open, newest on top: a `dialog` or a `sheet` by the spec's
 * `present`. Mount it once, beside the router, as an explicit child: it is the only part of the overlay
 * system that loads `ui/dialog` and `ui/sheet`. It renders nothing on the server and during
 * hydration, so a stack never mismatches.
 *
 * @useWhen an app opens overlays by key through `defineOverlays`
 * @neverWhen the app has no imperative overlays (omit it; it then ships nothing)
 * @instead Dialog, Sheet
 *
 * @example
 * <OverlayHost overlays={OVERLAYS} />
 */
export function OverlayHost<T extends OverlayMap>({
  overlays,
  defaultOpen,
}: OverlayHostProps<T>): ReactElement {
  const store = overlayStoreOf(overlays)
  const entries = useSyncExternalStore(store.subscribe, store.snapshot, () => noEntries)
  const seeded = useRef(false)
  useEffect(() => {
    if (seeded.current || defaultOpen === undefined) return
    seeded.current = true
    store.open(defaultOpen.key, defaultOpen.props)
  }, [store, defaultOpen])
  return (
    <>
      {entries.map((entry) => (
        <Overlay key={entry.id} entry={entry} store={store} />
      ))}
    </>
  )
}
