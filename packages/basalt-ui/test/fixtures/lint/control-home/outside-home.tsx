// Blocks: a `// @valid` or `// @invalid` header starts one (see structure-rest/color-literal.tsx).
// Every invalid block reports `outside-home` once unless `// @errors` says otherwise.

// @invalid
import { Select } from 'basalt-ui/ui/select'
export const Body = () => (
  <Section title="Units">
    <Select value={unit} onValueChange={setUnit} />
  </Section>
)

// @invalid
import { Switch } from 'basalt-ui/ui/switch'
export const Row = () => <Switch checked={on} onCheckedChange={setOn} />

// @invalid
import { Checkbox } from '@/components/ui/checkbox'
export const Page = () => (
  <Page>
    <Checkbox checked={all} />
  </Page>
)

// @invalid
import { Slider } from 'basalt-ui/ui/slider'
export const Bar = () => <PageBar controls={<Slider value={v} />} />

// @invalid
import { Slider } from 'basalt-ui/ui/slider'
export const slot = (handle) =>
  filterSlot.custom(handle, 'Opacity', () => {
    const [opacity, setOpacity] = useState(0.5)
    return <Slider value={opacity} onValueChange={setOpacity} />
  })

// @invalid
import { Select } from 'basalt-ui/ui/select'
export const Mismatch = () => (
  <Card field={store.search}>
    <Select value={v} />
  </Card>
)

// @invalid
import { RadioGroup } from 'basalt-ui/ui/radio-group'
export const Two = () => (
  <>
    <RadioGroup value={a} />
    <RadioGroup value={b} />
  </>
)
// @errors outside-home,outside-home

// @invalid
import { RadioGroup, Radio } from 'basalt-ui/ui/radio-group'
export const Parts = () => (
  <RadioGroup value={a}>
    <Radio value="x" />
    <Radio value="y" />
  </RadioGroup>
)

// @invalid
import { Select, SelectTrigger, SelectContent, SelectItem } from 'basalt-ui/ui/select'
export const Composed = () => (
  <Select value={a}>
    <SelectTrigger />
    <SelectContent>
      <SelectItem value="x" />
    </SelectContent>
  </Select>
)

// @invalid
import { useState } from 'react'
import { Slider } from 'basalt-ui/ui/slider'
export function Panel(handle) {
  const [opacity, setOpacity] = useState(0.5)
  return filterSlot.custom(handle, 'Opacity', () => (
    <Slider value={opacity} onValueChange={setOpacity} />
  ))
}

// @valid
import { Select } from 'basalt-ui/ui/select'
export const Wrapped = () => (
  <FormField label="Unit">
    <Select value={unit} onValueChange={setUnit} />
  </FormField>
)

// @valid
import { Input } from 'basalt-ui/ui/input'
export const Bound = () => (
  <form.AppField name="name">
    {(f) => (
      <f.FormField label="Name">
        <Input />
      </f.FormField>
    )}
  </form.AppField>
)

// @invalid
import { Select } from 'basalt-ui/ui/select'
export const NotBound = () => (
  <f.Wrapper>
    <Select value={unit} onValueChange={setUnit} />
  </f.Wrapper>
)

// @valid
import { Segmented } from 'basalt-ui/ui/segmented'
export const Filters = () => (
  <FilterSet>
    <Segmented value={v} />
  </FilterSet>
)

// @valid
import { Combobox } from 'basalt-ui/ui/combobox'
export const Panel = () => (
  <ControlHome home="side-panel">
    <Combobox value={v} />
  </ControlHome>
)

// @valid
import { Slider } from 'basalt-ui/ui/slider'
export const Volume = () => {
  const [drag, setDrag] = useState(null)
  return (
    <ControlHome home="command">
      <Slider value={drag ?? level} onValueChange={setDrag} onValueCommitted={send} />
    </ControlHome>
  )
}

// @valid
import { NumberField } from 'basalt-ui/ui/number-field'
export const Views = () => (
  <ViewTabs>
    <NumberField value={n} />
  </ViewTabs>
)

// @valid
import { Slider } from 'basalt-ui/ui/slider'
export const slot = (handle) =>
  filterSlot.custom(handle, 'Opacity', (bind) => <Slider {...bind} />)

// @valid
import { Switch } from 'basalt-ui/ui/switch'
export const Composite = () => (
  <PublicRow handle={overview.field.public}>
    <Switch />
  </PublicRow>
)

// @valid
import { Switch } from 'basalt-ui/ui/switch'
const range = store.field.range
export const Hoisted = () => (
  <Row control={range}>
    <Switch />
  </Row>
)

// @valid
import { Switch } from 'basalt-ui/ui/switch'
export const Hoisted = () => (
  <Row field={range}>
    <Switch />
  </Row>
)
const range = store.field.range

// @valid
import { useState } from 'react'
import { Slider } from 'basalt-ui/ui/slider'
export function Panel(handle) {
  const [open, setOpen] = useState(false)
  return filterSlot.custom(handle, 'Opacity', (bind) => (
    <Slider {...bind} onPointerDown={() => setOpen(true)} />
  ))
}

// @valid
import { useState } from 'react'
import { Slider } from 'basalt-ui/ui/slider'
export function Other() {
  const [value, setValue] = useState(0)
  return value + setValue
}
export function Panel(handle) {
  return filterSlot.custom(handle, 'Opacity', (bind) => <Slider {...bind} />)
}

