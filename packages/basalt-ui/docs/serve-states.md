---
name: serveStates
use when: 'a test or a person opens a state from `defineStates` in a real browser'
never when: 'the page needs answers computed from what it sends (run the backend)'
instead: [defineStates]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# serveStates

Serves the built app and the states' answers at one origin. `GET <route>?lab=<name>` sends the page
with a cookie, so every later request and image carries the state; a `/api/` request without an
answer gets 501 and is recorded.

## Signature

```ts
serveStates<TPage = unknown>(options: ServeStatesOptions<TPage>): Promise<StateServer<TPage>>
  dist: string  // The built app: files are served from here, any other route gets its `index.html` and a missing asset a 404
  states: ScreenStates<TPage>
  port?: number  // Default 0: a free port
  eventsPath?: string  // Where the app listens for server-sent events
```

`ScreenStates`, `ServeStatesOptions`, `StateServer` import from `basalt-ui/testing`: `import type { ScreenStates, ServeStatesOptions, StateServer } from 'basalt-ui/testing'`.

## Example

```tsx
const server = await serveStates({ dist: 'dist', states })
await page.goto(`${server.url}/inbox?lab=inbox-empty`)
await server.close()
```
