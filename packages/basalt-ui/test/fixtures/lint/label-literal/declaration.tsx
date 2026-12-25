// @invalid
import { defineNav } from 'basalt-ui/router'
export const nav = defineNav({ sections: [{ id: 'main', label: t`Main`, items: [{ id: 'home', label: 'Home', link: { to: '/' } }] }] })
// @invalid
const items = [{ id: 'home', label: 'Home', link: { to: '/' } }]
export const nav = defineNav({ sections: [{ id: 'main', label: main, items }] })
// @invalid
import { defineCommands } from 'basalt-ui/shell'
export const commands = defineCommands([{ id: 'new', label: 'New run', run: () => start() }])
// @invalid
import { col } from 'basalt-ui/table'
const c = col()
export const columns = [c.number('km', { header: 'Distance' })]
// @invalid
import { col } from 'basalt-ui/table'
export const columns = (c) => [col().date('at', { header: { label: day, sub: 'planned' } })]
// @invalid
import { field } from 'basalt-ui/router'
export const range = field.enum(['1h'], '1h').labels({ '1h': 'Last hour' })
// @invalid
import { col } from 'basalt-ui/table'
const c = col()
export const columns = [c.badge('state', { labels: { ok: 'Passed' } })]
// @invalid
export const A = () => <Card footer={[{ label: 'Average', value: mean }]} />
// @invalid
const figure = { label: 'Revenue' }
export const A = () => <ChartCard figure={figure} />
// @invalid
export const A = () => <Switch labels={['Active', archived]} />
// @invalid
// @errors declaration,declaration
export const A = () => <Switch labels={['Active', 'Archived']} />
// @invalid
import { notify } from 'basalt-ui'
export const save = () => notify('success', { message: 'Saved' })
// @valid
import { notify } from 'basalt-ui'
export const save = (id) => {
  notify('success', { message: t`Saved`, key: 'saved' })
  notify.dismiss('sync-failed')
  notify.undo(id)
  return notify.onShow('error', () => {})
}
// @invalid
export const Route = createFileRoute('/runs')({ staticData: { title: 'Runs' } })
// @valid
import { defineNav } from 'basalt-ui/router'
export const nav = defineNav({ sections: [{ id: 'main', label: t`Main`, items: [{ id: 'home', label: i18n._(home), link: { to: '/home' } }] }] })
// @valid
import { col } from 'basalt-ui/table'
const c = col()
export const columns = [c.number('km', { header: t`Distance`, unit: 'km', footer: 'sum' })]
// @valid
export const A = () => <EventList options={{ group: 'day' }} />
// @valid
import { defineNav } from 'basalt-ui/router'
export const nav = defineNav({ sections: [{ id: 'main', label: t({ message: 'Main', context: 'nav' }), items: [] }] })
// @valid
export const A = () => <Card footer={[{ label: intl.formatMessage({ id: 'avg', defaultMessage: 'Average' }), value: mean }]} />
// @valid
import { defineCommands } from 'basalt-ui/shell'
export const commands = defineCommands({ words: [msg({ message: 'Open' }), i18n._({ id: 'x', message: 'Close' })] })
// @valid
import { defineBlock } from 'basalt-ui/ai'
export const stat = defineBlock({ name: 'stat', description: 'One headline number', sample: [{ label: 'Shipped', value: 388 }] })
// @invalid
import { defineBlock } from 'basalt-ui/ai'
export const stat = defineBlock({ name: 'stat', fallback: { label: 'Not available' } })
// @invalid
import { defineNav } from 'basalt-ui/router'
export const nav = defineNav({ sections: [{ id: 'main', label: () => 'Main', items: [] }] })
// @invalid
import { defineCommands } from 'basalt-ui/shell'
export const commands = defineCommands({ start: { label: (locale) => (locale === 'de' ? 'Starten' : 'Start') } })
// @invalid
export const A = () => <ChartCard figure={{ label: function name() { return 'Revenue' } }} />
// @valid
import { defineNav } from 'basalt-ui/router'
export const nav = defineNav({ sections: [{ id: 'main', label: () => i18n._(main), items: [] }, { id: 'more', label: (locale) => words(locale).more, items: [] }, { id: 'last', label: () => t`Last`, items: [] }] })
// @invalid
export const A = () => <DataTable empty={{ cause: 'No runs yet.' }} />
// @invalid
export const columns = (c) => [c.number('km', { info: 'The total distance of all runs.' })]
import { col } from 'basalt-ui/table'
const c = col()
// @invalid
import { defineCommands } from 'basalt-ui/shell'
export const commands = defineCommands({ start: { label: t`Start`, keywords: ['create run'] } })
// @invalid
export const A = () => <ChartCard figure={{ period: 'Last 30 days' }} />
// @valid
import { defineNav } from 'basalt-ui/router'
export const nav = defineNav({ items: [{ id: 'runs', label: t`Runs`, link: linkOptions({ to: '/runs', search: { period: '7d', error: 'timeout' } }) }] })
// @valid
export const A = () => <Link to="/runs" search={{ error: ['timeout', 'invalid_grant'], period: ['7d'] }} />
// @valid
export const A = ({ search, failed, days }) => <Link to="/runs" search={{ period: search.period ?? '7d', error: failed ? 'timeout' : undefined, total: `${days}d`, info: days + 'd' }} />
// @invalid
export const A = ({ label }) => <Card figure={{ period: label ?? 'Last 30 days' }} />
// @invalid
export const A = ({ n }) => <Card figure={{ period: `last ${n}` }} />
// @invalid
export const A = () => <Card figure={{ error: ['Nothing came back', 'timeout'] }} />
// @invalid
import { defineBlock } from 'basalt-ui/ai'
const spec = { name: 'stat', 'fallback': { label: 'Not available' } }
export const stat = defineBlock(spec)
// @invalid
import { defineBlock } from 'basalt-ui/ai'
const shared = { fallback: { label: 'Not available' } }
export const stat = defineBlock({ name: 'stat', ...shared })
// @valid
import { defineBlock } from 'basalt-ui/ai'
const spec = { name: 'stat', description: 'One headline number', sample: [{ label: 'Shipped' }] }
export const stat = defineBlock(spec)
// @invalid
import { defineNav } from 'basalt-ui/router'
export const nav = defineNav({ items: PAGES.map((page) => ({ id: page, label: 'Page' })) })
// @invalid
// @errors declaration,declaration
export const rows = [{ id: 1, title: 'Fix the login bug', label: 'server data fixture' }]
// @valid
export const rows = [{ id: 1, name: 'Fix the login bug', status: 'open' }]
// @valid
import { track } from './analytics'
export const send = () => track({ message: 'saved', title: 'internal' })
// @valid
export const A = () => <Chart series={[{ key: 'p95', label: t`Latency`, color: 'blue' }]} />
// @valid
// @filename src/a.test.tsx
export const A = () => <Card footer={[{ label: 'Average', value: mean }]} />
// @invalid
export const HOME = { id: 'home', label: 'Go to the start page' }
// @invalid
// @errors declaration,declaration
export const STATES = [{ id: 'a', title: 'Idle', cause: 'The queue is empty' }]
// @valid
export const HOME = { id: 'home', label: t`Go to the start page` }
// @valid
export const HOME = { id: 'home', label: (locale) => i18n.t(msg`Go to the start page`) }
// @valid
export const ROUTE = { id: 'home', path: '/home', tone: 'brand' }
// @valid
// @filename blocks/mailbox/words.ts
export const WORDS = { search: { label: 'Search mail' } }
// @valid
import { landing } from './strings.landing.en.ts'
const { topic: TOPIC } = landing.demo
export const steps = [{ do: 'title', seat: 0, title: TOPIC }, { do: 'title', seat: 0, title: landing.demo.topic }]
// @invalid
export const steps = [{ do: 'title', seat: 0, title: 'Checkout: pay with a saved card' }]
// @invalid
export const A = () => <RowList items={[{ label: name, value: age, valueTooltip: '9 Nov 2026' }]} />
// @valid
// Two constants that alias each other end the read instead of overflowing the stack.
const first = second
const second = first
export const A = () => <Card footer={[{ label: first }]} />
// @invalid
// Two scopes share the names: the alias pair hides no text the other scope declares.
const first = second
const second = first
const inner = () => {
  const second = 'Runs today'
  return second
}
export const A = () => <Card footer={[{ label: first }]} />
