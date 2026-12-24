---
name: useRouteRetry
use when: 'the app''s own route error screen offers "Try again"'
never when: 'a query inside a page failed, not its route (`ChartCard` and `EmptyState` take the query''s own `refetch`)'
instead: [routerDefaults]
subpath: basalt-ui/router
peers: ['@tanstack/react-router']
slots: []
---

# useRouteRetry

The retry of a failed route: runs the loader again, resets the error boundary and keeps the
keyboard reader's place, on the shell's main after a success and on the button after a failure.

## Signature

```ts
useRouteRetry(reset: () => void): () => Promise<void>
```

## Example

```tsx
export function RouteError({ reset }: ErrorComponentProps) {
  const retry = useRouteRetry(reset)
  return <EmptyState cause="Loading failed." action={{ label: 'Try again', onClick: retry }} />
}
```
