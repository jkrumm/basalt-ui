import { msg, plural } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useControl } from 'basalt-ui'
import { createFileRoute } from '@tanstack/react-router'
import { FlowCanvas, FlowChecklist, useFlow } from 'basalt-ui/cards'
import type { FlowCanvasProps } from 'basalt-ui/cards'
import { Facts, Page, PageAside, PageBar, Section, useSizeClass } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { label } from '../../demo/i18n'
import {
  AlarmClock,
  BadgeCheck,
  CalendarClock,
  CalendarOff,
  Clock,
  Euro,
  FilePlus,
  FileText,
  Funnel,
  Mail,
  PackageMinus,
  PackageSearch,
  PanelRight,
  Play,
  Plug,
  Tags,
  UserCheck,
  Zap,
} from 'lucide-react'
import type { ReactElement } from 'react'

/**
 * The panel's open state lives in the address, so a shared link opens the builder as it was left: docked
 * and open by default on a wide screen, a closed sheet on a phone, where the canvas is the page.
 */
const store = defineControls({
  id: 'ref-flow',
  scope: 'page',
  fields: { details: field.boolean(true), sheet: field.boolean(false) },
})

type FlowColumn = FlowCanvasProps['columns'][number]
type FlowEdge = NonNullable<FlowCanvasProps['edges']>[number]
type FlowIssue = NonNullable<FlowCanvasProps['issues']>[number]
type Translate = ReturnType<typeof useLingui>['t']

const groupMenu = (rename: string, remove: string) =>
  [
    { id: 'rename', label: rename, run: () => undefined },
    { id: 'remove', label: remove, run: () => undefined },
  ] as const

/** The reorder workflow of the parts inventory, one stage a column: a trigger, its conditions, an approval and the purchase order. */
const columnsOf = (t: Translate): FlowColumn[] => [
  {
    id: 'start',
    groups: [
      {
        id: 'trigger',
        title: t(msg`When`),
        icon: Zap,
        rows: [
          {
            id: 'below-minimum',
            title: t(msg`Stock drops under its minimum`),
            sub: t(msg`Any part in the main warehouse`),
            icon: PackageMinus,
          },
          { id: 'tagged', title: t(msg`Tagged Critical or Imported`), icon: Tags },
        ],
      },
      {
        id: 'schedule',
        title: t(msg`Schedule`),
        icon: CalendarClock,
        chip: { label: t(msg`Weekdays`) },
        rows: [
          {
            id: 'daily',
            title: t(msg`Every weekday at 07:00`),
            sub: t(msg`Berlin time`),
            icon: Clock,
          },
          { id: 'holidays', title: t(msg`Skip public holidays`), icon: CalendarOff },
        ],
      },
    ],
  },
  {
    id: 'decide',
    groups: [
      {
        id: 'conditions',
        title: t(msg`If`),
        icon: Funnel,
        chip: { label: t(msg`3 rules`) },
        menu: groupMenu(t(msg`Rename conditions`), t(msg`Remove conditions`)),
        rows: [
          {
            id: 'supplier-ok',
            title: t(msg`Supplier is Preferred or Approved`),
            sub: t(msg`Probation suppliers wait for a buyer`),
            icon: BadgeCheck,
          },
          { id: 'no-open-order', title: t(msg`No open order for the part`), icon: PackageSearch },
          { id: 'under-limit', title: t(msg`Order value under €5,000`), icon: Euro },
        ],
      },
    ],
  },
  {
    id: 'approve',
    groups: [
      {
        id: 'approval',
        title: t(msg`Approval`),
        icon: UserCheck,
        chip: { label: t(msg`Over €2,000`) },
        menu: groupMenu(t(msg`Rename approval`), t(msg`Remove approval`)),
        rows: [
          {
            id: 'buyer',
            title: t(msg`The part’s buyer approves`),
            sub: t(msg`Mara Okafor for bearings and seals`),
            icon: UserCheck,
          },
          {
            id: 'escalate',
            title: t(msg`Escalate after one working day`),
            sub: t(msg`To the purchasing lead`),
            icon: AlarmClock,
          },
        ],
      },
    ],
  },
  {
    id: 'act',
    groups: [
      {
        id: 'order',
        title: t(msg`Then`),
        icon: FileText,
        chip: { label: t(msg`3 steps`) },
        menu: groupMenu(t(msg`Rename steps`), t(msg`Remove steps`)),
        rows: [
          {
            id: 'draft-po',
            title: t(msg`Draft a purchase order`),
            sub: t(msg`The quantity set on the part`),
            icon: FilePlus,
          },
          {
            id: 'email',
            title: t(msg`Email the order to the supplier`),
            sub: t(msg`PDF attached`),
            icon: Mail,
          },
          {
            id: 'books',
            title: t(msg`Record the order in the accounts`),
            sub: t(msg`Accounting app not connected`),
            icon: Plug,
          },
        ],
      },
    ],
  },
]

const EDGES: FlowEdge[] = [
  { from: 'trigger', to: 'conditions' },
  { from: 'schedule', to: 'conditions' },
  { from: 'conditions', to: 'approval' },
  { from: 'approval', to: 'order' },
]

const issuesOf = (t: Translate): FlowIssue[] => [
  {
    id: 'books',
    label: t(msg`Connect the accounting app so step 3 can record the order`),
    hint: t(msg`Then · Record the order in the accounts`),
    on: { row: 'books' },
  },
]

/**
 * The reference builder: the reorder workflow on a canvas of group cards with connectors, the panel
 * docked beside it with the checklist and who owns the workflow. The one open issue (the accounting app is
 * not connected) marks its step, its group, the edge into the group and the checklist.
 */
function FlowRoute(): ReactElement {
  const { t } = useLingui()
  const columns = columnsOf(t)
  const issues = issuesOf(t)
  const count = issues.length
  const flow = useFlow({ id: 'ref-reorder' })
  const panel = useSizeClass() === 'compact' ? store.field.sheet : store.field.details
  const [open, setOpen] = useControl(panel)
  return (
    <Page area="ref-flow" fill>
      <PageBar
        actions={[
          { kind: 'text', id: 'state', text: t`Active`, mobile: 'hidden' },
          {
            id: 'details',
            label: open ? t`Hide details` : t`Show details`,
            icon: PanelRight,
            onClick: () => setOpen(!open),
          },
          // oxlint-disable-next-line basalt/inert-control -- reference page with no run to start; no basalt-ui gap
          { id: 'run', label: t`Run now`, icon: Play, primary: true, onClick: () => undefined },
        ]}
      />
      <div data-shot="flow" className="flex min-h-0 flex-1 flex-col">
        <FlowCanvas
          label={t`Reorder workflow`}
          flow={flow}
          columns={columns}
          edges={EDGES}
          issues={issues}
        />
      </div>
      <PageAside title={t`Workflow`} width={360} dock="always" state={panel}>
        <div className="flex flex-col gap-8">
          <Section title={t`${plural(count, { one: '# open issue', other: '# open issues' })}`}>
            <FlowChecklist flow={flow} issues={issues} />
          </Section>
          <Section title={t`Ownership`}>
            <Facts
              rows={[
                { label: t`Owner`, value: 'Jonas Lindqvist' },
                { label: t`Team`, value: 'Purchasing' },
                { label: t`Notifies`, value: 'The purchasing channel' },
              ]}
            />
          </Section>
        </div>
      </PageAside>
    </Page>
  )
}

export const Route = createFileRoute('/ref/flow')({
  staticData: { title: label(msg`Reorder workflow`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: FlowRoute,
})
