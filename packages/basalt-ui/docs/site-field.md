---
name: SiteField
use when: 'a `SiteForm` needs one labelled text, email, number or multi-line field'
never when: 'the choice is a select, a date or a file (write the native element in the form, or use `basalt-ui/form` in an app)'
instead: [SiteForm, useAppForm]
subpath: basalt-ui/static
peers: [react]
slots: [field, field-error]
---

# SiteField

A label, a native input or textarea, an optional hint and an optional error line. The hint sits
above the control's autofill popover, the error below the control; both are read with the field.

## Signature

```ts
SiteField({ label, name, type, autoComplete, required, description, error, invalidMessage, placeholder, inputMode, maxLength, minLength, rows, className, }: SiteFieldProps): ReactElement
  label: string  // The visible label
  name: string  // The submitted name; also the id the label points at
  type?: "number" | "text" | "search" | "textarea" | "email" | "url" | "tel"  // Default `text`
  autoComplete: string  // The autofill token (`email`, `name`, `off`): every field names one
  required?: boolean
  description?: string  // A hint under the field, linked to it for a screen reader
  error?: string  // An error the page already knows (a server answer, island state): shown under the control, which is marked invalid and described by it
  invalidMessage?: string  // Shown under the control while the browser marks it `:user-invalid` (after the reader leaves it or presses submit)
  placeholder?: string
  inputMode?: "text" | "search" | "email" | "url" | "tel" | "numeric" | "decimal"  // The on-screen keyboard (`numeric`, `email`) for a field whose `type` is not enough
  maxLength?: number  // The longest value the browser accepts, in characters
  minLength?: number  // The shortest value the browser accepts before the form submits
  rows?: number  // Rows of a `textarea`
  className?: string
```

`SiteFieldProps` import from `basalt-ui/static`: `import type { SiteFieldProps } from 'basalt-ui/static'`.

## Example

```tsx
<SiteField label="Message" name="message" type="textarea" autoComplete="off" required />
```

## Example

```tsx
<SiteField label="Email" name="email" type="email" autoComplete="email" required invalidMessage="Enter your email address." />
```
