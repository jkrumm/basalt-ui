/**
 * The `form-field` fixture (docs/v3/issues/g3/v3-ctl-7-formfield.json): `FormField` and `FormRow` on
 * their own markup, no shell and no provider. Long labels, descriptions and errors on purpose.
 *
 * Probes, each a `data-testid` box:
 * - `ff-wide`: a 44 rem frame with a two-field `FormRow` (side by side from the `regular` tier);
 * - `ff-narrow`: a 17 rem frame holding the same row (stacked);
 * - `ff-kinds`: one `FormField` of every control kind, a long label, description and error each;
 * - `ff-clean`: a field with no error yet, the empty live region;
 * - `ff-hidden`: a field with a `labelHidden` label, as tall as its control;
 * - `ff-fieldset`: a `Fieldset` with a legend over two row fields;
 * - `ff-swatch`: a `SwatchPicker` in a field: packed to its own four columns, not the field's width.
 */
import { createRoot } from 'react-dom/client'
import type { ReactElement } from 'react'
import type { FieldLike } from '../../../src/core/ports'
import { memoryHandle } from '../../../src/controls/control-view.handles'
import { FormField } from '../../../src/controls/form-field'
import { FormRow } from '../../../src/controls/form-row'
import { Checkbox } from '../../../src/ui/checkbox'
import { Fieldset, FieldsetLegend } from '../../../src/ui/field'
import { Input } from '../../../src/ui/input'
import { NumberField } from '../../../src/ui/number-field'
import { Select } from '../../../src/ui/select'
import { Slider } from '../../../src/ui/slider'
import { SwatchPicker } from '../../../src/ui/swatch-picker'
import type { SwatchOption, SwatchToken } from '../../../src/ui/swatch-picker'
import { Switch } from '../../../src/ui/switch'

const LONG_LABEL = 'A deliberately long label that has to wrap inside a narrow field'
const LONG_ERROR =
  'This value cannot be saved because the upstream service rejected it and returned a long explanation'
const LONG_HELP = 'Shown on every invoice and in the weekly digest, so keep it short and neutral.'

function fieldLike<T>(value: T, error?: string): FieldLike<T> {
  return {
    state: { value, meta: { errors: error === undefined ? [] : [error] } },
    handleChange() {},
    handleBlur() {},
  }
}

const SWATCHES: SwatchOption[] = [
  { value: 'neutral', label: 'Neutral' },
  { value: 'brand', label: 'Brand' },
  { value: 'good', label: 'Green' },
  { value: 'warn', label: 'Amber' },
  { value: 'bad', label: 'Red' },
  { value: 'info', label: 'Blue' },
]

const OPTIONS = [
  { value: 'a', label: 'Alpha, with a name long enough to need truncating in a narrow frame' },
  { value: 'b', label: 'Beta' },
]

function Frame({
  testid,
  width,
  children,
}: {
  testid: string
  width: string
  children: ReactElement | ReactElement[]
}): ReactElement {
  return (
    <div
      data-testid={testid}
      className={`flex max-w-full min-w-0 flex-col gap-4 rounded-card border border-border bg-card p-3 ${width}`}
    >
      {children}
    </div>
  )
}

function Row(): ReactElement {
  return (
    <FormRow legend="Line 1">
      <FormField label="Item" required field={fieldLike('Widget')}>
        {(bind) => <Input {...bind} />}
      </FormField>
      <FormField label="Quantity" field={fieldLike(3, 'Too many')}>
        {(bind) => <NumberField {...bind} />}
      </FormField>
    </FormRow>
  )
}

function Fixture(): ReactElement {
  const pref = memoryHandle('ff.pref', 'changed', { kind: 'string' })
  return (
    <main lang="en" className="flex flex-col gap-4 p-4 text-foreground">
      <Frame testid="ff-wide" width="w-[44rem]">
        <Row />
      </Frame>
      <Frame testid="ff-narrow" width="w-[17rem]">
        <Row />
      </Frame>
      <Frame testid="ff-clean" width="w-[24rem]">
        <FormField label="Email" description={LONG_HELP} field={fieldLike('')}>
          {(bind) => <Input {...bind} />}
        </FormField>
      </Frame>
      <Frame testid="ff-fieldset" width="w-[24rem]">
        <Fieldset>
          <FieldsetLegend>Light on the start screen</FieldsetLegend>
          <FormField label="Kitchen" layout="row" field={fieldLike(false)}>
            {(bind) => <Switch {...bind} />}
          </FormField>
          <FormField label="Hall" layout="row" field={fieldLike(true)}>
            {(bind) => <Switch {...bind} />}
          </FormField>
        </Fieldset>
      </Frame>
      <Frame testid="ff-hidden" width="w-[9rem]">
        <FormField label="Language" labelHidden control={pref}>
          {(bind) => <Input {...bind} />}
        </FormField>
      </Frame>
      <Frame testid="ff-swatch" width="w-[24rem]">
        <FormField label="Stage color" field={fieldLike<SwatchToken>('good')}>
          {(bind) => <SwatchPicker {...bind} aria-label="Stage color" options={SWATCHES} />}
        </FormField>
      </Frame>
      <Frame testid="ff-kinds" width="w-[24rem]">
        <FormField
          label={LONG_LABEL}
          description={LONG_HELP}
          required
          field={fieldLike('', LONG_ERROR)}
        >
          {(bind) => <Input {...bind} />}
        </FormField>
        <FormField label={LONG_LABEL} field={fieldLike('a', LONG_ERROR)}>
          {(bind) => <Select {...bind} aria-label="Kind" options={OPTIONS} />}
        </FormField>
        <FormField label={LONG_LABEL} field={fieldLike(2, LONG_ERROR)}>
          {(bind) => <NumberField {...bind} />}
        </FormField>
        <FormField label={LONG_LABEL} field={fieldLike(false, LONG_ERROR)}>
          {(bind) => <Switch {...bind} />}
        </FormField>
        <FormField label={LONG_LABEL} field={fieldLike(true, LONG_ERROR)}>
          {(bind) => <Checkbox {...bind} />}
        </FormField>
        <FormField label={LONG_LABEL} field={fieldLike(30, LONG_ERROR)}>
          {(bind) => <Slider {...bind} min={0} max={100} aria-label="Level" />}
        </FormField>
        <FormField label={LONG_LABEL} control={pref}>
          {(bind) => <Input {...bind} />}
        </FormField>
      </Frame>
    </main>
  )
}

const container = document.getElementById('root')
if (!container) throw new Error('fixture host is missing #root')
;(window as unknown as { basaltMountFixture: () => Promise<void> }).basaltMountFixture =
  async () => {}
document.body.classList.add('bg-background')
createRoot(container).render(<Fixture />)
