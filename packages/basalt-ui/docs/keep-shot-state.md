---
name: keepShotState
use when: 'a `beforeLoad` redirect or a `<Navigate>` leads to a page `basalt-ui shot` scores'
never when: 'the navigation keeps the current search already, or a key other than `shot-state` must be carried'
instead: [shotState]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# keepShotState

The `shot-state` parameter of a search and nothing else, to spread into the `search` of a redirect.

## Signature

```ts
keepShotState(search: object): { [SHOT_PARAM]?: string; }
```

## Example

```tsx
// @check
import { keepShotState } from 'basalt-ui/data'

// an app takes this from its store: mailControls.field.cleanup.link(true)
const link = { search: { cleanup: true } }

// a route's beforeLoad: throw redirect({ to: '/mail', search: cleanupSearch(location.search) })
export const cleanupSearch = (current: object) => ({ ...link.search, ...keepShotState(current) })
```
