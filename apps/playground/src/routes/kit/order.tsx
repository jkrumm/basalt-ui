import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { cn, useControl } from 'basalt-ui'
import { OrderGraph } from 'basalt-ui/cards'
import { filter, filters } from 'basalt-ui/controls'
import { Page, PageBar, Section } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'
import { TASKS } from '../../demo/plan-chain'
import type { TaskState } from '../../demo/plan-chain'

const REGIONS = ['Europe', 'America', 'Asia', 'Africa', 'Oceania', 'Nordics', 'Japan']

/** The chain demo's tasks, once per region until `count` steps; a region starts after the last. */
const plan = (count: number) =>
  Array.from({ length: count }, (_, i) => {
    const round = Math.floor(i / TASKS.length)
    const task = TASKS[i % TASKS.length]
    const loose = count > TASKS.length && i === count - 1
    const before = task?.id === 'T-101' && round > 0 ? [`${round - 1}-T-113`] : []
    return {
      id: `${round}-${task?.id}`,
      name: task?.title ?? '',
      chapter: count > 40 ? REGIONS[round] : undefined,
      state: task?.state ?? 'waiting',
      waitsOn: loose ? [] : [...before, ...(task?.waitsOn ?? []).map((id) => `${round}-${id}`)],
    }
  })

const PLANS = { small: [plan(5), plan(17)], large: [plan(98)] }

const store = defineControls({
  id: 'kit-order',
  scope: 'page',
  fields: {
    size: field
      .enum(['small', 'large'], 'small')
      .labels({ small: label(msg`5 and 17 steps`), large: label(msg`98 steps`) }),
  },
})

const MARKS: Record<TaskState, string> = {
  running: 'bg-foreground',
  queued: 'border-2 border-foreground',
  done: 'bg-muted-foreground',
  waiting: 'border border-muted-foreground',
}

/** Three plans, read by what each step waits for: columns where they fit, a list where not. */
function OrderRoute(): ReactElement {
  const { t } = useLingui()
  const [size] = useControl(store.field.size)
  const [picked, setPicked] = useState<string>()
  return (
    <Page area="kit-order">
      <PageBar controls={filters([filter(store.field.size, t`Plan`, { as: 'segmented' })])} />
      {PLANS[size].map((steps) => {
        const count = steps.length
        const title = t`A plan of ${count} steps`
        return (
          <Section key={count} title={title}>
            <OrderGraph
              label={title}
              nodes={steps}
              getId={(s) => s.id}
              waitsOn={(s) => s.waitsOn}
              step={(s) => ({
                name: s.name,
                chapter: s.chapter,
                detail: picked === `${count}:${s.id}` ? t`Picked` : undefined,
              })}
              mark={(s) => <span className={cn('size-2.5 rounded-full', MARKS[s.state])} />}
              onPress={(s) => setPicked(`${count}:${s.id}`)}
              menu={(s) => [
                {
                  id: 'copy',
                  label: t`Copy name`,
                  run: () => void navigator.clipboard?.writeText(s.name),
                },
              ]}
            />
          </Section>
        )
      })}
    </Page>
  )
}

export const Route = createFileRoute('/kit/order')({
  staticData: { title: label(msg`Order of work`) },
  validateSearch: store.validateSearch,
  search: { middlewares: store.middlewares },
  component: OrderRoute,
})
