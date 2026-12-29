import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react'
import { createFileRoute } from '@tanstack/react-router'
import { notify } from 'basalt-ui'
import { RowList } from 'basalt-ui/cards'
import { Page, Section } from 'basalt-ui/page'
import { col, DataTable, useDataTable } from 'basalt-ui/table'
import { Belt } from 'basalt-ui/ui/belt'
import { ChangeMark } from 'basalt-ui/ui/change-mark'
import { MenuItem } from 'basalt-ui/ui/menu'
import { Meter } from 'basalt-ui/ui/meter'
import type { ReactElement } from 'react'
import { belts, BELT_WORDS, KINDS, LISTED, MACHINES, machineSentence, percent } from './-belt-data'
import type { Say } from './-belt-data'
import type { BeltItem } from 'basalt-ui/ui/belt'
import { label } from '../../demo/i18n'

const c = col<BeltItem>()

const say = (word: string, id: string): void => {
  notify('success', { message: `${word} ${id}` })
}

function BeltRoute(): ReactElement {
  const { i18n } = useLingui()
  const t: Say = (message) => i18n._(message)
  const open = t(BELT_WORDS.open)
  const stop = t(BELT_WORDS.stop)
  const table = useDataTable({
    id: 'belt-changes',
    label: t(BELT_WORDS.table),
    columns: [c.text('label', { header: t(BELT_WORDS.change) })],
    data: LISTED,
    getRowId: (item) => item.id,
    getChangeId: (item) => item.id,
    mode: { kind: 'client' },
  })
  return (
    <Page area="kit-belt">
      {belts(t).map((belt) => (
        <Section key={belt.id} title={belt.heading}>
          <Belt
            aria-label={`${t(BELT_WORDS.way)}: ${belt.heading}`}
            start={belt.start}
            stations={belt.stations}
            end={belt.end}
            onStationPress={(station) => say(open, station)}
            onItemPress={(item) => say(open, item)}
            stationMenu={(station) => (
              <MenuItem onClick={() => say(open, station)}>{open}</MenuItem>
            )}
            itemMenu={(item) => <MenuItem onClick={() => say(stop, item)}>{stop}</MenuItem>}
          />
        </Section>
      ))}
      <Section title={t(BELT_WORDS.list)}>
        <RowList
          size={32}
          label={t(BELT_WORDS.list)}
          items={LISTED.map((item) => ({ key: item.id, label: item.label, change: item.id }))}
        />
        <DataTable table={table} />
      </Section>
      <Section title={t(BELT_WORDS.kinds)}>
        <div className="flex gap-4 pointer-coarse:gap-8">
          {KINDS.map((kind) => (
            <ChangeMark
              key={kind.id}
              change={kind.id}
              label={t(BELT_WORDS.example)}
              state={kind.state}
            />
          ))}
        </div>
      </Section>
      <Section title={t(BELT_WORDS.machines)}>
        <div className="flex flex-wrap gap-6">
          {MACHINES.map((machine) => (
            <Meter
              key={machine.name}
              className="w-40"
              name={machine.name}
              sentence={t(machineSentence(machine.name, machine.used, machine.limit))}
              value={machine.used}
              max={100}
              ticks={[machine.limit]}
              format={percent}
            />
          ))}
        </div>
      </Section>
    </Page>
  )
}

export const Route = createFileRoute('/kit/belt')({
  staticData: { title: label(msg`Belt`) },
  component: BeltRoute,
})
