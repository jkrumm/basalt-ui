import { useFormat } from 'basalt-ui'
import type { CalendarDate } from 'basalt-ui'
import { WizardDialog } from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { Facts } from 'basalt-ui/page'
import { DatePicker } from 'basalt-ui/ui/date-picker'
import { Dialog, DialogContent } from 'basalt-ui/ui/dialog'
import { EntityTitle } from 'basalt-ui/ui/entity'
import { Input } from 'basalt-ui/ui/input'
import { NumberField } from 'basalt-ui/ui/number-field'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import { Select } from 'basalt-ui/ui/select'
import { Factory } from 'lucide-react'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { WAREHOUSES } from './model'
import type { Part, Supplier } from './model'
import { NEW_ORDER_WORDS } from './words'
import type { NewOrderWords } from './words'

const DAY = 86_400_000

/** A calendar day as `YYYY-MM-DD`: the value `DatePicker` binds. */
const DAY_TEXT = /^\d{4}-\d{2}-\d{2}$/

const valuesOf = (w: NewOrderWords['validation']) =>
  z.object({
    supplierId: z.string().min(1, w.supplier),
    reference: z.string().trim().max(40, w.reference),
    part: z.string().min(1, w.part),
    quantity: z.number().int().min(1, w.quantity).nullable(),
    warehouse: z.enum(WAREHOUSES),
    due: z.custom<CalendarDate>((v) => typeof v === 'string' && DAY_TEXT.test(v), w.due).nullable(),
  })
type Values = z.infer<ReturnType<typeof valuesOf>>

/** A half-filled order: the submit schema's shape without its limits, so a reload restores any step. */
const DRAFT: z.ZodType<Values> = z.object({
  supplierId: z.string(),
  reference: z.string(),
  part: z.string(),
  quantity: z.number().nullable(),
  warehouse: z.enum(WAREHOUSES),
  due: z.custom<CalendarDate>((v) => typeof v === 'string' && DAY_TEXT.test(v)).nullable(),
})

const ok =
  (schema: z.ZodType) =>
  (v: Values): boolean =>
    schema.safeParse(v).success

const dayAfter = (now: number, days: number): CalendarDate =>
  new Date(now + days * DAY).toISOString().slice(0, 10) as CalendarDate

/** The order as it takes shape: every line follows the form. */
function OrderPreview({
  v,
  suppliers,
  parts,
  words,
}: {
  v: Values
  suppliers: readonly Supplier[]
  parts: readonly Part[]
  words: NewOrderWords
}): ReactElement {
  const f = useFormat()
  const w = words.preview
  const supplier = suppliers.find((s) => s.id === v.supplierId)
  const part = parts.find((p) => p.id === v.part)
  const total = part === undefined || v.quantity === null ? null : part.unitCost * v.quantity
  return (
    <div className="flex flex-col gap-4">
      <EntityTitle
        size="lg"
        title={supplier?.name ?? w.noSupplier}
        subtitle={v.reference === '' ? w.draft : w.reference(v.reference)}
        avatar={{ shape: 'object', icon: Factory }}
      />
      <Facts
        rows={[
          {
            label: w.part,
            value: part === undefined ? w.pickPart : `${part.sku}, ${part.name}`,
          },
          {
            label: w.quantity,
            value: v.quantity === null ? w.setWithPart : `${v.quantity} pcs`,
          },
          {
            label: w.unitCost,
            value: part === undefined ? w.fromPart : f.money(part.unitCost, 'EUR'),
          },
          { label: w.total, value: total === null ? w.partTimesQuantity : f.money(total, 'EUR') },
          { label: w.deliverTo, value: words.warehouse[v.warehouse].label },
          { label: w.due, value: v.due === null ? w.notSet : f.date(v.due) },
        ]}
      />
    </div>
  )
}

export type NewOrderDialogProps = {
  /** The supplier the order starts with. */
  supplier: Supplier
  /** The supplier options the supplier step offers. */
  suppliers: readonly Supplier[]
  /** The parts the line step offers, matched to the chosen supplier. */
  parts: readonly Part[]
  /** The reading time in ms: the default due day starts at the quoted lead time from it. */
  now: number
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The words the dialog writes; the English default when none is passed. */
  words?: NewOrderWords
}

/**
 * The reference create flow: a new purchase order in the split wizard dialog, three steps and a
 * review, the order previewed live beside the form; the draft survives a reload.
 */
