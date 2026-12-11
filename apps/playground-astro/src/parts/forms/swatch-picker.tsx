import { SwatchPicker } from 'basalt-ui/ui/swatch-picker'
import type { SwatchOption, SwatchToken } from 'basalt-ui/ui/swatch-picker'
import { useState } from 'react'
import type { ReactElement } from 'react'

const COLORS: readonly SwatchOption[] = [
  { value: 'good', label: 'Green' },
  { value: 'warn', label: 'Amber' },
  { value: 'info', label: 'Blue' },
  { value: 'bad', label: 'Red' },
]

export function Demo(): ReactElement {
  const [value, setValue] = useState<SwatchToken>('good')
  return (
    <div className="flex max-w-md flex-col gap-4">
      <SwatchPicker
        aria-label="Label color"
        options={COLORS}
        value={value}
        onValueChange={setValue}
      />
      <SwatchPicker
        aria-label="Label color, large"
        options={COLORS}
        value={value}
        onValueChange={setValue}
        size="large"
      />
    </div>
  )
}
