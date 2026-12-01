/**
 * The labels an app writes, lazy: a nav item, a command, a control option and a column header, each a
 * function of the locale over one catalogue. `labels.test.tsx` builds this file with
 * babel-plugin-react-compiler on and off and switches the provider's locale: every label follows
 * without a reload, because basalt reads them with the locale as an input.
 */
import { Outlet } from '@tanstack/react-router'
import { useState } from 'react'
import type { ReactNode } from 'react'
import { ViewTabs } from '../../src/controls/view-tabs'
import { BasaltProvider } from '../../src/core/provider'
import { defineControls } from '../../src/router/controls/define'
import { field } from '../../src/router/controls/field'
import { AppShell } from '../../src/shell/app-shell'
import { CommandPalette } from '../../src/shell/commands/command-palette'
import { defineCommands } from '../../src/shell/commands/define-commands'
import { col } from '../../src/table/core/kinds'
import { DataTable } from '../../src/table/parts/data-table'
import { useDataTable } from '../../src/table/use-data-table'
import { defineNav } from '../support/router-nav'

const ID = 'labels-fixture'

const WORDS = {
  en: {
    main: 'Main',
    runs: 'Runs',
    start: 'Start run',
    week: 'Week',
    month: 'Month',
    name: 'Name',
  },
  de: {
    main: 'Haupt',
    runs: 'Läufe',
    start: 'Lauf starten',
    week: 'Woche',
    month: 'Monat',
    name: 'Benennung',
  },
} as const

type Word = keyof (typeof WORDS)['en']

/** A catalogue lookup: what `i18n._(msg)` is in an app, read with the locale it is handed. */
const t =
  (word: Word) =>
  (locale: string): string =>
    WORDS[locale.startsWith('de') ? 'de' : 'en'][word]

const NAV = defineNav({
  sections: [
    { id: 'main', label: t('main'), items: [{ id: 'runs', label: t('runs'), link: { to: '/' } }] },
  ],
})

const COMMANDS = defineCommands({
  'runs.start': { label: t('start'), run: () => undefined },
})

export const store = defineControls({
  id: ID,
  scope: 'global',
  fields: {
    range: field.enum(['week', 'month'], 'week', { url: false, persist: false }).labels({
      week: t('week'),
      month: t('month'),
    }),
  },
})

type Row = { id: string; name: string }
const ROWS: Row[] = [{ id: 'a', name: 'Alpha' }]
const c = col<Row>()
const COLUMNS = [c.text('name', { header: t('name') })]

function Runs() {
  const table = useDataTable({
    id: ID,
    label: 'Runs',
    columns: COLUMNS,
    data: ROWS,
    getRowId: (row) => row.id,
    mode: { kind: 'client' },
  })
  return (
    <div>
      <ViewTabs state={store.field.range} label="Range" />
      <DataTable table={table} />
    </div>
  )
}

/** The route tree's root: the shell, the palette (held open) and the page. */
export function Shell() {
  return (
    <AppShell nav={NAV} brand={{ name: 'Basalt' }}>
      <CommandPalette commands={COMMANDS} open />
      <Runs />
      <Outlet />
    </AppShell>
  )
}

/** The app's root: the locale is state above the provider, switched by a button outside it. */
export function Root({ children }: { children: ReactNode }) {
  const [locale, setLocale] = useState('en')
  return (
    <>
      <button
        type="button"
        data-kind="switch"
        onClick={() => setLocale(locale === 'en' ? 'de' : 'en')}
      >
        {locale}
      </button>
      <BasaltProvider locale={locale}>{children}</BasaltProvider>
    </>
  )
}
