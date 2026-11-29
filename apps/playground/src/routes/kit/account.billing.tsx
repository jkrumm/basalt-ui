import { createFileRoute } from '@tanstack/react-router'
import { BillingPane } from './-account-panes'

export const Route = createFileRoute('/kit/account/billing')({
  component: BillingPane,
})
