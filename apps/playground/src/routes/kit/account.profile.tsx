import { createFileRoute } from '@tanstack/react-router'
import { ProfilePane } from './-account-panes'

export const Route = createFileRoute('/kit/account/profile')({
  component: ProfilePane,
})
