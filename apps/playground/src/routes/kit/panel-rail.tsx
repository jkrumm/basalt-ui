import { msg } from '@lingui/core/macro'
import { Plural, Trans, useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { useControl } from 'basalt-ui'
import { PanelRail, useRailLink } from 'basalt-ui/page'
import type { RailPanel } from 'basalt-ui/page'
import { defineControls, field } from 'basalt-ui/router'
import { useHotkey } from 'basalt-ui/shell'
import { Badge } from 'basalt-ui/ui/badge'
import { Button } from 'basalt-ui/ui/button'
import { Card, CardContent } from 'basalt-ui/ui/card'
import { ChartColumn, CircleHelp, ListTodo, Users } from 'lucide-react'
import type { ReactElement } from 'react'
import { label } from '../../demo/i18n'

/** The open panel on this device, and the `?panel=` a link names. */
const store = defineControls({
  id: 'kit-panel-rail',
  scope: 'page',
  fields: {
    open: field.string('', { url: false, persist: true }),
    panel: field.string(''),
  },
})

const PEOPLE = ['Ada', 'Grace', 'Linus', 'Margaret']
const TOPICS = ['CHK-1', 'CHK-2', 'CHK-3', 'CHK-4', 'CHK-5', 'CHK-6', 'CHK-7', 'CHK-8']
const CARDS = ['1', '2', '3', '5', '8', '13', '21', '?']

function Rows({ names }: { names: readonly string[] }): ReactElement {
  return (
    <div className="flex flex-col gap-2">
      {names.map((name) => (
        <Card key={name}>
          <CardContent>{name}</CardContent>
        </Card>
      ))}
    </div>
  )
}

/**
 * `PanelRail` as a planning room draws it: its own bar, the table centred on the page, three panels
 * in the rail and a help panel that opens from the bar. `P`, `T` and `I` open them, and
 * `?panel=topics` links to one.
 */
function PanelRailRoute(): ReactElement {
  const { t } = useLingui()
  const [link] = useControl(store.field.panel)
  const panels: readonly RailPanel[] = [
    {
      id: 'people',
      label: t`People`,
      description: t`Who is at the table`,
      icon: Users,
      shortcut: 'P',
      badge: { count: 2, label: t`2 spectators` },
      render: () => <Rows names={PEOPLE} />,
    },
    {
      id: 'topics',
      label: t`Topics`,
      description: t`The queue of the session`,
      icon: ListTodo,
      shortcut: 'T',
      badge: TOPICS.length,
      render: () => <Rows names={TOPICS} />,
    },
    {
      id: 'insights',
      label: t`Insights`,
      description: t`The room in figures`,
      icon: ChartColumn,
      shortcut: 'I',
      badge: { dot: true, label: t`New figures` },
      render: () => (
        <p className="text-muted-foreground">
          <Plural value={PEOPLE.length} one="# vote so far" other="# votes so far" />
        </p>
      ),
    },
    {
      id: 'help',
      label: t`Help`,
      render: () => (
        <p className="text-muted-foreground">
          <Trans>Pick a card. The round turns when everyone has voted.</Trans>
        </p>
      ),
    },
  ]
  const state = useRailLink(store.field.open, link, panels)
  const [open, setOpen] = useControl(state)
  const toggle = (id: string): void => setOpen(open === id ? '' : id)
  useHotkey('P', () => toggle('people'))
  useHotkey('T', () => toggle('topics'))
  useHotkey('I', () => toggle('insights'))

  return (
    <PanelRail
      aria-label={t`Panels`}
      panels={panels}
      state={state}
      header={
        <div className="flex h-14 items-center gap-3 border-b border-border bg-background px-4">
          <span className="min-w-0 flex-1 truncate font-head text-sm font-semibold">
            <Trans>Checkout estimates</Trans>
          </span>
          <Button shape="icon" variant="ghost" aria-label={t`Help`} onClick={() => toggle('help')}>
            <CircleHelp aria-hidden="true" />
          </Button>
        </div>
      }
    >
      <main className="flex flex-1 flex-col items-center justify-center gap-6 p-4">
        <Badge>
          <Trans>Round 3 · voting</Trans>
        </Badge>
        <div className="flex max-w-md flex-wrap justify-center gap-2">
          {CARDS.map((card) => (
            <Button key={card} variant="secondary">
              {card}
            </Button>
          ))}
        </div>
      </main>
    </PanelRail>
  )
}

export const Route = createFileRoute('/kit/panel-rail')({
  staticData: { title: label(msg`Panel rail`) },
  component: PanelRailRoute,
})
