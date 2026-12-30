---
name: defineStates
use when: 'an app''s empty, loading, failed or overlay screens should open without its backend'
never when: 'the test is about what the backend does with a write (run the backend)'
instead: [installDomShims]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# defineStates

Names the screens of an app as data: route, fixed API answers, events and an optional open step.
The name before the first `-` groups the pictures (`inbox-empty`, `inbox-failed`).

## Signature

```ts
defineStates<TPage = unknown>(states: ScreenStates<TPage>): ScreenStates<TPage>
```

`ScreenStates` import from `basalt-ui/testing`: `import type { ScreenStates } from 'basalt-ui/testing'`.

## Example

```tsx
export const states = defineStates<Page>({
  'inbox-empty': { route: '/inbox', api: { 'GET /api/messages': [] } },
  'inbox-loading': { route: '/inbox', api: { 'GET /api/messages': { $pending: true } } },
  'inbox-failed': { route: '/inbox', api: { 'GET /api/messages': { $status: 500 } } },
})
```
