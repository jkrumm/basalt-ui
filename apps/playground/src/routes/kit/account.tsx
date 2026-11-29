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

/** Each section is a child route: the inner nav's items are typed targets, never a field. */
const GROUPS = [
  {
    id: 'account',
    label: 'Account',
    items: [
      {
        id: 'profile',
        label: 'Profile',
        icon: UserRound,
        href: navTarget(linkOptions({ to: '/kit/account/profile' })),
      },
      {
        id: 'notifications',
        label: 'Notifications',
        icon: Bell,
        href: navTarget(linkOptions({ to: '/kit/account/notifications' })),
        badge: { dot: true as const },
      },
      {
        id: 'billing',
        label: 'Billing',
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
  const navigate = useNavigate()
  const selected = useRouterState({
    select: (s) => s.location.pathname.replace(/\/$/, '') !== '/kit/account',
  })
  return (
    <Page area="kit-account">
      <PageBar title="Account settings" />
      <SplitPage
        selected={selected}
        onBack={() => void navigate({ to: '/kit/account' })}
        backLabel="Account settings"
        list={() => <InnerNav label="Account settings" groups={GROUPS} />}
        detail={() => <Outlet />}
      />
    </Page>
  )
}

export const Route = createFileRoute('/kit/account')({
  staticData: { title: 'Account settings' },
  component: AccountLayout,
})
