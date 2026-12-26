import { plural, t } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { useFormat } from 'basalt-ui'
import type { ListItems } from 'basalt-ui/ui/combobox'
import { Bot, Factory, Package, Sparkles, Zap } from 'lucide-react'
import type {
  Decision,
  MentionTarget,
  Turn,
} from '../../../../packages/basalt-ui/blocks/assistant/model'
import { PARTS, SUPPLIERS } from './ref-inventory'

/**
 * The assistant reference page's demo data: two exchanges over the inventory (one answered and
 * folded, one waiting on an order approval), what `@` lists and the models the picker offers.
 */

const lowBearings = PARTS.filter((p) => p.category === 'bearings' && p.stock !== 'in-stock').slice(
  0,
  3,
)
const nordlager = SUPPLIERS.find((s) => s.name === 'Nordlager Bearings') ?? SUPPLIERS[0]!
const kaneda = SUPPLIERS.find((s) => s.name === 'Kaneda Precision') ?? SUPPLIERS[0]!
/** The one order covers what Nordlager supplies; the rest of the answer stays open. */
const ordered = lowBearings.filter((p) => p.supplierId === nordlager.id)
const orderedCount = ordered.length

/**
 * The two seeded exchanges in the active language: a tour stop reads no English. SKUs, the supplier and
 * the figures are records and stay.
 */
export function useSeedTurns(): readonly Turn[] {
  const { t } = useLingui()
  const format = useFormat()
  const count = lowBearings.length
  const supplier = nordlager.name
  const days = nordlager.leadDays
  const otherSupplier = kaneda.name
  const otherDays = kaneda.leadDays
  /** A due day as `Nov 29`, held on one line. */
  const dueOf = (day: string): string =>
    format.date(Date.parse(`${day}T00:00:00Z`), 'day').replace(' ', '\u00a0')
  const table = [
    `| ${t`Part`} | ${t`Supplier`} | ${t`Stock`} | ${t`Due`} |`,
    '| --- | --- | ---: | ---: |',
    ...lowBearings.map(
      (p) => `| ${p.sku} | ${p.supplier} | ${p.onHand} | ${dueOf(p.nextDelivery)} |`,
    ),
  ].join('\n')
  const short = plural(count, {
    one: '# bearing runs short before its next delivery lands:',
    other: '# bearings run short before their next delivery lands:',
  })
  const source = t`The quoted lead time is ${days} days at **${supplier}** and ${otherDays} days at **${otherSupplier}**.`

  return [
    {
      id: 't1',
      from: 'user',
      parts: [{ type: 'text', text: t`Which bearings run out before their next delivery?` }],
    },
    {
      id: 't2',
      from: 'assistant',
      parts: [
        {
          type: 'reasoning',
          text: t`Bearings below their reorder point first, then the due day of each one’s next delivery against the daily draw.`,
        },
        {
          type: 'tool-stock_lookup',
          toolCallId: 'c1',
          state: 'output-available',
          input: { category: 'bearings', below: 'reorder' },
          output: { count },
        },
        {
          type: 'tool-deliveries',
          toolCallId: 'c2',
          state: 'output-available',
          input: { parts: lowBearings.map((p) => p.sku) },
          output: {},
        },
        { type: 'text', text: `${short}\n\n${table}\n\n${source}` },
      ],
    },
    {
      id: 't3',
      from: 'user',
      parts: [{ type: 'text', text: t`Reorder the ones from @${supplier}, in one order.` }],
    },
    {
      id: 't4',
      from: 'assistant',
      parts: [
        {
          type: 'reasoning',
          text: plural(orderedCount, {
            one: 'One supplier, so one purchase order with # line, topped up to twice its reorder point.',
            other:
              'One supplier, so one purchase order with # lines, each topped up to twice its reorder point.',
          }),
        },
        {
          type: 'tool-place_order',
          toolCallId: 'c3',
          state: 'approval-requested',
          approval: { id: 'a1' },
          input: {
            supplier: nordlager.id,
            lines: ordered.map((p) => ({ sku: p.sku, qty: p.reorderAt * 2 })),
          },
        },
        { type: 'text', text: t`The order is drafted. Nothing goes out without your approval.` },
      ],
    },
  ]
}

/** The turns with one request answered, as `addToolApprovalResponse` leaves them; no server settles it. */
export function answerApproval(turns: readonly Turn[], { id, approved }: Decision): Turn[] {
  return turns.map((turn) => ({
    ...turn,
    parts: turn.parts.map((part) =>
      'toolCallId' in part && part.approval?.id === id
        ? { ...part, state: 'approval-responded', approval: { id, approved } }
        : part,
    ),
  }))
}

const SUPPLIER_OPTIONS = SUPPLIERS.map((s) => ({
  value: { kind: 'supplier', id: s.id } satisfies MentionTarget,
  label: s.name,
  description: `${s.city}, ${s.country}`,
  icon: Factory,
}))

const PART_OPTIONS = PARTS.map((p) => ({
  value: { kind: 'part', id: p.id } satisfies MentionTarget,
  label: p.name,
  hint: p.sku,
  icon: Package,
}))

/** `@` asks this loader: suppliers and parts matching the typed text, grouped, eight of each. */
export async function mentionLoader(query: string): Promise<ListItems<MentionTarget>> {
  const q = query.trim().toLowerCase()
  const hit = (label: string, extra = ''): boolean =>
    q === '' || label.toLowerCase().includes(q) || extra.toLowerCase().includes(q)
  const groups = [
    { label: t`Suppliers`, options: SUPPLIER_OPTIONS.filter((o) => hit(o.label)).slice(0, 8) },
    { label: t`Parts`, options: PART_OPTIONS.filter((o) => hit(o.label, o.hint)).slice(0, 8) },
  ]
  return groups.filter((group) => group.options.length > 0)
}

export const MODELS: ListItems<string> = [
  {
    get label() {
      return t`Fast`
    },
    options: [
      {
        value: 'swift-2',
        // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
        label: 'Swift 2',
        get description() {
          return t`Quick answers, short context`
        },
        icon: Zap,
      },
      {
        value: 'swift-2-mini',
        // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
        label: 'Swift 2 mini',
        get description() {
          return t`Cheapest, for lookups`
        },
        icon: Zap,
      },
    ],
  },
  {
    get label() {
      return t`Deep`
    },
    options: [
      {
        value: 'atlas-4',
        // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
        label: 'Atlas 4',
        get description() {
          return t`Plans and multi-step work`
        },
        icon: Sparkles,
      },
      {
        value: 'atlas-4-long',
        // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
        label: 'Atlas 4 Long',
        get description() {
          return t`Whole order histories`
        },
        icon: Sparkles,
      },
    ],
  },
  {
    get label() {
      return t`On site`
    },
    options: [
      {
        value: 'ollie-8b',
        // oxlint-disable-next-line basalt/label-literal -- demo fixture data the page shows as written; it binds no catalogue; no basalt-ui gap
        label: 'Ollie 8B',
        get description() {
          return t`Runs on the plant server`
        },
        icon: Bot,
      },
    ],
  },
]
