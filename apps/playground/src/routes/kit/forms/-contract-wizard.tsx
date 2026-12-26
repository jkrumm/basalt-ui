import { i18n } from '@lingui/core'
import { msg } from '@lingui/core/macro'
import { Trans, useLingui } from '@lingui/react/macro'
import { WizardDialog } from 'basalt-ui/controls'
import { useAppForm } from 'basalt-ui/form'
import { Facts, Section } from 'basalt-ui/page'
import { Button } from 'basalt-ui/ui/button'
import { Dialog, DialogContent, DialogTrigger } from 'basalt-ui/ui/dialog'
import { Input } from 'basalt-ui/ui/input'
import { NumberField } from 'basalt-ui/ui/number-field'
import { RadioGroup } from 'basalt-ui/ui/radio-group'
import { Segmented } from 'basalt-ui/ui/segmented'
import { Switch } from 'basalt-ui/ui/switch'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { z } from 'zod'
import { later, translateOptions } from './-specimen'

const PLANS = [
  { value: 'starter', label: msg`Starter`, description: msg`One workspace, community support.` },
  { value: 'team', label: msg`Team`, description: msg`Shared workspaces and roles.` },
  { value: 'business', label: msg`Business`, description: msg`Single sign-on and audit log.` },
  { value: 'scale', label: msg`Scale`, description: msg`Higher limits and a named contact.` },
  {
    value: 'enterprise',
    label: msg`Enterprise`,
    description: msg`Custom terms and invoicing.`,
  },
] as const
const CYCLES = [
  { value: 'monthly', label: msg`Monthly` },
  { value: 'annual', label: msg`Annual` },
] as const

const Values = z.object({
  customer: z
    .string()
    .trim()
    .min(2, { error: () => i18n._(msg`Name the customer.`) }),
  title: z
    .string()
    .trim()
    .min(2, { error: () => i18n._(msg`Give the contract a title.`) }),
  plan: z.enum(['starter', 'team', 'business', 'scale', 'enterprise']),
  seats: z
    .number()
    .int()
    .min(1, { error: () => i18n._(msg`At least one seat.`) })
    .nullable(),
  cycle: z.enum(['monthly', 'annual']),
  autoRenew: z.boolean(),
  signer: z
    .string()
    .trim()
    .min(2, { error: () => i18n._(msg`Name the signer.`) }),
  email: z.email({ error: () => i18n._(msg`Use a full address, like ada@example.com.`) }),
})
type Values = z.infer<typeof Values>

/** A half-filled contract: the submit schema's shape without its limits, so a reload restores any step. */
const DRAFT: z.ZodType<Values> = z.object({
  customer: z.string(),
  title: z.string(),
  plan: Values.shape.plan,
  seats: z.number().nullable(),
  cycle: Values.shape.cycle,
  autoRenew: z.boolean(),
  signer: z.string(),
  email: z.string(),
})

const EMPTY: Values = {
  customer: '',
  title: '',
  plan: 'team',
  seats: 5,
  cycle: 'annual',
  autoRenew: true,
  signer: '',
  email: '',
}

const labelOf = (list: readonly { value: string; label: string }[], value: string): string =>
  list.find((o) => o.value === value)?.label ?? value

const ok = (schema: z.ZodType): ((v: Values) => boolean) => {
  return (v) => schema.safeParse(v).success
}

const CUSTOMER = Values.pick({ customer: true, title: true })
const PLAN = Values.pick({ plan: true, seats: true })
const SIGNER = Values.pick({ signer: true, email: true })

/** The contract as it takes shape: every line follows the form. */
function ContractCard({ v }: { v: Values }): ReactElement {
  const { t } = useLingui()
  const cycle = labelOf(translateOptions(t, CYCLES), v.cycle)
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="m-0 text-xs text-muted-foreground">
          <Trans>Contract</Trans>
        </p>
        <p className="m-0 text-lg font-medium">{v.title === '' ? t`Untitled contract` : v.title}</p>
        <p className="m-0 text-sm text-muted-foreground">
          {v.customer === '' ? t`No customer yet` : v.customer}
        </p>
      </div>
      <Facts
        rows={[
          { label: t`Plan`, value: labelOf(translateOptions(t, PLANS), v.plan) },
          { label: t`Seats`, value: v.seats === null ? t`None` : String(v.seats) },
          {
            label: t`Billing`,
            value: v.autoRenew ? t`${cycle}, renews` : cycle,
          },
          { label: t`Signer`, value: v.signer === '' ? t`Not set` : v.signer },
        ]}
      />
    </div>
  )
}

/**
 * A five-step create flow in one split dialog: the contract previews live on the left, the form
 * takes the right, and the review lists every answer with a jump back. The draft survives a reload.
 */
