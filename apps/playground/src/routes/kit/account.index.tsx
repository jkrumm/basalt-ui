import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { EmptyState } from 'basalt-ui/page'
import type { ReactElement } from 'react'

function AccountIndex(): ReactElement {
  const { t } = useLingui()
  return <EmptyState cause={t`Pick a section to see its settings.`} tier="section" />
}

export const Route = createFileRoute('/kit/account/')({
  component: AccountIndex,
})
