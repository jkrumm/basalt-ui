import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { EmptyState, Facts, Page, PageBar } from 'basalt-ui/page'
import { navTarget } from 'basalt-ui/router'
import { Badge } from 'basalt-ui/ui/badge'
import { Package } from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { partFacts } from '../../demo/part-facts'
import { partOf, STOCK_TONE } from '../../demo/ref-inventory'

export const Route = createFileRoute('/ref/part/$id')({
  staticData: { title: label(msg`Part`) },
  component: PartRoute,
})

/** A part's own page: what a relationship card's peek opens in full, and a modifier click. */
function PartRoute(): ReactElement {
  const { t } = useLingui()
  const f = useFormat()
  const { id } = Route.useParams()
  const part = partOf(id)
  const parent = { label: t`Parts`, href: navTarget(linkOptions({ to: '/ref/parts' })) }
  if (part === undefined) {
    return (
      <Page area="ref-part">
        <PageBar title={t`Part`} parent={parent} />
        <EmptyState cause={t`No part has the id ${id}.`} />
      </Page>
    )
  }
  const stock = {
    'in-stock': t`In stock`,
    low: t`Low`,
    out: t`Out`,
  }
  return (
    <Page area="ref-part">
      <PageBar
        title={part.name}
        identity={{
          avatar: { shape: 'object', icon: Package },
          subtitle: part.sku,
          tags: <Badge tone={STOCK_TONE[part.stock]}>{stock[part.stock]}</Badge>,
        }}
        parent={parent}
      />
      <Facts rows={partFacts(part, t, f)} />
    </Page>
  )
}
