/**
 * The playground's navigation: ONE typed `defineNav` declaration, and the only place a destination
 * is stated. `AppShell nav={NAV}` in `routes/__root.tsx` projects it onto the rail, the phone
 * section bar, the breadcrumb and the document title.
 *
 * `defineNav` wraps TanStack's `linkOptions`, so every `to` rides the router's validator against the
 * generated route tree. It is PURE (no registration, no global), so this file imports nothing from
 * `routes/` and either side can read it without a cycle.
 *
 * Ten destinations in one section: the landing page, then one page per way of using v3. Every other
 * page is reached by URL: `/ref/suppliers/$id`, `/ref/notes`, `/ref/schedule`, `/ref/flow`,
 * `/kit/content`, `/kit/states`, the form pages (`/kit/forms/{inputs,choices,lists,dates,buttons}`,
 * `/kit/account`), `/kit/{controls,aside,peek,overlays,projects,chain,tree,tree-record}`,
 * `/kit/{avatars,cells,frames,prospects}`, `/kit/panel-rail` (a screen's own frame, drawn bare) and
 * `/kit/top-layout`. Trial builds and test fixtures have no entry either
 * (apps/playground/src/AGENTS.md). `/sign-in` and `/register` are drawn outside the shell
 * (`auth/stub.ts` lists them) and are linked from the landing page. Settings is also the shell's
 * `settings` menu.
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
      id: 'tour',
      label: label(msg`Tour`),
      items: [
        {
          id: 'home',
          label: label(msg`Start`),
          icon: Compass,
          link: linkOptions({ to: '/' }),
        },
        {
          id: 'ref-parts',
          label: label(msg`Parts`),
          icon: Boxes,
          link: linkOptions({ to: '/ref/parts' }),
        },
        {
          id: 'table',
          label: label(msg`Ledger`),
          icon: Table,
          link: linkOptions({ to: '/table' }),
        },
        {
          id: 'board',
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
  ],
})
