---
name: DateStepper
use when: 'a view steps through time by day, week or month: a schedule, a day log, a period report'
never when: 'a form field picks one date (use DatePicker), or the value is a range (use DateRangePicker)'
subpath: basalt-ui/controls
peers: ['@base-ui/react', react-day-picker]
slots: []
---

# DateStepper

Previous, Today, next and a calendar button as one fused group, over a value the caller owns.
Previous and next move by `unit`; Today is disabled while the shown day is today; the calendar
opens in a popover, picks a day and closes. Today, in the zone of `timeZone` or the app's, is
what `''` means: stepping or picking onto it writes `''`.

## Signature

```ts
DateStepper({ value, onValueChange, unit, label, size, timeZone, now, className, }: DateStepperProps): ReactElement
  value: string  // The shown day as `YYYY-MM-DD` in the zone, or `''` for today
  onValueChange: (next: string) => void  // Called with the next day, or `''` when it is today
  unit: DateStepperUnit  // What previous and next move by: a day, seven days or a month
  label: string  // Names the group for assistive technology (`Schedule period`)
  size?: "sm" | "md"
  timeZone?: string  // The IANA zone that decides what today is
  now?: number  // The clock in epoch ms, for a view that is handed a fixed time
  className?: string  // Layout only (`ml-auto`)
```

`DateStepperProps`, `DateStepperUnit` import from `basalt-ui/controls`: `import type { DateStepperProps, DateStepperUnit } from 'basalt-ui/controls'`.

## Example

```tsx
<DateStepper
  label="Schedule period"
  unit="week"
  value={date}
  onValueChange={setDate}
/>
```
