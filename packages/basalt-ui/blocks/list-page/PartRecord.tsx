import { useFormat } from 'basalt-ui'
import type { CalendarDate } from 'basalt-ui'
import { useAppForm } from 'basalt-ui/form'
import { Facts } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { Input } from 'basalt-ui/ui/input'
import { NumberField } from 'basalt-ui/ui/number-field'
import { Select } from 'basalt-ui/ui/select'
import { Pencil } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { PLANS, stockOf, stockValueOf } from './model'
import type { Part, Plan } from './model'
import type { ListPageWords } from './words'

/** The part's editable fields. The record panel asks before it drops a change not yet saved. */
function PartForm({
  part,
  onSave,
  onDone,
  words,
}: {
  part: Part
  onSave: (part: Part) => void
  onDone: () => void
  words: ListPageWords
}): ReactElement {
  const planOptions = PLANS.map((value) => ({ value, label: words.plan[value] }))
  const required = ({ value }: { value: string }): string | undefined =>
    value.trim() === '' ? words.nameRequired : undefined
  const form = useAppForm({
    defaultValues: {
      name: part.name,
      onHand: part.onHand as number | null,
      plan: part.plan,
    },
    onSubmit: ({ value }) => {
      const onHand = value.onHand ?? part.onHand
      onSave({
        ...part,
        name: value.name.trim(),
        plan: value.plan,
        onHand,
        // The stock state and its value follow the count.
        stock: stockOf(onHand, part.reorderAt),
        value: stockValueOf(onHand, part.unitCost),
      })
      onDone()
    },
  })
  // Edit replaced the button that held focus: the first field takes it, and scrolls into view.
  const fields = useRef<HTMLDivElement>(null)
  useEffect(() => fields.current?.querySelector('input')?.focus(), [])
  return (
    <form.AppForm>
      <form.Form>
        <div ref={fields} className="flex flex-col gap-3">
          <form.AppField name="name" validators={{ onDynamic: required }}>
            {(f) => (
              <f.FormField label={words.form.name} required>
                {(bind) => <Input {...bind} autoComplete="off" />}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="onHand">
            {(f) => (
              <f.FormField label={words.form.onHand}>
                {(bind) => <NumberField {...bind} min={0} inputMode="numeric" />}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="plan">
            {(f) => (
              <f.FormField label={words.form.replenishment}>
                {(bind) => (
                  <Select<Plan>
                    {...bind}
                    aria-label={words.form.replenishment}
                    options={planOptions}
                  />
                )}
              </f.FormField>
            )}
          </form.AppField>
          <form.Footer
            actions={[
              { label: words.form.discard, onClick: onDone },
              { label: words.form.save, primary: true },
            ]}
          />
        </div>
      </form.Form>
    </form.AppForm>
  )
}

/** A part in the table's record panel: its facts, and Edit, which swaps them for the form. */
export function PartRecord({
  part,
  onSave,
  words,
}: {
  part: Part
  onSave: (part: Part) => void
  words: ListPageWords
}): ReactElement {
  const f = useFormat()
  const [mode, setMode] = useState<'new' | 'editing' | 'edited'>('new')
  // Back from the form, focus returns to Edit, so Escape still closes the panel.
  const door = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (mode === 'edited') door.current?.querySelector('button')?.focus()
  }, [mode])
  if (mode === 'editing') {
    return <PartForm part={part} onSave={onSave} onDone={() => setMode('edited')} words={words} />
  }
  return (
    <div className="flex flex-col items-start gap-3">
      <div className="w-full">
        <Facts
          rows={[
            { label: words.facts.sku, value: part.sku },
            { label: words.facts.category, value: words.category[part.category] },
            { label: words.facts.stock, value: words.stock[part.stock] },
            { label: words.facts.onHand, value: `${f.number(part.onHand)} pcs` },
            {
              label: words.facts.stockValue,
              value: f.money(part.value, 'EUR', { maximumFractionDigits: 0 }),
            },
            { label: words.facts.nextDelivery, value: f.date(part.nextDelivery as CalendarDate) },
            { label: words.facts.replenishment, value: words.plan[part.plan] },
          ]}
        />
      </div>
      <div ref={door}>
        <Button variant="secondary" size="sm" onClick={() => setMode('editing')}>
          <Pencil aria-hidden="true" />
          {words.edit}
        </Button>
      </div>
    </div>
  )
}
