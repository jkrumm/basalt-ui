import { useFormat } from 'basalt-ui'
import { Facts } from 'basalt-ui/page'
import { navTarget } from 'basalt-ui/router'
import { EntityChip } from 'basalt-ui/ui/entity'
import { linkOptions } from '@tanstack/react-router'
import { useLingui } from '@lingui/react/macro'
import { Factory } from 'lucide-react'
import type { ReactElement } from 'react'
import { VISIT_LABELS } from './ref-schedule'
import type { Visit } from './ref-schedule'

/** One schedule entry as its record: what the peek and the entry's own page show. */
export function VisitFacts({ visit }: { visit: Visit }): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const day = f.date(visit.start, 'long')
  const from = f.time(visit.start)
  const to = f.time(visit.end)
  const when = visit.allDay === true ? day : t`${day}, ${from} to ${to}`
  return (
    <div data-shot="visit" className="flex flex-col gap-4">
      <Facts
        rows={[
          { label: t`Kind`, value: t(VISIT_LABELS[visit.kind]) },
          { label: t`When`, value: when },
          {
            label: t`Supplier`,
            value:
              visit.supplierId === null || visit.supplier === null ? (
                t`None`
              ) : (
                <EntityChip
                  label={visit.supplier}
                  href={navTarget(
                    linkOptions({ to: '/ref/suppliers/$id', params: { id: visit.supplierId } }),
                  )}
                  avatar={{ shape: 'object', icon: Factory }}
                />
              ),
          },
          { label: t`Order`, value: visit.order ?? t`None` },
          { label: t`Dock`, value: visit.dock ?? t`None` },
          { label: t`People`, value: visit.attendees?.join(', ') ?? t`None` },
        ]}
      />
      <p className="m-0 text-sm text-pretty">{visit.note}</p>
    </div>
  )
}
