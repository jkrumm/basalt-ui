/**
 * The kit's own form hook: basalt's `useAppForm` with one field control the kit's forms share,
 * registered once. `f.Count` exists only on a `number | null` field (a cleared count is `null`), so it
 * cannot land on a name or a team.
 */
import type { ControlBinding } from 'basalt-ui/controls'
import { createAppForm } from 'basalt-ui/form'
import { NumberField } from 'basalt-ui/ui/number-field'
import type { ReactElement } from 'react'

export const { useAppForm } = createAppForm({
  controls: {
    /** A whole count of things, replicas or seats: steps by one and never shows a fraction. */
    Count: (props: ControlBinding<number | null> & { min: number; max: number }): ReactElement => (
      <NumberField {...props} format={{ maximumFractionDigits: 0 }} />
    ),
  },
})
