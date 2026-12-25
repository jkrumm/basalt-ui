import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useControl } from 'basalt-ui'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { filterSlot, spec } from 'basalt-ui/controls'
import { Page, PageBar, Section } from 'basalt-ui/page'
import { defineControls, field, navTarget } from 'basalt-ui/router'
import { col, DataTable, TableToolbar, tableCodec, useDataTable } from 'basalt-ui/table'
import type { LinkHref } from 'basalt-ui'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { filterPhotos } from '../../demo/kit-filter'
import {
  COLLECTIONS,
  COLLECTION_LABELS,
  PHOTOS,
  VERDICTS,
  VERDICT_LABELS,
  VERDICT_TONE,
  lazyWords,
  textWords,
} from '../../demo/kit-photos'
import type { Photo, Verdict } from '../../demo/kit-photos'

const c = col<Photo>()

/** The photo columns: the table draws them and the codec reads its ids and kinds off them. */
const columnsOf = (verdictLabels?: Readonly<Record<Verdict, string>>) => [
  c.entity('title', {
    header: label(msg`Photo`),
    // Annotated: the route tree this link reads includes this file's own route.
    href: (photo): LinkHref =>
      navTarget(linkOptions({ to: '/kit/photos/$id', params: { id: photo.id } })),
    sub: (photo) => i18n._(COLLECTION_LABELS[photo.collection]),
  }),
  c.status('verdict', {
    header: label(msg`Verdict`),
    options: [...VERDICTS],
    ...(verdictLabels && { labels: verdictLabels }),
    tone: (value) => VERDICT_TONE[value],
  }),
  c.text('camera', { header: label(msg`Camera`), priority: 2 }),
  c.date('taken', { header: label(msg`Taken`), priority: 2 }),
  c.number('views', { header: label(msg`Views`), footer: 'sum' }),
]

const schema = c.codec(columnsOf())

/**
 * Every control of the page in one store: the view the tabs switch, the four filters of the page bar and the
 * table's own state (sort, page, its saved view).
 */
const store = defineControls({
  id: 'kit-controls',
  scope: 'page',
  fields: {
    as: field
      .enum(['table', 'cards'], 'table', { history: 'push' })
      .labels({ table: label(msg`Table`), cards: label(msg`Cards`) }),
    search: field.string(''),
    collection: field
      .enum(['all', ...COLLECTIONS], 'all')
      .labels({ all: label(msg`All collections`), ...lazyWords(COLLECTION_LABELS) }),
    verdict: field
      .enum(['all', ...VERDICTS], 'all')
      .labels({ all: label(msg`All`), ...lazyWords(VERDICT_LABELS) }),
    taken: field.range({ presets: ['all', '30d', '90d'], fallback: 'all', custom: true }).labels({
      all: label(msg`Any day`),
      '30d': label(msg`Last 30 days`),
      '90d': label(msg`Last 90 days`),
      custom: label(msg`Between`),
    }),
    table: field.composite(tableCodec(schema)),
    view: field.string(''),
  },
})

function Photos(): ReactElement {
  const { t } = useLingui()
  const values = store.useValues()
  const [applied, setApplied] = useControl(store.field.view)
  const rows = filterPhotos(PHOTOS, values)
  const table = useDataTable({
    id: 'kit-controls-photos',
    label: t`Photos`,
    columns: columnsOf(textWords(VERDICT_LABELS)),
    data: rows,
    getRowId: (photo) => photo.id,
    mode: { kind: 'client' },
    state: store.field.table,
    cardsBelow: values.as === 'cards' ? 'always' : 'regular',
  })
  const view = {
    id: applied === '' ? undefined : applied,
    set: (id: string | undefined) => (id === undefined ? store.field.view.clear() : setApplied(id)),
  }
  return (
    <>
      <TableToolbar table={table} view={view} />
      <DataTable table={table} />
    </>
  )
}

/**
 * Page controls: the page bar's tabs switch table and cards, its controls are one `FilterSet` (text, enum,
 * segmented and a date range), and the table keeps saved views. The range's custom span is two native date
 * inputs: `DateRangePicker` cannot bind a range field yet (`RangeRenderer` in packages/basalt-ui/src/controls/renderers.tsx).
 */
function ControlsRoute(): ReactElement {
  const { t } = useLingui()
  const filters = filterSlot([
    spec(store.field.search, t`Search`),
    spec(store.field.collection, t`Collection`),
    spec(store.field.verdict, t`Verdict`, { as: 'segmented' }),
    spec(store.field.taken, t`Taken`),
  ])
  return (
    <Page area="kit-controls">
      <PageBar tabs={{ state: store.field.as, label: t`Photos view` }} controls={filters} />
      <Section title={t`Photos`}>
        <Photos />
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/controls')({
  staticData: { title: label(msg`Page controls`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: ControlsRoute,
})