export function NewOrderDialog({
  supplier,
  suppliers,
  parts,
  now,
  open,
  onOpenChange,
  words = NEW_ORDER_WORDS,
}: NewOrderDialogProps): ReactElement {
  const schema = valuesOf(words.validation)
  const SUPPLIER_STEP = schema.pick({ supplierId: true, reference: true })
  const lineStep = schema
    .pick({ supplierId: true, part: true, quantity: true })
    .refine(
      (v) => v.quantity !== null && parts.find((p) => p.id === v.part)?.supplierId === v.supplierId,
    )
  const DELIVERY_STEP = schema.pick({ warehouse: true, due: true }).refine((v) => v.due !== null)
  const start: Values = {
    supplierId: supplier.id,
    reference: '',
    part: '',
    quantity: null,
    warehouse: 'main',
    due: dayAfter(now, supplier.leadDays),
  }
  const form = useAppForm({
    defaultValues: start,
    onSubmit: async () => {
      onOpenChange(false)
      form.reset(start)
    },
  })
  const s = words.steps
  const steps = [
    {
      label: s.supplier.label,
      title: s.supplier.title,
      help: s.supplier.help,
      valid: ok(SUPPLIER_STEP),
      summary: (v: Values) => [
        {
          label: words.summary.supplier,
          value: suppliers.find((x) => x.id === v.supplierId)?.name ?? words.summary.none,
        },
        {
          label: words.summary.reference,
          value: v.reference === '' ? words.summary.noReference : v.reference,
        },
      ],
      render: () => (
        <>
          <form.AppField name="supplierId" validators={{ onBlur: schema.shape.supplierId }}>
            {(f) => (
              <f.FormField label={words.fields.supplier} required>
                {(bind) => (
                  <Select
                    {...bind}
                    aria-label={words.fields.supplier}
                    options={suppliers.map((x) => ({ value: x.id, label: x.name }))}
                  />
                )}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="reference" validators={{ onBlur: schema.shape.reference }}>
            {(f) => (
              <f.FormField label={words.fields.reference} description={words.fields.referenceHelp}>
                {(bind) => <Input {...bind} autoComplete="off" />}
              </f.FormField>
            )}
          </form.AppField>
        </>
      ),
    },
    {
      label: s.line.label,
      title: s.line.title,
      help: s.line.help,
      valid: ok(lineStep),
      summary: (v: Values) => [
        {
          label: words.summary.part,
          value: parts.find((p) => p.id === v.part)?.sku ?? words.summary.none,
        },
        {
          label: words.summary.quantity,
          value: v.quantity === null ? words.summary.none : `${v.quantity} pcs`,
        },
      ],
      render: () => (
        <form.Subscribe selector={(state) => state.values.supplierId}>
          {(supplierId) => (
            <>
              <form.AppField name="part" validators={{ onBlur: schema.shape.part }}>
                {(f) => (
                  <f.FormField
                    label={words.fields.part}
                    description={words.fields.partHelp}
                    required
                  >
                    {(bind) => (
                      <Select
                        {...bind}
                        aria-label={words.fields.part}
                        options={parts
                          .filter((p) => p.supplierId === supplierId)
                          .map((p) => ({
                            value: p.id,
                            label: `${p.sku}, ${p.name}`,
                          }))}
                      />
                    )}
                  </f.FormField>
                )}
              </form.AppField>
              <form.AppField name="quantity" validators={{ onBlur: schema.shape.quantity }}>
                {(f) => (
                  <f.FormField
                    label={words.fields.quantity}
                    description={words.fields.quantityHelp}
                    required
                  >
                    {(bind) => <NumberField {...bind} min={1} max={100_000} />}
                  </f.FormField>
                )}
              </form.AppField>
            </>
          )}
        </form.Subscribe>
      ),
    },
    {
      label: s.delivery.label,
      title: s.delivery.title,
      help: s.delivery.help,
      valid: ok(DELIVERY_STEP),
      summary: (v: Values) => [
        {
          label: words.summary.deliverTo,
          value: words.warehouse[v.warehouse].label,
        },
        { label: words.summary.due, value: v.due ?? words.summary.none },
      ],
      render: () => (
        <>
          <form.AppField name="warehouse">
            {(f) => (
              <f.FormField label={words.fields.deliverTo}>
                {(bind) => (
                  <RadioGroup
                    {...bind}
                    variant="card"
                    aria-label={words.fields.deliverTo}
                    options={WAREHOUSES.map((value) => ({ value, ...words.warehouse[value] }))}
                  />
                )}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="due" validators={{ onBlur: schema.shape.due }}>
            {(f) => (
              <f.FormField label={words.fields.due} required>
                {(bind) => <DatePicker {...bind} aria-label={words.fields.due} />}
              </f.FormField>
            )}
          </form.AppField>
        </>
      ),
    },
  ] as const
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-shot="new-order"
        split
        title={words.title}
        description={words.description}
      >
        <WizardDialog
          form={form}
          steps={steps}
          preview={(v) => <OrderPreview v={v} suppliers={suppliers} parts={parts} words={words} />}
          submitLabel={words.submit}
          draft={{ key: `ref-new-order-${supplier.id}`, version: 1, owner: null, schema: DRAFT }}
        />
      </DialogContent>
    </Dialog>
  )
}
