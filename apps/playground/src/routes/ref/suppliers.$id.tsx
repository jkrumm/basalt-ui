import { msg } from '@lingui/core/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { shotState } from 'basalt-ui/data'
import { navTarget } from 'basalt-ui/router'
import type { ReactElement } from 'react'
import { NewOrderDialog } from '../../../../../packages/basalt-ui/blocks/create-flow/NewOrderDialog'
import {
  RecordPage,
  recordControls,
} from '../../../../../packages/basalt-ui/blocks/record-page/RecordPage'
import { label } from '../../demo/i18n'
import { PARTS, SUPPLIERS, TODAY, supplierOf } from '../../demo/ref-inventory'
import { useNewOrderWords, useRecordWords } from '../../demo/ref-words'
import { placeOrder, supplierRecordsQuery } from '../../queries/ref-inventory'
import { unwired } from '../../demo/unwired'

/** The supplier list's order: the record page steps through it with `k` and `j`. */
const SUPPLIER_IDS = SUPPLIERS.map((supplier) => supplier.id)

export const Route = createFileRoute('/ref/suppliers/$id')({
  staticData: { title: label(msg`Supplier`) },
  validateSearch: recordControls.validateSearch,
  search: { middlewares: recordControls.middlewares },
  component: SupplierRoute,
})

function SupplierRoute(): ReactElement {
  const { id } = Route.useParams()
  const navigate = Route.useNavigate()
  const queryClient = useQueryClient()
  const records = shotState(useQuery(supplierRecordsQuery(id)), {
    empty: { orders: [], parts: [], notes: [] },
  })
  const words = useRecordWords()
  const orderWords = useNewOrderWords()
  return (
    <RecordPage
      id={id}
      supplier={supplierOf(id)}
      records={records}
      now={TODAY}
      partsHref={navTarget(linkOptions({ to: '/ref/parts' }))}
      recordHref={navTarget(linkOptions({ to: '/ref/suppliers/$id', params: { id } }))}
      partHref={(partId) => navTarget(linkOptions({ to: '/ref/part/$id', params: { id: partId } }))}
      steps={{
        ids: SUPPLIER_IDS,
        id,
        onStep: (next) => void navigate({ to: '/ref/suppliers/$id', params: { id: next } }),
      }}
      newOrder={(dialog) => (
        <NewOrderDialog
          {...dialog}
          save={(order) => placeOrder(queryClient, order)}
          onCreated={(order) =>
            void navigate({
              to: '/ref/suppliers/$id',
              params: { id: order.supplierId },
              ...recordControls.field.tab.link('orders'),
            })
          }
          suppliers={SUPPLIERS}
          parts={PARTS}
          now={TODAY}
          words={orderWords}
        />
      )}
      onEmail={unwired}
      onEdit={unwired}
      words={words}
    />
  )
}
