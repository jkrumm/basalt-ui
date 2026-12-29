/** Fixture records of the flat row list: names, states and places of an invented factory, never copy. */
import type { RowListItem } from 'basalt-ui/cards'
import { externalHref } from 'basalt-ui'
import { Meter } from 'basalt-ui/ui/meter'
import { Check, Hammer, TriangleAlert } from 'lucide-react'
import { FLAT_ROWS } from '../../demo/untranslated'

export const FAULT: readonly RowListItem[] = [
  {
    key: 'fault',
    label: FLAT_ROWS.fault,
    detail: FLAT_ROWS.since,
    tone: 'bad',
    value: '19 min',
    sign: { icon: TriangleAlert, label: FLAT_ROWS.broken, tone: 'bad' },
    act: { label: FLAT_ROWS.goBack, href: externalHref('https://example.com/argo') },
  },
]

export const changes = (count: number): readonly RowListItem[] =>
  Array.from({ length: count }, (_, i) => {
    const stuck = i % 11 === 4
    return {
      key: `change-${i}`,
      label: FLAT_ROWS.names[i % FLAT_ROWS.names.length] ?? '',
      detail: stuck ? FLAT_ROWS.waits : FLAT_ROWS.writes,
      sign: stuck
        ? { icon: TriangleAlert, label: FLAT_ROWS.stuck, tone: 'warn' as const }
        : { icon: i % 3 === 0 ? Check : Hammer, label: FLAT_ROWS.building },
      place: FLAT_ROWS.products[i % FLAT_ROWS.products.length],
      seat: FLAT_ROWS.seat,
      chart: () => (
        <Meter bare value={3 + (i % 50)} max={60} target={20} sentence={FLAT_ROWS.pace} />
      ),
      value: `${3 + (i % 50)} min`,
    }
  })

export const PICTURE = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 92 56"><path fill="gray" d="M8 40 30 22l14 12 16-20 24 26z"/></svg>')}`
