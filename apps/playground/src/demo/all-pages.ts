/**
 * Every demo page outside the rail's examples, grouped. `routes/all.tsx` draws the list and the
 * command palette searches it by title; a new page without a nav entry gets a line here
 * (`kit-routes.test.tsx` holds it).
 */
import { msg } from '@lingui/core/macro'
import type { MessageDescriptor } from '@lingui/core'
import { linkOptions } from '@tanstack/react-router'
import { navTarget } from 'basalt-ui/router'
import type { LinkHref } from 'basalt-ui'

export type DemoPage = { title: MessageDescriptor; about: MessageDescriptor; href: LinkHref }

export const ALL_PAGES: readonly { heading: MessageDescriptor; pages: readonly DemoPage[] }[] = [
  {
    heading: msg`Tables and records`,
    pages: [
      {
        title: msg`Notes`,
        about: msg`A list of notes, with the open one beside it.`,
        href: navTarget(linkOptions({ to: '/ref/notes' })),
      },
      {
        title: msg`Schedule`,
        about: msg`A week of deliveries and calls, with each entry at its own address.`,
        href: navTarget(linkOptions({ to: '/ref/schedule' })),
      },
      {
        title: msg`Belt`,
        about: msg`Stations with one square per change, and meters on one line.`,
        href: navTarget(linkOptions({ to: '/kit/belt' })),
      },
      {
        title: msg`Dependency chain`,
        about: msg`One set of tasks as a chain, a nested table and a flat table.`,
        href: navTarget(linkOptions({ to: '/kit/chain' })),
      },
      {
        title: msg`Order of work`,
        about: msg`Plans of 5, 17 and 98 steps, by what each step waits for.`,
        href: navTarget(linkOptions({ to: '/kit/order' })),
      },
      {
        title: msg`Tree`,
        about: msg`A file tree with icons, colors, sorting and favorites.`,
        href: navTarget(linkOptions({ to: '/kit/tree' })),
      },
      {
        title: msg`Tree and record`,
        about: msg`Accounts as a tree on a record page.`,
        href: navTarget(linkOptions({ to: '/kit/tree-record' })),
      },
      {
        title: msg`Projects`,
        about: msg`A wide project table with ten columns.`,
        href: navTarget(linkOptions({ to: '/kit/projects' })),
      },
      {
        title: msg`Prospects`,
        about: msg`Counted tiles and tabs that filter a table of companies.`,
        href: navTarget(linkOptions({ to: '/kit/prospects' })),
      },
      {
        title: msg`Own cells`,
        about: msg`Table cells the app draws itself, still sortable and filterable.`,
        href: navTarget(linkOptions({ to: '/kit/cells' })),
      },
      {
        title: msg`Page controls`,
        about: msg`View tabs and filters over a table of photos.`,
        href: navTarget(linkOptions({ to: '/kit/controls' })),
      },
      {
        title: msg`Photo grid`,
        about: msg`50,000 photos by day, to select, open and drag into an album.`,
        href: navTarget(linkOptions({ to: '/kit/photo-grid' })),
      },
    ],
  },
  {
    heading: msg`Charts and dashboards`,
    pages: [
      {
        title: msg`Series figures`,
        about: msg`Figures that wear the colors of their lines in the chart.`,
        href: navTarget(linkOptions({ to: '/kit/series-figures' })),
      },
      {
        title: msg`Frames`,
        about: msg`The regions of a card in their loading, empty and error states.`,
        href: navTarget(linkOptions({ to: '/kit/frames' })),
      },
      {
        title: msg`Looks`,
        about: msg`Today’s design beside a proposed one, on the same parts.`,
        href: navTarget(linkOptions({ to: '/kit/looks' })),
      },
    ],
  },
  {
    heading: msg`Forms`,
    pages: [
      {
        title: msg`Inputs and states`,
        about: msg`Text fields and selects in every state.`,
        href: navTarget(linkOptions({ to: '/kit/forms/inputs' })),
      },
      {
        title: msg`Choices`,
        about: msg`Selects, segmented controls, radios and checkboxes.`,
        href: navTarget(linkOptions({ to: '/kit/forms/choices' })),
      },
      {
        title: msg`Option lists`,
        about: msg`Fields that pick from long or slow lists.`,
        href: navTarget(linkOptions({ to: '/kit/forms/lists' })),
      },
      {
        title: msg`Dates and numbers`,
        about: msg`Date pickers, sliders and number formats.`,
        href: navTarget(linkOptions({ to: '/kit/forms/dates' })),
      },
      {
        title: msg`Buttons`,
        about: msg`Button variants, sizes, states and groups.`,
        href: navTarget(linkOptions({ to: '/kit/forms/buttons' })),
      },
      {
        title: msg`Reorder workflow`,
        about: msg`A workflow drawn on a canvas, with a panel of open issues.`,
        href: navTarget(linkOptions({ to: '/ref/flow' })),
      },
    ],
  },
  {
    heading: msg`Shell and overlays`,
    pages: [
      {
        title: msg`Overlays`,
        about: msg`Lists and pickers as popups on a desktop and sheets on a phone.`,
        href: navTarget(linkOptions({ to: '/kit/overlays' })),
      },
      {
        title: msg`Acts`,
        about: msg`One list of acts in a row menu, a panel's foot and the command palette.`,
        href: navTarget(linkOptions({ to: '/kit/acts' })),
      },
      {
        title: msg`Question card`,
        about: msg`One matter asked of a person, with a proposed answer.`,
        href: navTarget(linkOptions({ to: '/kit/question' })),
      },
      {
        title: msg`Peek`,
        about: msg`A record opened over the list it came from.`,
        href: navTarget(linkOptions({ to: '/kit/peek' })),
      },
      {
        title: msg`Inspector aside`,
        about: msg`The facts of the selected row in a side panel.`,
        href: navTarget(linkOptions({ to: '/kit/aside' })),
      },
      {
        title: msg`Panel rail`,
        about: msg`A screen with its own frame and a rail of panels.`,
        href: navTarget(linkOptions({ to: '/kit/panel-rail' })),
      },
      {
        title: msg`Roomy page`,
        about: msg`A page head, ruled sections and an 8 to 4 split with more room.`,
        href: navTarget(linkOptions({ to: '/kit/roomy' })),
      },
      {
        title: msg`Section grid`,
        about: msg`Cards placed by width and sequence from a list.`,
        href: navTarget(linkOptions({ to: '/kit/section-grid' })),
      },
      {
        title: msg`Chat foot`,
        about: msg`Filter chips, a connection sign with acts and a toast above the writing box.`,
        href: navTarget(linkOptions({ to: '/kit/chat-foot' })),
      },
      {
        title: msg`Top layout`,
        about: msg`The same navigation as a row in the header.`,
        href: navTarget(linkOptions({ to: '/kit/top-layout' })),
      },
      {
        title: msg`Rail list`,
        about: msg`A list of products and chats in the rail, with signs and menus.`,
        href: navTarget(linkOptions({ to: '/kit/rail-list' })),
      },
      {
        title: msg`States`,
        about: msg`What a page shows while loading, empty or failed.`,
        href: navTarget(linkOptions({ to: '/kit/states' })),
      },
    ],
  },
  {
    heading: msg`Text and files`,
    pages: [
      {
        title: msg`Content`,
        about: msg`An article with headings, code and callouts.`,
        href: navTarget(linkOptions({ to: '/kit/content' })),
      },
      {
        title: msg`Changed files`,
        about: msg`Code and configuration changes, line by line.`,
        href: navTarget(linkOptions({ to: '/kit/diff' })),
      },
      {
        title: msg`Avatars`,
        about: msg`Faces, stacks and titles for people and objects.`,
        href: navTarget(linkOptions({ to: '/kit/avatars' })),
      },
    ],
  },
  {
    heading: msg`Rebuilt references`,
    pages: [
      {
        title: msg`Reliability index`,
        about: msg`Error budgets of services, with the ones that page.`,
        href: navTarget(linkOptions({ to: '/kit/reach/slo' })),
      },
      {
        title: msg`Campaign performance`,
        about: msg`Ad campaigns against their budget and return target.`,
        href: navTarget(linkOptions({ to: '/kit/reach/campaigns' })),
      },
      {
        title: msg`Service visits`,
        about: msg`Contractor visits for kitchens over three weeks.`,
        href: navTarget(linkOptions({ to: '/kit/reach/service-visits' })),
      },
      {
        title: msg`Product KPIs`,
        about: msg`Products against their sales, margin and discount limits.`,
        href: navTarget(linkOptions({ to: '/kit/reach/product-kpis' })),
      },
      {
        title: msg`Prospects`,
        about: msg`Companies to call this week, by buying intent.`,
        href: navTarget(linkOptions({ to: '/kit/reach/prospects' })),
      },
      {
        title: msg`Inbound leads`,
        about: msg`Leads from forms, chat and demo requests.`,
        href: navTarget(linkOptions({ to: '/kit/reach/inbound-leads' })),
      },
      {
        title: msg`Floor price`,
        about: msg`A price floor over time, with an alert.`,
        href: navTarget(linkOptions({ to: '/kit/reach/floor-price' })),
      },
      {
        title: msg`Job health tiles`,
        about: msg`Scheduled jobs at the start of a shift.`,
        href: navTarget(linkOptions({ to: '/kit/reach/job-tiles' })),
      },
      {
        title: msg`Run history`,
        about: msg`Which jobs are failing, since when and how slow.`,
        href: navTarget(linkOptions({ to: '/kit/reach/run-history' })),
      },
      {
        title: msg`Energy`,
        about: msg`A home’s car charging, power price and solar share.`,
        href: navTarget(linkOptions({ to: '/kit/reach/energy' })),
      },
    ],
  },
  {
    heading: msg`Account`,
    pages: [
      {
        title: msg`Account settings`,
        about: msg`Profile, notifications and billing, each at its own address.`,
        href: navTarget(linkOptions({ to: '/kit/account' })),
      },
      {
        title: msg`Sign in`,
        about: msg`The demo signs in with demo and demo.`,
        href: navTarget(linkOptions({ to: '/sign-in' })),
      },
      {
        title: msg`Register`,
        about: msg`A form that creates an account in the demo.`,
        href: navTarget(linkOptions({ to: '/register' })),
      },
    ],
  },
]
