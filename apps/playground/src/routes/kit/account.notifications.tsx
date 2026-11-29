import { createFileRoute } from '@tanstack/react-router'
import { NotificationsPane } from './-account-panes'

export const Route = createFileRoute('/kit/account/notifications')({
  component: NotificationsPane,
})
