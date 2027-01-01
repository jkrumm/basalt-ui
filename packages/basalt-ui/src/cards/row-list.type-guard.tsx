/**
 * Compile-time proof of `RowList`'s typing, checked by `tsc --noEmit`. Every `@ts-expect-error` is
 * one "never"; the valid list at the top proves the guards fail for the stated reason.
 */
import type { ReactElement } from 'react'
import { RowList } from './row-list'

const items = [
  {
    label: 'issue_1',
    meta: 'building',
    detail: 'Lists',
    value: '3 d',
    href: 'https://example.com/issue_1',
  },
  { label: 'issue_2', status: { tone: 'good', label: 'Healthy' }, onClick: () => undefined },
  { label: 'issue_3', indent: 2 },
] as const

export const validRows: ReactElement = (
  <RowList title="Open Issues" items={items} lines={2} mono separator="hairline" bodyRows={6} />
)

export const rowsInlineActions: ReactElement = (
  <RowList
    title="Rooms"
    items={items}
    actions={[{ id: 'pin', label: 'Pin', icon: () => null, run: () => undefined }]}
    inlineActions={2}
  />
)

export const rowsInlineActionsCap: ReactElement = (
  // @ts-expect-error a row draws at most three buttons
  <RowList title="Rooms" items={items} inlineActions={4} />
)

export const rowsBare: ReactElement = (
  <RowList bare title="Open Issues" items={items} bodyRows="fit" />
)

export const rowsNoClassName: ReactElement = (
  // @ts-expect-error a composite takes no styling channel
  <RowList title="Open Issues" items={items} className="p-8" />
)

export const rowsNoStyle: ReactElement = (
  // @ts-expect-error a composite takes no styling channel
  <RowList title="Open Issues" items={items} style={{ color: 'red' }} />
)

export const rowsNoColor: ReactElement = (
  // @ts-expect-error a list takes no color
  <RowList title="Open Issues" items={items} color="red" />
)

export const rowsSeparatorColor: ReactElement = (
  // @ts-expect-error the separator is none or hairline, never a color or a width
  <RowList title="Open Issues" items={items} separator="border-foreground" />
)

export const rowLinkThatHearsItsClick: ReactElement = (
  <RowList
    title="Open Issues"
    items={[
      {
        label: 'a',
        href: 'https://example.com/a',
        onClick: (event) => event.preventDefault(),
      },
    ]}
  />
)

export const rowValueNode: ReactElement = (
  // @ts-expect-error a value is text, never a node
  <RowList title="Open Issues" items={[{ label: 'a', value: <b>3</b> }]} />
)

export const rowStatusTone: ReactElement = (
  // @ts-expect-error a status tone is the closed vocabulary
  <RowList title="Open Issues" items={[{ label: 'a', status: { tone: 'red', label: 'Bad' } }]} />
)

export const rowsNotACount: ReactElement = (
  // @ts-expect-error the body holds a count of rows, never a height
  <RowList title="Open Issues" items={items} bodyRows="h-56" />
)

export const rowSlots: ReactElement = (
  <RowList
    title="Apps"
    items={[{ label: 'a', mark: { src: '/a.png' }, chart: (box) => <b>{box.height}</b> }]}
  />
)

export const rowChartNode: ReactElement = (
  // @ts-expect-error a chart is a slot called with its box, never a node
  <RowList title="Apps" items={[{ label: 'a', chart: <b /> }]} />
)
