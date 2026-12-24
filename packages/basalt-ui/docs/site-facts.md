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
`density="dense"` holds up to eight: two columns, four from 30rem, one row from 56rem, and the last
of an odd count takes the whole row of two.

## Signature

```ts
SiteFacts({ facts, density, valueSize, className, }: SiteFactsProps): ReactElement
  facts: readonly SiteFact[]  // Three to eight facts
  density?: "dense" | "default"  // `dense` is a row for inside a section of your own: no block width or padding, smaller figures and labels, four then two columns as it narrows
  valueSize?: "default" | "large"  // `large` sets the figures of a `dense` row at 32px, bold, in the body face; a name or a phrase stays small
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
