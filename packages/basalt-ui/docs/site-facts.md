---
name: SiteFacts
use when: 'a landing page backs its opening claim with numbers the reader can verify'
never when: 'the figures are live data of an app (use `StatGroup`)'
instead: [StatGroup]
subpath: basalt-ui/static
peers: [react]
slots: [site-facts]
---

# SiteFacts

A row of facts a reader can check, set under a hero: each a large value, a label and an optional
link to its source. The block is its own container: two columns below 40rem, one row from there.

## Signature

```ts
SiteFacts({ facts, className }: SiteFactsProps): ReactElement
  facts: readonly SiteFact[]  // Three to five facts
  className?: string
```

`SiteFact` import from `basalt-ui/static`: `import type { SiteFact } from 'basalt-ui/static'`.

## Example

```tsx
<SiteFacts
  facts={[
    { value: '0 kB', label: 'script on a content page', source: { href: '/size', label: 'measured' } },
    { value: 'MIT', label: 'licence' },
    { value: '2', label: 'color schemes' },
  ]}
/>
```
