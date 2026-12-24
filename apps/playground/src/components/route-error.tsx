/**
 * `defaultErrorComponent`: branches on a structural `status` (any error that carries a numeric one,
 * as an API client's does): 403 is forbidden, 401 sends the user to the session path, anything
 * else is the crash copy with a retry.
 *
 * Scaffold written by `basalt-ui init` to `src/components/route-error.tsx`. This file is yours — `basalt-ui sync` will not overwrite it.
 */
import { useLingui } from '@lingui/react/macro'
import { linkOptions } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'
import { EmptyState, Page, PageBar } from 'basalt-ui/page'
import { navTarget, useRouteRetry } from 'basalt-ui/router'

/** The session path: where a 401 goes. Change it to the app's sign-in route. */
const SIGN_IN = navTarget(linkOptions({ to: '/sign-in' }))

function statusOf(error: unknown): number | undefined {
  if (typeof error !== 'object' || error === null || !('status' in error)) return undefined
  return typeof error.status === 'number' ? error.status : undefined
}

export function RouteError({ error, reset }: ErrorComponentProps) {
  const { t } = useLingui()
  const retry = useRouteRetry(reset)
  const status = statusOf(error)
  // The bar names the screen once, as every page does: the shell's crumb and title, the `h1`.
  if (status === 403)
    return (
      <Page>
        <PageBar title={t`No access`} />
        <EmptyState cause={t`You do not have access to this page.`} />
      </Page>
    )
  if (status === 401)
    return (
      <Page>
        <PageBar title={t`Signed out`} />
        <EmptyState
          cause={t`Your session ended. Sign in again to continue.`}
          action={{ label: t`Sign in`, href: SIGN_IN }}
        />
      </Page>
    )
  return (
    <Page>
      <PageBar title={t`Something went wrong`} />
      <EmptyState
        cause={t`Something went wrong loading this page. Try again.`}
        action={{ label: t`Try again`, onClick: retry }}
      />
    </Page>
  )
}
