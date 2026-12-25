---
name: createQueryClient
use when: 'an app or an SSR request needs its QueryClient, built once per router or per request'
never when: 'a module-level `new QueryClient()` would be shared across requests or tests'
instead: [liveQuery]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# createQueryClient

Builds the QueryClient with the basalt defaults (30 s stale, 5 min gc, no retry on a 4xx except
408/425/429, no refetch on focus) and a mutation that runs while offline, so it fails at once and
is never sent later; consumer `config` wins per key. A query that sets `retry` replaces the
default; call `shouldRetryQuery` inside it to keep it for other failures.

## Signature

```ts
createQueryClient(config?: QueryClientConfig): QueryClient
```

## Example

```tsx
const queryClient = createQueryClient({ defaultOptions: { queries: { staleTime: 5_000 } } })
```
