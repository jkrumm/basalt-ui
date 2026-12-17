---
name: expectShellInvariants
use when: 'a test drives a page through `AppShell` and wants the frame held to the same geometry the library holds itself to'
never when: 'the check is a pixel comparison (use a screenshot gate) or the page runs outside AppShell'
instead: [quality]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# expectShellInvariants

Asserts the frame's geometry rules in each requested rail state at the page's current viewport:
footer rows inside the rail with a bottom inset of at least its horizontal padding, on the nav's
row height and pitch (a custom rail block is one row of its own height, however many controls it holds, and is held to neither); nav rows evenly spaced within a section; one header height equal to `--basalt-shell-header-h`; nothing clipped or past the window;
the document never scrolling. On a phone the rail is absent and the section bar stands in. The `native`
state also holds the window chrome: a 52 px header whose first 80 px stay free, one deep drag
region on the header alone and every control in it `no-drag`. Throws one error listing every
broken rule.

## Signature

```ts
expectShellInvariants(page: ShellInvariantsPage, options?: ShellInvariantsOptions): Promise<void>
  evaluate: <R>(fn: () => R) => Promise<R>
  locator: (selector: string) => { click(): Promise<unknown>; }
  setViewportSize: (size: { width: number; height: number; }) => Promise<void>
```

## Example

```tsx
await page.setViewportSize({ width: 1800, height: 1200 })
await expectShellInvariants(page, { states: ['expanded', 'collapsed'] })
await expectShellInvariants(page, { states: ['native'] }) // under chrome="native-overlay"
```
