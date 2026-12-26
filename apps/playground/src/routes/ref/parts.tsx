import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute, linkOptions } from '@tanstack/react-router'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { shotState } from 'basalt-ui/data'
import { navTarget } from 'basalt-ui/router'
import type { ViewStore } from 'basalt-ui/table'
import type { ReactElement } from 'react'
import {
  ListPage,
  createPartViews,
  partsControls,
} from '../../../../../packages/basalt-ui/blocks/list-page/ListPage'
import type { ListPageWords } from '../../../../../packages/basalt-ui/blocks/list-page/words'
import { BASELINE, PARTS, TODAY } from '../../demo/ref-inventory'
import { label } from '../../demo/i18n'
import { usePartsWords } from '../../demo/ref-words'
import { unwired } from '../../demo/unwired'
import { partsQuery } from '../../queries/ref-inventory'

/** The saved views per language, counted over the fixture's parts: an in-memory stand-in for the server. */
const viewStores = new Map<string, ViewStore>()

/** The store of `locale`, made with that language's view names the first time the page opens in it. */
function viewsFor(locale: string, words: ListPageWords): ViewStore {
  const known = viewStores.get(locale)
  if (known !== undefined) return known
  const store = createPartViews(PARTS, words)
  viewStores.set(locale, store)
  return store
}

function PartsRoute(): ReactElement {
  const qc = useQueryClient()
  const query = shotState(useQuery(partsQuery))
  const { i18n } = useLingui()
  const words = usePartsWords()
  return (
    <ListPage
      parts={query}
      viewStore={viewsFor(i18n.locale, words)}
      now={TODAY}
      baseline={BASELINE}
      supplierHref={(supplierId) =>
        navTarget(linkOptions({ to: '/ref/suppliers/$id', params: { id: supplierId } }))
      }
      onReplan={(ids, plan) => {
        qc.setQueryData(partsQuery.queryKey, (prev) =>
          prev?.map((x) => (ids.has(x.id) ? { ...x, plan } : x)),
        )
      }}
      onSave={(part) => {
        qc.setQueryData(partsQuery.queryKey, (prev) =>
          prev?.map((x) => (x.id === part.id ? { ...x, ...part } : x)),
        )
      }}
      onImport={unwired}
      onNew={unwired}
      onOrder={unwired}
      words={words}
    />
  )
}

export const Route = createFileRoute('/ref/parts')({
  staticData: { title: label(msg`Parts`) },
  validateSearch: partsControls.validateSearch,
  search: { middlewares: partsControls.middlewares },
  component: PartsRoute,
})
