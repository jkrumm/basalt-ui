---
name: installDomShims
use when: 'a jsdom or happy-dom test mounts a Base UI popup and the runner lacks a browser API it touches'
never when: 'the test runs in a real browser, or the runner is neither jsdom nor happy-dom (it throws)'
instead: [settled]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# installDomShims

Installs `ResizeObserver`, `IntersectionObserver`, `matchMedia`, `scrollTo` (window and element),
`PointerEvent` and the Popover API (`showPopover`, `hidePopover`, `togglePopover`) on the current `window`
and `globalThis`, and prints a DOM node, a collection, an event, the window or a style declaration as one line.
Call it before the first render.

## Signature

```ts
installDomShims(): void
```

## Example

```tsx
// test preload, once
installDomShims()
```
