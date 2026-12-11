import type { MessageDescriptor } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { Dock, Facts, Peek } from 'basalt-ui/page'
import { usePeek } from 'basalt-ui/router'
import { CalendarDays, FileText, Image, Link, Package } from 'lucide-react'
import type { ReactElement } from 'react'
import { globals } from './globals'
import { PhotoDetail } from './kit-photo-detail'
import { partFacts } from './part-facts'
import { PHOTOS, photoOf } from './kit-photos'
import { PEEK_RECORDS, recordOf } from './peek-records'
import type { PeekState } from './peek-records'
import { PARTS, partOf } from './ref-inventory'
import { VISITS, visitOf } from './ref-schedule'
import { VisitFacts } from './ref-visit'

type Translate = ReturnType<typeof useLingui>['t']

const STATE_LABELS: Readonly<Record<PeekState, MessageDescriptor>> = {
  Running: msg`Running`,
  Queued: msg`Queued`,
  Done: msg`Done`,
  Failed: msg`Failed`,
}

/** The record kinds a plain click opens in the peek, by their page: the Home records, the Kit's photos, the reference parts and the reference schedule's entries. */
const KINDS = {
  record: '/peek/$id',
  photo: '/kit/photos/$id',
  part: '/ref/part/$id',
  visit: '/ref/events/$id',
} as const

type Kind = keyof typeof KINDS

/** Each kind's records in their list order: the peek steps through them. */
const IDS: Record<Kind, readonly string[]> = {
  record: PEEK_RECORDS.map((record) => record.id),
  photo: PHOTOS.map((photo) => photo.id),
  part: PARTS.map((part) => part.id),
  visit: VISITS.map((visit) => visit.id),
}

const ICONS = { record: FileText, photo: Image, part: Package, visit: CalendarDays } as const

/** Copies the record's own page address. `path` is the router's, without the base the app is served under. */
function copyLink(path: string | null): void {
  if (path === null) return
  const url = new URL(`${import.meta.env['BASE_URL']}${path.slice(1)}`, window.location.href)
  void navigator.clipboard?.writeText(url.href)
}

/** What `usePeek` hands back for an open record; the router entry exports no name for it. */
type PeekTarget<K extends string> = { kind: K; id: string }

function titleOf({ kind, id }: PeekTarget<Kind>, t: Translate): string {
  if (kind === 'photo') return photoOf(id)?.title ?? t(msg`Photo ${id}`)
  if (kind === 'part') return partOf(id)?.name ?? t(msg`Part ${id}`)
  if (kind === 'visit') return visitOf(id)?.title ?? t(msg`Entry ${id}`)
  return recordOf(id)?.title ?? t(msg`Record ${id}`)
}

function Body({ kind, id }: PeekTarget<Kind>): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  if (kind === 'record') return <RecordFacts id={id} />
  if (kind === 'part') {
    const part = partOf(id)
    return part === undefined ? (
      <p className="m-0 text-sm text-muted-foreground">{t`No such part.`}</p>
    ) : (
      <Facts rows={partFacts(part, t, f)} />
    )
  }
  if (kind === 'visit') {
    const visit = visitOf(id)
    return visit === undefined ? (
      <p className="m-0 text-sm text-muted-foreground">{t`No such entry.`}</p>
    ) : (
      <VisitFacts visit={visit} />
    )
  }
  const photo = photoOf(id)
  return photo === undefined ? (
    <p className="m-0 text-sm text-muted-foreground">{t`No such photo.`}</p>
  ) : (
    <PhotoDetail photo={photo} />
  )
}

function RecordFacts({ id }: { id: string }): ReactElement {
  const { t } = useLingui()
  const record = recordOf(id)
  return record === undefined ? (
    <p className="m-0 text-sm text-muted-foreground">{t`No such record.`}</p>
  ) : (
    <Facts
      rows={[
        { label: t`State`, value: t(STATE_LABELS[record.state]) },
        { label: t`Owner`, value: record.owner },
        { label: t`Note`, value: record.note },
      ]}
    />
  )
}

/**
 * Mounted once inside the shell: a plain click on any link to `/peek/<id>`, `/kit/photos/<id>`, `/ref/part/<id>` or `/ref/events/<id>` opens that record beside
 * the page it was clicked on, and the peek's pin button docks it, so it stays while the reader
 * moves on and the page makes room for it. No screen wires either.
 */
export function PeekLayer(): ReactElement | null {
  const { t } = useLingui()
  const peek = usePeek({ field: globals.field.peek, dockField: globals.field.dock, kinds: KINDS })
  const { dock } = peek
  return (
    <>
      {peek.open !== null && (
        <Peek
          kind={peek.open.kind}
          icon={ICONS[peek.open.kind]}
          title={titleOf(peek.open, t)}
          tag={`#${peek.open.id}`}
          {...(peek.fullPage !== null && {
            fullPage: peek.fullPage,
            favorite: {
              id: `${peek.open.kind}-${peek.open.id}`,
              label: titleOf(peek.open, t),
              icon: ICONS[peek.open.kind],
              target: peek.fullPage,
            },
          })}
          records={{ ids: IDS[peek.open.kind], id: peek.open.id, onStep: peek.go }}
          actions={[
            {
              id: 'copy',
              label: t`Copy link`,
              icon: Link,
              onClick: () => copyLink(peek.fullPageHref),
            },
          ]}
          onClose={peek.close}
          onPin={peek.pin}
        >
          <Body {...peek.open} />
        </Peek>
      )}
      {dock.open !== null && (
        <Dock
          icon={ICONS[dock.open.kind]}
          title={titleOf(dock.open, t)}
          tag={`#${dock.open.id}`}
          {...(dock.fullPage !== null && {
            fullPage: dock.fullPage,
            favorite: {
              id: `${dock.open.kind}-${dock.open.id}`,
              label: titleOf(dock.open, t),
              icon: ICONS[dock.open.kind],
              target: dock.fullPage,
            },
          })}
          onClose={dock.close}
        >
          <Body {...dock.open} />
        </Dock>
      )}
    </>
  )
}
