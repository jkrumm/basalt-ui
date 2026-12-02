/**
 * `defaultPendingComponent`: shown after 300 ms of loading, and for at least 300 ms once shown, so a
 * fast route never flashes it. Without this component the router never arms that timer.
 *
 * Scaffold written by `basalt-ui init --locales` to `src/components/route-pending.tsx`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { useLingui } from '@lingui/react/macro'
import { EmptyState } from 'basalt-ui/page'

export function RoutePending() {
  const { t } = useLingui()
  return (
    <output>
      <EmptyState cause={t`Loading this page.`} />
    </output>
  )
}
