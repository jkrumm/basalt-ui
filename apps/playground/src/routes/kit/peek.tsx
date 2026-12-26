import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useControl } from 'basalt-ui'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { Bars, ChartCard } from 'basalt-ui/charts'
import { DocumentViewer } from 'basalt-ui/content'
import { Facts, FavoriteToggle, Page, Section } from 'basalt-ui/page'
import { defineControls, field, navTarget } from 'basalt-ui/router'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { BASALT } from 'basalt-ui/tokens'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { globals } from '../../demo/globals'
import {
  COLLECTION_LABELS,
  PHOTOS,
  VERDICTS,
  VERDICT_LABELS,
  VERDICT_TONE,
  textWords,
} from '../../demo/kit-photos'
import type { Photo } from '../../demo/kit-photos'

const VIEWS = { light: BASALT.brand, dark: BASALT.brand }

/** The twelve most viewed photos, most viewed first: the chart's bars. */
const TOP = PHOTOS.toSorted((a, b) => b.views - a.views).slice(0, 12)

const c = col<Photo>()

/** The row the table's own record panel shows, `?row=<id>`: a reload and a shared link restore it. */
const store = defineControls({ id: 'kit-peek', scope: 'page', fields: { row: field.string('') } })

/** A contact sheet standing in for the file behind a record: the title on a plain ground. */
const sheetOf = (photo: Photo): Blob =>
  new Blob(
    [
      `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="200"><rect width="640" height="200" fill="gray"/><text x="320" y="112" text-anchor="middle" font-family="sans-serif" font-size="32" fill="white">${photo.title}</text></svg>`,
    ],
    { type: 'image/svg+xml' },
  )

const SHEETS = new Map(PHOTOS.map((photo) => [photo.id, sheetOf(photo)]))

/**
 * A table whose rows open their record in the table's own panel: a side panel, a window, the page or
 * a short drawer under the rows (the header's Open as menu, remembered for this table), with previous
 * and next through the rows.
 */
function FromRows(): ReactElement {
  const { t } = useLingui()
  const table = useDataTable({
    id: 'kit-peek-rows',
    label: t`Photos`,
    columns: [
      c.entity('title', {
        header: label(msg`Photo`),
        sub: (photo) => i18n._(COLLECTION_LABELS[photo.collection]),
      }),
      c.status('verdict', {
        header: label(msg`Verdict`),
        options: [...VERDICTS],
        labels: textWords(VERDICT_LABELS),
        tone: (value) => VERDICT_TONE[value],
      }),
      c.number('views', { header: label(msg`Views`) }),
    ],
    data: PHOTOS.slice(12, 24),
    getRowId: (photo) => photo.id,
    mode: { kind: 'client' },
    detail: (photo) => (
      <div className="flex flex-col gap-3">
        <div className="flex justify-end">
          <FavoriteToggle
            id={`photo-${photo.id}`}
            label={photo.title}
            target={navTarget(linkOptions({ to: '/kit/photos/$id', params: { id: photo.id } }))}
          />
        </div>
        <Facts
          rows={[
            { label: t`Collection`, value: t(COLLECTION_LABELS[photo.collection]) },
            { label: t`Camera`, value: photo.camera },
            { label: t`Views`, value: String(photo.views) },
            { label: t`Verdict`, value: t(VERDICT_LABELS[photo.verdict]) },
          ]}
        />
        <div className="h-64">
          <DocumentViewer blob={SHEETS.get(photo.id) ?? sheetOf(photo)} title={photo.title} />
        </div>
      </div>
    ),
    detailTitle: (photo) => photo.title,
    detailState: store.field.row,
  })
  return <DataTable table={table} />
}

/** A list of photos whose names link to each photo's page: a plain click opens it in the peek instead. */
function FromList(): ReactElement {
  const { t } = useLingui()
  const table = useDataTable({
    id: 'kit-peek-photos',
    label: t`Photos`,
    columns: [
      c.entity('title', {
        header: label(msg`Photo`),
        href: (photo) =>
          navTarget(linkOptions({ to: '/kit/photos/$id', params: { id: photo.id } })),
        sub: (photo) => i18n._(COLLECTION_LABELS[photo.collection]),
      }),
      c.status('verdict', {
        header: label(msg`Verdict`),
        options: [...VERDICTS],
        labels: textWords(VERDICT_LABELS),
        tone: (value) => VERDICT_TONE[value],
      }),
      c.date('taken', { header: label(msg`Taken`), priority: 2 }),
      c.number('views', { header: label(msg`Views`) }),
    ],
    data: PHOTOS.slice(0, 12),
    getRowId: (photo) => photo.id,
    mode: { kind: 'client' },
  })
  return <DataTable table={table} />
}

/** A bar per photo: selecting a mark writes the peek's address, so the same panel opens over the chart. */
function FromChart(): ReactElement {
  const { t } = useLingui()
  const [address, setAddress] = useControl(globals.field.peek)
  const selected = TOP.find((photo) => address === `photo/${photo.id}`) ?? null
  return (
    <ChartCard
      title={t`Most viewed`}
      subtitle={t`views in the last 14 days`}
      figure={{ value: String(TOP[0]?.views ?? 0), period: TOP[0]?.title }}
      chart={() => (
        <Bars
          label={t`Views in the last 14 days of the twelve most viewed photos`}
          data={TOP}
          x={{ value: (photo) => photo.id, format: (id) => `#${String(id)}` }}
          series={[
            {
              mark: 'bar',
              key: 'views',
              label: t`Views`,
              color: VIEWS,
              y: (photo) => photo.views,
            },
          ]}
          selection={{
            selected,
            onSelect: (photo) =>
              photo === null ? globals.field.peek.clear() : setAddress(`photo/${photo.id}`),
          }}
        />
      )}
    />
  )
}

/** Peek over a list and over a chart: the root layout's one `usePeek` opens either beside the page. */
function PeekRoute(): ReactElement {
  const { t } = useLingui()
  return (
    <Page area="kit-peek">
      <Section
        title={t`From a list`}
        summary={t`A plain click on a name opens the photo beside the list`}
      >
        <FromList />
      </Section>
      <Section
        title={t`From a row`}
        summary={t`A row opens its record; previous and next step through the rows`}
      >
        <FromRows />
      </Section>
      <Section title={t`From a chart`} summary={t`Selecting a bar opens the same panel`}>
        <FromChart />
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/peek')({
  staticData: { title: label(msg`Peek`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: PeekRoute,
})
