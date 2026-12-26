/**
 * The default detail host of a table (docs/v3/concepts/data-table.md section 6): the record panel
 * that shows the entry a row activation hands it. A caller's own `DetailHost` wins, then the
 * enclosing `Page`'s (its `PageAside`, no wiring); without either, the body of the table brings
 * its own, so a row tap always lands somewhere and a column a tier hides is reachable. Under an
 * `AppShell` it is a `Peek` (non-modal, presented as a side panel, a window, the page, a short drawer
 * or a corner panel, with previous and next through the table's rows, remembered per table;
 * `detailDefaultPresent` picks the first); on a phone and without a shell it is a sheet, a short drawer for
 * `detailDefaultPresent` `drawer` or `corner`. Both ask before they drop unsaved edits in the record.
 */
import { useContext, useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { LeaveGuardContext } from '../../core/leave-guard'
import { SheetToolsContext } from '../../core/sheet-tools'
import type { DetailEntry, DetailHost } from '../../core/ports'
import { LeaveConfirm } from '../../ui/leave-confirm'
import { DetailHostContext, PageContext, PageHostContext } from '../../page/page'
import { Peek } from '../../page/peek'
import { PanelSteps } from '../../page/record-panel'
import { useSizeClass } from '../../page/use-size-class'
import { Sheet, SheetContent } from '../../ui/sheet'

const BOX = { height: 'fill', phase: 'ready' } as const
import type { TableModel } from '../use-data-table'

/**
 * Registers the host on the model (the caller's, else the page's, else the sheet below) and returns the sheet to
 * render beside the rows. A closed sheet draws nothing, so this is safe inside a `<tbody>`.
 */
export function useDetailHost<T>(
  model: TableModel<T>,
  detail: DetailHost | undefined,
): ReactElement {
  const page = useContext(DetailHostContext)
  const shell = useContext(PageHostContext)
  const onScreen = useContext(PageContext)?.detail
  const sizeClass = useSizeClass()
  const [entry, setEntry] = useState<DetailEntry | null>(null)
  // A sheet hidden before its open animation finished (a deep link the page's aside took over)
  // never runs an exit: its popup would stay mounted, closed and focusable. A new key drops it.
  const [generation, setGeneration] = useState(0)
  const painted = useRef(false)
  const shown = useRef(false)
  const own: DetailHost = {
    isOpen: entry !== null,
    show: (next) => {
      shown.current = true
      setEntry(next)
    },
    hide: () => {
      setEntry(null)
      if (shown.current && !painted.current) setGeneration((n) => n + 1)
      shown.current = false
    },
  }
  const close = (): void => {
    shown.current = false
    setEntry(null)
    model.closeDetail()
  }
  const host = detail ?? page ?? own
  const kind = detail !== undefined ? 'caller' : page !== null ? 'page' : 'own'
  const wasOpen = useRef(false)
  const seenKind = useRef(kind)
  useEffect(() => {
    model.setHost(host, kind)
    // The host that took over has not shown the entry yet: what the last one showed is not its close.
    if (seenKind.current !== kind) {
      seenKind.current = kind
      wasOpen.current = false
    }
    // A host closes on its own terms (the page's aside, a caller's panel), so the row it showed is
    // no longer the open one. Only a host seen open can close: one that has not shown the entry yet
    // (a deep link's first commit, a host that just took over) is not a close.
    if (host.isOpen) wasOpen.current = true
    else if (wasOpen.current) {
      wasOpen.current = false
      model.closeDetail(true)
    }
    // A page's aside holds the title it was shown with: a changed one is shown again (the body follows
    // by itself). The entry on screen may be another table's, which this one does not know.
    if (kind !== 'page' || !onScreen) return
    const next = model.refreshed(onScreen)
    if (next !== undefined) host.show(next)
  })
  const guard = model.leaveGuard
  // The table re-renders when the reader sorts or filters: the steps read its order of now.
  const records =
    entry?.records === undefined
      ? undefined
      : { ids: model.rowIds, id: entry.records.id, onStep: entry.records.onStep }
  if (shell !== null && sizeClass !== 'compact') {
    // A closed peek draws nothing, and an open one portals into the shell: safe inside a `<tbody>`.
    return entry === null ? (
      // Another host shows the record: the question before a row switch is still the table's.
      <>{kind !== 'own' && <LeaveConfirm guard={guard} />}</>
    ) : (
      <LeaveGuardContext value={guard}>
        <Peek
          kind={model.id}
          {...(model.detailDefaultPresent !== undefined && {
            defaultPresent: model.detailDefaultPresent,
          })}
          title={model.titleOf(entry)}
          {...(records !== undefined && { records })}
          onClose={close}
        >
          {model.bodyOf(entry, BOX)}
        </Peek>
      </LeaveGuardContext>
    )
  }
  const drawer = model.detailDefaultPresent === 'drawer' || model.detailDefaultPresent === 'corner'
  const steps =
    records === undefined
      ? undefined
      : {
          ids: records.ids,
          id: records.id,
          onStep: (id: string) => guard.request(() => records.onStep(id)),
        }
  return (
    <LeaveGuardContext value={guard}>
      <Sheet
        key={generation}
        open={entry !== null}
        {...(drawer && {
          present: 'bottom',
          modeless: true,
          snapPoints: ['third', 'full'] as const,
        })}
        onOpenChange={(open) => !open && guard.request(close)}
        onOpenChangeComplete={(open) => {
          painted.current = open
        }}
      >
        <SheetToolsContext value={steps === undefined ? null : <PanelSteps records={steps} />}>
          <SheetContent title={entry === null ? '' : model.titleOf(entry)}>
            {entry === null ? null : model.bodyOf(entry, BOX)}
          </SheetContent>
        </SheetToolsContext>
      </Sheet>
      {(entry !== null || kind !== 'own') && <LeaveConfirm guard={guard} />}
    </LeaveGuardContext>
  )
}
