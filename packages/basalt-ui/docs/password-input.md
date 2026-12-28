---
name: PasswordInput
use when: 'a password to sign in with or to set'
never when: 'a secret the user copies rather than types (use Input readOnly with a CopyButton at its end)'
instead: [Input, OneTimeCode]
subpath: basalt-ui/ui/password-input
peers: []
slots: [password-input]
---

# PasswordInput

A password field with a reveal button at its end. The button shows the text and flips its own
name ("Show password", "Hide password") and `aria-pressed`; it acts on this field only. Name the
field's `autoComplete`: `current-password` to sign in, `new-password` to set one.

## Props

### `PasswordInput`

```ts
PasswordInput({ size, className, mono, value, defaultValue, onValueChange, name, form, disabled, readOnly, required, autoComplete, ...props }: PasswordInputProps): ReactElement
  className?: string  // Layout only (`w-full`, `max-w-xs`, `flex-1`)
  size?: "heading" | "sm" | "md" | null
  mono?: boolean  // Draw the value in the mono face: ids, hashes, paths, code
```

## Slots

- `password-input`, `data-name="password-input"`
