import { QueryClientProvider } from '@tanstack/react-query'
import { msg } from '@lingui/core/macro'
import { createFileRoute } from '@tanstack/react-router'
import { label } from '../../demo/i18n'
import type { ReactElement } from 'react'
import { InvoicesPage } from '../../cycle/state-4/InvoicesPage'
import { LocalizedProvider } from '../../demo/localized-provider'
import { live, queryClient } from '../../cycle/state-4/invoices-live'
import { invoices } from '../../cycle/state-4/invoices-store'

/**
 * The stand-in for a v3 entry (`main.tpl`): the playground's root is shared, so the module-level
 * client and `BasaltProvider live` a v3 `main.tsx` holds sit on this route instead (in the playground's
 * localized provider, so the language switch reaches it). Scaffold, not
 * glue: a v3 app writes these lines once at its entry.
 */
function Entry(): ReactElement {
  return (
    <QueryClientProvider client={queryClient}>
      <LocalizedProvider live={live}>
        <InvoicesPage />
      </LocalizedProvider>
    </QueryClientProvider>
  )
}

// State cycle 4 (docs/v3/cycles/state-4.md). A route of its own, not a scenario: the scenario route's
// `validateShotSearch` drops every search key but `shot-state` and `fixture`, and this page's state is all in the URL.
export const Route = createFileRoute('/cycle/state-4')({
  staticData: { title: label(msg`Invoices (state cycle 4)`) },
  validateSearch: invoices.validateSearch,
  search: { middlewares: invoices.middlewares },
  component: Entry,
})
