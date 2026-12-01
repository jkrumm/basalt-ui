/**
 * The playground's navigation: ONE typed `defineNav` declaration, and the only place a destination
 * is stated. `AppShell nav={NAV}` in `routes/__root.tsx` projects it onto the rail, the phone
 * section bar, the breadcrumb and the document title.
 *
 * `defineNav` wraps TanStack's `linkOptions`, so every `to` rides the router's validator against the
 * generated route tree. It is PURE (no registration, no global), so this file imports nothing from
 * `routes/` and either side can read it without a cycle.
 *
 * Destinations: the Tour first (the landing page and its stops, in order; `demo/tour.ts` holds each stop's line),
 * then the Reference pages and the Kit (one page per capability), each folded until opened. The Forms stop opens a section column: the controls in their states and the
 * route-backed account settings. Trial builds and test fixtures have no entry (apps/playground/src/AGENTS.md);
 * /kit/avatars, /kit/cells, /kit/frames, /kit/prospects and /kit/top-layout have none either, to hold the 30-entry cap, and are reached by URL. /sign-in and /register
 * are drawn outside the shell (`auth/stub.ts` lists them) and are linked from the landing page.
 * Settings is the shell's `settings` menu, not a nav item.
 */
import { msg } from '@lingui/core/macro'
import { linkOptions } from '@tanstack/react-router'
import { defineNav } from 'basalt-ui/router'
import {
  Boxes,
  CalendarDays,
  ChartLine,
  Compass,
  Factory,
  FileText,
  FolderTree,
  Kanban,
  Notebook,
  LayoutDashboard as Dashboard,
  Layers,
  Mail,
  MessagesSquare,
  PanelLeft as Layout,
  PanelRight as Panel,
  SlidersHorizontal as Sliders,
  Table,
  TextCursorInput as Form,
  Workflow,
} from 'lucide-react'
import { label } from './i18n'

export const NAV = defineNav({
  sections: [
    // The tour: the landing page, then one page per way of using v3, in the order the landing lists them.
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
          id: 'ref-supplier',
          label: label(msg`Supplier`),
          icon: Factory,
          link: linkOptions({ to: '/ref/suppliers/$id', params: { id: 'sup-1' } }),
        },
        {
          id: 'ref-settings',
          label: label(msg`Settings`),
          icon: Sliders,
          link: linkOptions({ to: '/ref/settings' }),
        },
        // A section column: the whole forms are the item's page, the controls and the routed
        // settings its column, with a typed footer from `AppShell columnFooter`.
        {
          id: 'forms',
          label: label(msg`Forms`),
          icon: Form,
          link: linkOptions({ to: '/kit/forms/whole' }),
          sections: [
            {
              id: 'forms-controls',
              label: label(msg`Controls`),
              items: [
                {
                  id: 'kit-forms-inputs',
                  label: label(msg`Inputs and states`),
                  link: linkOptions({ to: '/kit/forms/inputs' }),
                },
                {
                  id: 'kit-forms-choices',
                  label: label(msg`Choices`),
                  link: linkOptions({ to: '/kit/forms/choices' }),
                },
                {
                  id: 'kit-forms-lists',
                  label: label(msg`Option lists`),
                  link: linkOptions({ to: '/kit/forms/lists' }),
                },
                {
                  id: 'kit-forms-dates',
                  label: label(msg`Dates and numbers`),
                  link: linkOptions({ to: '/kit/forms/dates' }),
                },
                {
                  id: 'kit-forms-buttons',
                  label: label(msg`Buttons`),
                  link: linkOptions({ to: '/kit/forms/buttons' }),
                },
              ],
            },
            {
              id: 'forms-pages',
              label: label(msg`Pages`),
              items: [
                {
                  id: 'kit-account',
                  label: label(msg`Account settings`),
                  link: linkOptions({ to: '/kit/account' }),
                },
              ],
            },
          ],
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
          id: 'content',
          label: label(msg`Content`),
          icon: FileText,
          link: linkOptions({ to: '/kit/content' }),
        },
        {
          id: 'states',
          label: label(msg`States`),
          icon: Layers,
          link: linkOptions({ to: '/kit/states' }),
        },
      ],
    },
    // The reference pages: one inventory domain built only from shipped parts, one page per archetype.
    {
      id: 'reference',
      label: label(msg`Reference`),
      collapsible: true,
      defaultCollapsed: true,
      items: [
        {
          id: 'ref-notes',
          label: label(msg`Notes`),
          icon: Notebook,
          link: linkOptions({ to: '/ref/notes' }),
        },
        {
          id: 'ref-mail',
          label: label(msg`Mail`),
          icon: Mail,
          link: linkOptions({ to: '/ref/mail' }),
        },
        {
          id: 'ref-schedule',
          label: label(msg`Schedule`),
          icon: CalendarDays,
          link: linkOptions({ to: '/ref/schedule' }),
        },
        {
          id: 'ref-flow',
          label: label(msg`Reorder workflow`),
          icon: Workflow,
          link: linkOptions({ to: '/ref/flow' }),
        },
        {
          id: 'ref-assistant',
          label: label(msg`Assistant`),
          icon: MessagesSquare,
          link: linkOptions({ to: '/ref/assistant' }),
        },
      ],
    },
    // The kit, one destination per capability no tour stop shows: what the owner and an agent read as the reference.
    {
      id: 'kit',
      label: label(msg`Kit`),
      collapsible: true,
      defaultCollapsed: true,
      items: [
        {
          id: 'kit-controls',
          label: label(msg`Page controls`),
          icon: Sliders,
          link: linkOptions({ to: '/kit/controls' }),
        },
        {
          id: 'kit-aside',
          label: label(msg`Inspector aside`),
          icon: Panel,
          link: linkOptions({ to: '/kit/aside' }),
        },
        {
          id: 'kit-peek',
          label: label(msg`Peek`),
          icon: Panel,
          link: linkOptions({ to: '/kit/peek' }),
        },
        {
          id: 'kit-overlays',
          label: label(msg`Overlays`),
          icon: Layout,
          link: linkOptions({ to: '/kit/overlays' }),
        },
        {
          id: 'kit-projects',
          label: label(msg`Projects (monitoring)`),
          icon: Table,
          link: linkOptions({ to: '/kit/projects' }),
        },
        {
          id: 'kit-chain',
          label: label(msg`Dependency chain`),
          icon: Workflow,
          link: linkOptions({ to: '/kit/chain' }),
        },
        {
          id: 'kit-tree',
          label: label(msg`Tree`),
          icon: FolderTree,
          link: linkOptions({ to: '/kit/tree' }),
        },
        {
          id: 'kit-tree-record',
          label: label(msg`Tree and record`),
          icon: FolderTree,
          link: linkOptions({ to: '/kit/tree-record' }),
        },
      ],
    },
  ],
})