// @valid
import { SelectItem } from 'basalt-ui/ui/select'
export const Part = () => <SelectItem value="x" />

// @valid
import { Select } from './select'
export const Local = () => <Select value={v} />

// @valid
import { Input } from 'basalt-ui/ui/input'
export const Text = () => <Input value={v} />

// @invalid
import { useState } from 'react'
import { Input } from 'basalt-ui/ui/input'
export function Search() {
  const [q, setQ] = useState('')
  return <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search runs" />
}

// @invalid
import { useState } from 'react'
import { Tabs, TabsList, TabsTrigger } from 'basalt-ui/ui/tabs'
export function Views() {
  const [view, setView] = useState('table')
  return (
    <Tabs value={view} onValueChange={(v) => setView(String(v))}>
      <TabsList>
        <TabsTrigger value="table">Table</TabsTrigger>
        <TabsTrigger value="chart">Chart</TabsTrigger>
      </TabsList>
    </Tabs>
  )
}

// @valid
import { Tabs, TabsList, TabsTrigger } from 'basalt-ui/ui/tabs'
export const Details = () => (
  <Tabs defaultValue="details">
    <TabsList>
      <TabsTrigger value="details">Details</TabsTrigger>
    </TabsList>
  </Tabs>
)

// @valid
import { useControl } from 'basalt-ui'
import { NativeSelect } from 'basalt-ui/ui/native-select'
export function LanguageSwitch() {
  const [language, setLanguage] = useControl(prefs.language)
  return <NativeSelect aria-label="Language" value={language} onValueChange={setLanguage} />
}

// @valid
import { NativeSelect } from 'basalt-ui/ui/native-select'
export const Switch = (props) => (
  <NativeSelect aria-labelledby="language" value={props.language} onValueChange={props.onChange} />
)

// @invalid
import { useState } from 'react'
import { NativeSelect } from 'basalt-ui/ui/native-select'
export function Filter() {
  const [status, setStatus] = useState('all')
  return <NativeSelect aria-label="Status" value={status} onValueChange={setStatus} />
}

// @invalid
import { NativeSelect } from 'basalt-ui/ui/native-select'
export const Unnamed = () => <NativeSelect value={status} />

// @invalid
import { Select } from 'basalt-ui/ui/select'
export const Named = () => <Select aria-label="Status" value={status} />

// @valid
import { useState } from 'react'
import { Input } from 'basalt-ui/ui/input'
export function Field() {
  const [q, setQ] = useState('')
  return (
    <FormField label="Name">
      <Input value={q} onChange={(e) => setQ(e.target.value)} />
    </FormField>
  )
}

// @valid
import { Segmented } from 'basalt-ui/ui/segmented'
export const tone = defineControlKind({
  id: 'tone',
  render: (bind, { label, options }) => <Segmented {...bind} aria-label={label} options={options} />,
})

// @invalid
import { useState } from 'react'
import { Segmented } from 'basalt-ui/ui/segmented'
export const tone = defineControlKind({
  id: 'tone',
  render: () => {
    const [value, setValue] = useState('a')
    return <Segmented value={value} onValueChange={setValue} options={[]} />
  },
})

// @valid
import { Segmented } from 'basalt-ui/ui/segmented'
import { useLocalControl } from 'basalt-ui/controls'
export function Layout() {
  const layout = useLocalControl('list')
  return <Segmented control={layout} options={[]} />
}

// @valid
// A property or an object key called like a state value reads no state.
import { useState } from 'react'
import { Input } from 'basalt-ui/ui/input'
export function Name({ form }) {
  const [value, setValue] = useState('')
  return <Input value={form.state.value} onChange={() => form.set({ value: 1 })} />
}

// @invalid
// A state value read through its own property, a computed key or a shorthand key is still a read.
import { useState } from 'react'
import { Input } from 'basalt-ui/ui/input'
export function Search() {
  const [value, setValue] = useState({ value: '' })
  return <Input value={value.value} />
}

// @invalid
import { useState } from 'react'
import { Input } from 'basalt-ui/ui/input'
export function Search() {
  const [field, setField] = useState('q')
  return <Input value={draft[field]} />
}

// @invalid
import { useState } from 'react'
import { Input } from 'basalt-ui/ui/input'
export function Search() {
  const [value, setValue] = useState('')
  return <Input value={format({ value })} />
}

// @valid
// One row's control in a table cell, held by a field of the page store.
import { Segmented } from 'basalt-ui/ui/segmented'
export const column = c.cell('state', (row) => (
  <ControlHome home="cell">
    <Segmented aria-label="State" value={row.state} options={STATES} />
  </ControlHome>
))

// @valid
// A grid of choice cards that is the page body's content.
import { RadioGroup } from 'basalt-ui/ui/radio-group'
export const Picker = () => (
  <Page>
    <ControlHome home="picker">
      <RadioGroup aria-label="Scenario" value={scenario}>
        <ChoiceCard value="base" />
      </RadioGroup>
    </ControlHome>
  </Page>
)

// @valid
import { Segmented } from 'basalt-ui/ui/segmented'
export const ViewMode = () => (
  <ControlHome home="view-mode">
    <Segmented aria-label="View" value={mode} />
  </ControlHome>
)
