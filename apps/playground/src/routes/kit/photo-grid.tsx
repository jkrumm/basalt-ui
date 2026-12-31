import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { cn, useControl, useFormat } from 'basalt-ui'
import { Page, PageBar } from 'basalt-ui/page'
import { PhotoGrid } from 'basalt-ui/photos'
import type { PhotoGridControl, PhotoSelection } from 'basalt-ui/photos'
import { defineControls, field } from 'basalt-ui/router'
import { Button } from 'basalt-ui/ui/button'
import { Lightbox } from 'basalt-ui/ui/lightbox'
import { drag } from 'basalt-ui/ui/sortable-list'
import { FolderPlus } from 'lucide-react'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { dayOf, dayRange, LIBRARY, LIBRARY_DAYS, pictureOf } from '../../demo/photo-library'

const store = defineControls({
  id: 'kit-photo-grid',
  scope: 'page',
  fields: {
    as: field
      .enum(['rows', 'columns'], 'rows', { history: 'push' })
      .labels({ rows: label(msg`In rows`), columns: label(msg`In columns`) }),
  },
})

/** What a drag carries: the album takes no drag of another scope. */
const SCOPE = 'photo-library'
const DRAG = {
  port: drag,
  data: (ids: readonly string[]) => ({ scope: SCOPE, ids: ids.join(' ') }),
}

/** The foot of the page: what is selected, and the album a drag or the button adds it to. */
function Album({ selected }: { selected: ReadonlySet<string> }): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const zone = useRef<HTMLDivElement>(null)
  const [over, setOver] = useState(false)
  const [album, setAlbum] = useState<ReadonlySet<string>>(new Set())
  const add = (ids: Iterable<string>): void => setAlbum((all) => new Set([...all, ...ids]))
  const dropped = useEffectEvent((ids: string): void => add(ids.split(' ')))
  useEffect(() => {
    const element = zone.current
    if (!element) return
    const offs = [
      drag.target({
        element,
        data: { scope: SCOPE, album: 1 },
        onHover: (edge) => setOver(edge !== null),
      }),
      drag.watch({
        onDrop: ({ source, target }) => {
          if (source['scope'] === SCOPE && target?.['album'] === 1) dropped(String(source['ids']))
        },
      }),
    ]
    return () => offs.forEach((off) => off())
  }, [])
  const chosen = f.number(selected.size)
  const held = f.number(album.size)
  return (
    <div
      ref={zone}
      data-over={over ? '' : undefined}
      className={cn(
        'flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 p-4',
        over && 'bg-accent',
      )}
    >
      <span className="min-w-0 grow basis-full text-sm @regular:basis-0 text-muted-foreground tabular-nums">
        {selected.size === 0 ? t`Select photos, then drag them here` : t`Selected: ${chosen}`}
      </span>
      <span className="text-sm tabular-nums">{t`In the album: ${held}`}</span>
      <Button disabled={selected.size === 0} onClick={() => add(selected)}>
        <FolderPlus />
        {t`Add to album`}
      </Button>
    </div>
  )
}

/**
 * `PhotoGrid` over 50,000 made-up photos: justified rows under headings that stick, or columns; click, Shift
 * and Cmd or Ctrl select, the arrows move, Enter or a double click opens the day in the viewer, and a drag
 * carries the selection to the album at the foot.
 */
function PhotoGridRoute(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const [as] = useControl(store.field.as)
  const [current, setCurrent] = useState<string | null>(null)
  const [selection, setSelection] = useState<PhotoSelection>({ ids: new Set(), anchor: null })
  const [open, setOpen] = useState(false)
  const grid = useRef<PhotoGridControl>(null)
  const nameOf = (index: number): string => {
    const number = f.number(index + 1)
    return t`Photo ${number}`
  }
  const index = current === null ? 0 : Number(current) - 1
  const day = dayRange(index)
  return (
    <Page area="kit-photo-grid" fill>
      <PageBar tabs={{ state: store.field.as, label: t`Photo layout` }} />
      <PhotoGrid
        className="flex-1"
        aria-label={t`Photos`}
        photos={LIBRARY}
        layout={as}
        rowHeight={as === 'rows' ? 160 : 200}
        groups={LIBRARY_DAYS}
        groupHeader={(key) => f.date(dayOf(key), 'long')}
        src={pictureOf}
        label={nameOf}
        current={current}
        onCurrentChange={setCurrent}
        selection={selection}
        onSelectionChange={setSelection}
        onOpen={() => setOpen(true)}
        drag={DRAG}
        control={grid}
      />
      <Album selected={selection.ids} />
      <Lightbox
        label={t`Photos`}
        items={
          open
            ? LIBRARY.slice(day.start, day.end).map(({ id }) => ({
                src: pictureOf(id, 1280),
                alt: nameOf(Number(id) - 1),
              }))
            : []
        }
        index={index - day.start}
        onIndexChange={(next) => setCurrent(String(day.start + next + 1))}
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) grid.current?.focus()
        }}
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/photo-grid')({
  staticData: { title: label(msg`Photo grid`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: PhotoGridRoute,
})
