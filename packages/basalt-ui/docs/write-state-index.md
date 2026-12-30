---
name: writeStateIndex
use when: 'a run of `checkState` should leave one page a person can look through'
never when: 'the results feed a machine (keep the array)'
instead: [checkState]
subpath: basalt-ui/testing
peers: ['@axe-core/playwright']
slots: []
---

# writeStateIndex

Writes `<dir>/index.html`: the pictures grouped by the name before the first `-`, each marked ok or
with its failures; a click opens `<route>?lab=<name>` on the server at `url`, else on the page's own
origin. Returns the file's path.

## Signature

```ts
writeStateIndex(dir: string, results: readonly StateResult[], options?: { url?: string; }): Promise<string>
```

`StateResult` import from `basalt-ui/testing`: `import type { StateResult } from 'basalt-ui/testing'`.

## Example

```tsx
await writeStateIndex('shots', results, { url: 'http://127.0.0.1:4400' })
```
