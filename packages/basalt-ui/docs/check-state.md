---
name: checkState
use when: 'a test loops over the states of `defineStates` and wants each screen held to the same checks'
never when: 'the assertion is about one behaviour (write it in the test)'
instead: [quality]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# checkState

Opens one state, runs its open step, takes the picture and runs `quality.axe`, `textOverflow`,
`focusNotObscured`, the shell invariants where a shell is on the page, `overflow`, "no console
error" and "no unanswered request". Returns every failure; an empty list is a pass. A console line
about a status the state declares is no failure.

## Signature

```ts
checkState<TPage>(page: StateCheckPage, options: CheckStateOptions<TPage>): Promise<string[]>
  evaluate: ((fn: never, arg?: unknown) => Promise<unknown>) & (<R>(fn: () => R) => Promise<R>)
  addInitScript: (fn: never, arg?: unknown) => Promise<unknown>
  emulateMedia: (options: { reducedMotion?: "reduce" | "no-preference" | null; forcedColors?: "active" | "none" | null; media?: "print" | "screen" | null; }) => Promise<unknown>
  setViewportSize: ((size: { width: number; height: number; }) => Promise<unknown>) & ((size: { width: number; height: number; }) => Promise<void>)
  viewportSize: () => { width: number; height: number; } | null
  keyboard: { press(key: string): Promise<unknown>; }
  click: (selector: string) => Promise<unknown>
  waitForFunction: (fn: never, arg?: unknown, options?: { timeout?: number; }) => Promise<unknown>
  reload: () => Promise<unknown>
  url: () => string
  locator: (selector: string) => { click(): Promise<unknown>; }
  goto: (url: string) => Promise<unknown>
  on: (event: never, listener: never) => unknown
  off: (event: never, listener: never) => unknown
  screenshot: (options: { path: string; animations: "disabled"; }) => Promise<unknown>
```

`CheckStateOptions`, `StateCheckPage` import from `basalt-ui/testing`: `import type { CheckStateOptions, StateCheckPage } from 'basalt-ui/testing'`.

## Example

```tsx
for (const name of Object.keys(states)) {
  const picture = `shots/${name}.png`
  const failures = await checkState(page, { server, name, picture })
  results.push({ name, route: states[name].route, picture: `${name}.png`, failures })
}
```