export function ContractWizard(): ReactElement {
  const { t } = useLingui()
  const [open, setOpen] = useState(false)
  const [created, setCreated] = useState<string | null>(null)
  const form = useAppForm({
    defaultValues: EMPTY,
    onSubmit: async ({ value }) => {
      await later(600)
      setCreated(value.title)
      setOpen(false)
      form.reset(EMPTY)
    },
  })
  const steps = [
    {
      label: t`Customer`,
      title: t`Who is the contract for?`,
      help: t`The customer and a title you will recognise later.`,
      valid: ok(CUSTOMER),
      summary: (v: Values) => [
        { label: t`Customer`, value: v.customer },
        { label: t`Title`, value: v.title },
      ],
      render: () => (
        <>
          <form.AppField name="customer" validators={{ onDynamic: Values.shape.customer }}>
            {(f) => (
              <f.FormField label={t`Customer`} required>
                {(bind) => <Input {...bind} autoComplete="organization" />}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="title" validators={{ onDynamic: Values.shape.title }}>
            {(f) => (
              <f.FormField label={t`Title`} required>
                {(bind) => <Input {...bind} autoComplete="off" />}
              </f.FormField>
            )}
          </form.AppField>
        </>
      ),
    },
    {
      label: t`Plan`,
      title: t`Pick a plan`,
      help: t`Seats can change later; the plan sets the limits.`,
      valid: ok(PLAN),
      summary: (v: Values) => [
        { label: t`Plan`, value: labelOf(translateOptions(t, PLANS), v.plan) },
        { label: t`Seats`, value: v.seats ?? t`None` },
      ],
      render: () => (
        <>
          <form.AppField name="plan">
            {(f) => (
              <f.FormField label={t`Plan`}>
                {(bind) => <RadioGroup {...bind} options={translateOptions(t, PLANS)} />}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="seats" validators={{ onDynamic: Values.shape.seats }}>
            {(f) => (
              <f.FormField label={t`Seats`} required>
                {(bind) => <NumberField {...bind} min={1} max={500} />}
              </f.FormField>
            )}
          </form.AppField>
        </>
      ),
    },
    {
      label: t`Billing`,
      title: t`How is it billed?`,
      help: t`Annual billing is invoiced once, up front.`,
      valid: () => true,
      summary: (v: Values) => [
        { label: t`Cycle`, value: labelOf(translateOptions(t, CYCLES), v.cycle) },
        {
          label: t`Renewal`,
          value: v.autoRenew ? t`Renews automatically` : t`Ends at term`,
        },
      ],
      render: () => (
        <>
          <form.AppField name="cycle">
            {(f) => (
              <f.FormField label={t`Billing cycle`}>
                {(bind) => (
                  <Segmented
                    {...bind}
                    aria-label={t`Billing cycle`}
                    options={translateOptions(t, CYCLES)}
                  />
                )}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="autoRenew">
            {(f) => (
              <f.FormField
                label={t`Renew automatically`}
                description={t`Renews at the end of each term.`}
              >
                {(bind) => <Switch {...bind} />}
              </f.FormField>
            )}
          </form.AppField>
        </>
      ),
    },
    {
      label: t`Signer`,
      title: t`Who signs?`,
      help: t`The contract is sent to this address.`,
      valid: ok(SIGNER),
      summary: (v: Values) => [
        { label: t`Signer`, value: v.signer },
        { label: t`Email`, value: v.email },
      ],
      render: () => (
        <>
          <form.AppField name="signer" validators={{ onDynamic: Values.shape.signer }}>
            {(f) => (
              <f.FormField label={t`Signer`} required>
                {(bind) => <Input {...bind} autoComplete="name" />}
              </f.FormField>
            )}
          </form.AppField>
          <form.AppField name="email" validators={{ onDynamic: Values.shape.email }}>
            {(f) => (
              <f.FormField label={t`Email`} required>
                {(bind) => <Input {...bind} type="email" autoComplete="email" inputMode="email" />}
              </f.FormField>
            )}
          </form.AppField>
        </>
      ),
    },
  ] as const
  return (
    <Section
      title={t`New contract`}
      summary={t`A split dialog: the contract previews live, five steps, a review and a draft that survives a reload.`}
    >
      <div className="flex flex-col items-start gap-4">
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button variant="primary" />}>{t`New contract`}</DialogTrigger>
          <DialogContent
            split
            title={t`New contract`}
            description={t`Five steps: customer, plan, billing, signer and a review.`}
          >
            <WizardDialog
              form={form}
              steps={steps}
              preview={(v) => <ContractCard v={v} />}
              submitLabel={t`Create contract`}
              draft={{ key: 'kit-contract-wizard', version: 1, owner: null, schema: DRAFT }}
            />
          </DialogContent>
        </Dialog>
        {created !== null && <p className="m-0 text-sm">{t`${created} was created.`}</p>}
      </div>
    </Section>
  )
}
