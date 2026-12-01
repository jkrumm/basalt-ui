---
name: IntlScope
use when: 'one region (a preview, a print view, a fixed-locale page) must format differently from the app'
never when: 'the whole app takes one locale and zone (pass them to `BasaltProvider`), or one call needs another zone (pass it to that format call)'
instead: [BasaltProvider]
subpath: basalt-ui
peers: []
slots: []
---

# IntlScope

A subtree that formats under its own `locale`, `timeZone` or `messages`: every figure, parser,
sort and message below it reads these instead of the provider's. A prop left out keeps the outer
value, and `messages` merge key by key. `BasaltProvider` renders one for the whole app.

## Signature

```ts
IntlScope({ locale, timeZone, messages, children, }: BasaltIntlProps & { children?: ReactNode; }): ReactNode
  locale?: string  // BCP 47 tag the formatters, parsers, sorts and plural rules read
  timeZone?: string  // IANA zone dates print in
  messages?: Partial<BasaltMessages>  // Overrides over the English defaults, by key; a missing key keeps its English text
  children?: ReactNode
```

`BasaltIntlProps`, `BasaltMessages` import from `basalt-ui`: `import type { BasaltIntlProps, BasaltMessages } from 'basalt-ui'`.

## Example

```tsx
<IntlScope locale="de-DE" timeZone="Europe/Berlin">
  <InvoicePreview />
</IntlScope>
```
