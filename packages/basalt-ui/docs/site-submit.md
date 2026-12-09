---
name: SiteSubmit
use when: 'a `SiteForm` needs its one submit button'
never when: 'the button does not submit (use `Button` from `basalt-ui/ui/button` in an island)'
instead: [Button]
subpath: basalt-ui/static
peers: [react]
slots: [button]
---

# SiteSubmit

The submit button. `primary` (the default) is the one call to action of a page; `secondary` sits
beside it when the page has a second form to offer, without a second primary.

## Signature

```ts
SiteSubmit({ children, className, variant, }: { children: Slot; className?: string; variant?: "primary" | "secondary"; }): ReactElement
  children: ReactNode
  className?: string
  variant?: "primary" | "secondary"  // Default `primary`
```

## Example

```tsx
<SiteSubmit>Send</SiteSubmit>
```

## Example

```tsx
<SiteSubmit variant="secondary">Join</SiteSubmit>
```
