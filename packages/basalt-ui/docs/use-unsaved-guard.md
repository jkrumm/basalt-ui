---
name: useUnsavedGuard
use when: 'a form with a Save action sits on a route and a link, Back or a closed tab must not drop its unsaved edits'
never when: 'the form lives in a panel (`Dialog`, `Sheet`, `Dock`, `Peek`, `PageAside` ask on their own) or submits and leaves (`useFormDraft`)'
instead: [useFormDraft, Dialog]
subpath: basalt-ui/router
peers: ['@tanstack/react-router']
slots: []
---

# useUnsavedGuard

Blocks leaving the route and closing the tab while `form` differs from its default values, and
returns the guard `LeaveConfirm` (`basalt-ui/ui/leave-confirm`) asks the reader about. A blocked
navigation waits for Discard (it proceeds) or Keep editing (the page stays).
The values are compared structurally to the form's current defaults when the navigation happens, so a
field that never mounted (a lazy tab) still counts and a form saved a moment ago is not asked
about. The browser's own prompt on a closing tab carries its generic text.

## Signature

```ts
useUnsavedGuard(form: FormLike<unknown>): LeaveGuard
  state: { values: unknown; isSubmitting: boolean; canSubmit: boolean; errors: unknown[]; isDirty?: boolean; }  // `errors` are form-level
  options: { defaultValues?: unknown; }  // Stays the server value under `keepDefaultValues`
  store: { subscribe(cb: () => void): { unsubscribe(): void; }; }
  reset: (values: unknown, o?: { keepDefaultValues?: boolean; }) => void
  returns LeaveGuard:
    hold(unsaved?: () => boolean): () => void
    request(proceed: () => void, onKeep?: () => void): void
    pending(): boolean
    subscribe(listener: () => void): () => void
    keep(): void
    discard(): void
    pass(run: () => void): void
    discards(): number
```

`FormLike` import from `basalt-ui/controls`: `import type { FormLike } from 'basalt-ui/controls'`.

`LeaveGuard` import from `basalt-ui/router`: `import type { LeaveGuard } from 'basalt-ui/router'`.

## Example

```tsx
const guard = useUnsavedGuard(form)
return (
  <>
    <SettingsForm form={form} />
    <LeaveConfirm guard={guard} />
  </>
)
```
