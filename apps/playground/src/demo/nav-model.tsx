/**
 * The playground's navigation: ONE typed `defineNav` declaration, and the only place a destination
 * is stated. `AppShell nav={NAV}` in `routes/__root.tsx` projects it onto the rail, the phone
 * section bar, the breadcrumb and the document title.
 *
 * `defineNav` wraps TanStack's `linkOptions`, so every `to` rides the router's validator against the
 * generated route tree. It is PURE (no registration, no global), so this file imports nothing from
 * `routes/` and either side can read it without a cycle.
 *
 * Two sections. "Examples" holds ten destinations: the landing page, then one page per way of using
 * v3. The second holds "All pages" (`routes/all.tsx`), which links every other page
 * (`demo/all-pages.ts`). The four items marked `mobile: 'slot'` are the phone bar's: with two
 * sections and no mark the bar would name the sections instead. Trial builds and test fixtures are on neither
 * (apps/playground/src/AGENTS.md). `/sign-in` and `/register` are drawn outside the shell
 * (`auth/stub.ts` lists them). Settings is also the shell's `settings` menu.
 */
import { msg } from '@lingui/core/macro'
import { linkOptions } from '@tanstack/react-router'
import { defineNav } from 'basalt-ui/router'
import {
  Boxes,
  ChartLine,
  Compass,
  Kanban,
  LayoutDashboard as Dashboard,
  LayoutList,
  Mail,
  MessagesSquare,
  SlidersHorizontal as Sliders,
  Table,
  TextCursorInput as Form,
} from 'lucide-react'
import { label } from './i18n'

export const NAV = defineNav({
  sections: [
    {
      id: 'examples',
      label: label(msg`Examples`),
      items: [
        {
          id: 'home',
          mobile: 'slot',
          label: label(msg`Start`),
          icon: Compass,
          link: linkOptions({ to: '/' }),
        },
        {
          id: 'ref-parts',
          mobile: 'slot',
          label: label(msg`Parts`),
          icon: Boxes,
          link: linkOptions({ to: '/ref/parts' }),
        },
        {
          id: 'table',
          mobile: 'slot',
          label: label(msg`Ledger`),
          icon: Table,
          link: linkOptions({ to: '/table' }),
        },
        {
          id: 'board',
          mobile: 'slot',
          label: label(msg`Board`),
          icon: Kanban,
          link: linkOptions({ to: '/kit/board' }),
        },
        {
          id: 'dashboard',
          label: label(msg`Dashboard`),
          icon: Dashboard,
          link: linkOptions({ to: '/kit/dashboard' }),
        },
        {
          id: 'charts',
          label: label(msg`Charts`),
          icon: ChartLine,
          link: linkOptions({ to: '/charts' }),
        },
        {
          id: 'forms',
          label: label(msg`Forms`),
          icon: Form,
          link: linkOptions({ to: '/kit/forms/whole' }),
        },
        {
          id: 'ref-settings',
          label: label(msg`Settings`),
          icon: Sliders,
          link: linkOptions({ to: '/ref/settings' }),
        },
        {
          id: 'ref-mail',
          label: label(msg`Mail`),
          icon: Mail,
          link: linkOptions({ to: '/ref/mail' }),
        },
        {
          id: 'ref-assistant',
          label: label(msg`Assistant`),
          icon: MessagesSquare,
          link: linkOptions({ to: '/ref/assistant' }),
        },
      ],
    },
    {
      id: 'index',
      label: label(msg`Index`),
      items: [
        {
          id: 'all',
          label: label(msg`All pages`),
          icon: LayoutList,
          link: linkOptions({ to: '/all' }),
        },
      ],
    },
  ],
})
