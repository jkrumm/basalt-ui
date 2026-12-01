---
name: withForm
use when: 'a long form splits into components that each render some of its fields'
never when: 'the fields fit the one component that calls `useAppForm`'
instead: [useAppForm]
subpath: basalt-ui/form
peers: ['@tanstack/react-form']
slots: []
---

# withForm

A component that renders part of a form passed to it: a section of a long form, one step of a
`Stepper` form. `defaultValues` only types the form.

## Signature

```ts
withForm<TFormData, TSubmitMeta = unknown, TRenderProps extends object = {}>(options: { defaultValues?: TFormData; onSubmitMeta?: TSubmitMeta; props?: TRenderProps; render: FunctionComponent<PropsWithChildren<NoInfer<TRenderProps> & { form: SectionForm<TFormData, TSubmitMeta, Record<never, never>>; }>>; }): FunctionComponent<PropsWithChildren<TRenderProps & { form: SectionForm<TFormData, TSubmitMeta, Record<never, never>>; }>>
  defaultValues?: TFormData  // Types the form only; the section reads the form it is passed
  onSubmitMeta?: TSubmitMeta
  props?: TRenderProps
  render: FunctionComponent<PropsWithChildren<NoInfer<TRenderProps> & { form: SectionForm<TFormData, TSubmitMeta, Record<never, never>>; }>>
```

`SectionForm` import from `basalt-ui/form`: `import type { SectionForm } from 'basalt-ui/form'`.

## Example

```tsx
const Contact = withForm({ defaultValues, render: function Render({ form }) { return <form.AppField name="email">…</form.AppField> } })
```
