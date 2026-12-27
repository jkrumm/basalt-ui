---
name: cn
use when: 'you compose a class list from conditions or a `className` prop'
never when: 'the class is one static string (write it)'
instead: [vars]
subpath: basalt-ui
peers: []
slots: []
---

# cn

Joins class names and lets the last of two conflicting utilities win.

## Signature

```ts
cn(...inputs: ClassValue[]): string
```

## Example

```tsx
<div className={cn('flex gap-2', active && 'text-brand', className)} />
```
