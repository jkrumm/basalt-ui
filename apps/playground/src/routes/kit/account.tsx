import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import {
  Outlet,
  createFileRoute,
  linkOptions,
  useNavigate,
  useRouterState,
} from '@tanstack/react-router'
import { InnerNav, Page, PageBar, SplitPage } from 'basalt-ui/page'
import { navTarget } from 'basalt-ui/router'
import { Bell, CreditCard, UserRound } from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'

/** Each section is a child route: the inner nav's items are typed targets, never a field. */
type Translate = ReturnType<typeof useLingui>['t']

const groupsOf = (t: Translate) => [
  {
    id: 'account',
    label: t(msg`Account`),
    items: [
      {
        id: 'profile',
        label: t(msg`Profile`),
        icon: UserRound,
        href: navTarget(linkOptions({ to: '/kit/account/profile' })),
      },
      {
        id: 'notifications',
        label: t(msg`Notifications`),
        icon: Bell,
        href: navTarget(linkOptions({ to: '/kit/account/notifications' })),
        badge: { dot: true as const },
      },
      {
        id: 'billing',
        label: t(msg`Billing`),
        icon: CreditCard,
        href: navTarget(linkOptions({ to: '/kit/account/billing' })),
      },
    ],
  },
]

/**
 * Settings on routes: a layout route whose sections are child routes, so reload, Back and a copied
 * link keep the section, and the router marks the current one. A narrow container shows the list
 * until a section is open, then the section with a way back to the list.
 */
function AccountLayout(): ReactElement {
  const { t } = useLingui()
  const navigate = useNavigate()
  const selected = useRouterState({
    select: (s) => s.location.pathname.replace(/\/$/, '') !== '/kit/account',
  })
  return (
    <Page area="kit-account">
      <PageBar title={t`Account settings`} />
      <SplitPage
        selected={selected}
        onBack={() => void navigate({ to: '/kit/account' })}
        backLabel={t`Account settings`}
        list={() => <InnerNav label={t`Account settings`} groups={groupsOf(t)} />}
        detail={() => <Outlet />}
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/account')({
  staticData: { title: label(msg`Account settings`) },
  component: AccountLayout,
})
