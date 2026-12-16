---
name: shouldRetryQuery
use when: 'a query needs its own retry rule and should keep basalt''s for every other failure'
never when: 'the default is enough (leave `retry` unset)'
instead: [createQueryClient]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# shouldRetryQuery

The retry predicate: twice, and not on a 4xx (the same request cannot start succeeding; a 401 is
the app's to handle). An error without a numeric `status` (a network failure, a shape error)
retries. The live channel reuses it for its own reconnects.

## Signature

```ts
shouldRetryQuery(failureCount: number, error: unknown): boolean
```

## Example

```tsx
retry: (count, error) => (isStillLoading(error) ? count < 20 : shouldRetryQuery(count, error))
```
