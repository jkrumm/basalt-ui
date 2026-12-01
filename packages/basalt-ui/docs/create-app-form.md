---
name: createAppForm
use when: 'an app''s own control (a money input, a color token picker) recurs across forms and should bind like a shipped one'
never when: 'the control is used once: draw it in `f.FormField`''s children, `(bind) => <Money {...bind} />`'
instead: [FormField, useAppForm]
subpath: basalt-ui/form
peers: ['@tanstack/react-form']
slots: []
---

# createAppForm

A form hook with the app's own field controls registered beside `FormField`: each control is a
component of a `ControlBinding` and props of its own, and `f.<Name>` draws it in the field's frame
(label, description, error). `f.<Name>` exists only on a field whose value is the control's, so a
money control on a string field does not compile. Call it once, at module scope.

## Signature

```ts
createAppForm<const Controls extends Record<string, FieldControl>>({ controls, }: { controls: Controls; }): { useAppForm: UseAppForm<Controls>; withForm: WithForm<Controls>; }
  controls: Controls
```

`FieldControl`, `UseAppForm`, `WithForm` import from `basalt-ui/form`: `import type { FieldControl, UseAppForm, WithForm } from 'basalt-ui/form'`.

`Controls` import from `basalt-ui/router`: `import type { Controls } from 'basalt-ui/router'`.

## Example

```tsx
function Money(props: ControlBinding<number | null> & { currency: string }) { … }
export const { useAppForm, withForm } = createAppForm({ controls: { Money } })
<form.AppField name="price">{(f) => <f.Money label="Price" currency="EUR" />}</form.AppField>
```
