---
name: BasaltProvider
use when: 'an app mounts its tree once at the entry, so the color scheme, the locale and time zone, the link every link prop renders through and the push binding are set in one place'
never when: 'a leaf renders on its own (it needs no provider: English, `auto` scheme, a plain anchor)'
instead: [IntlScope]
subpath: basalt-ui/router
peers: ['@tanstack/react-router']
slots: []
---

# BasaltProvider

The app's root provider: scheme, the locale context (`locale`, `timeZone`, `messages`),
`<html lang>`, the installed link and an optional push binding, nothing else. Every figure, parser
and sort below it follows `locale`; pass the same one on server and client. The entry imports it from `basalt-ui/router` beside `routerDefaults`, whose
`link` it takes.

## Signature

```ts
BasaltProvider({ scheme, persist, locale, timeZone, messages, lang, link, live, children, }: BasaltProviderProps): ReactNode
  locale?: string  // BCP 47 tag the formatters, parsers, sorts and plural rules read
  timeZone?: string  // IANA zone dates print in
  messages?: Partial<BasaltMessages>  // Overrides over the English defaults, by key; a missing key keeps its English text
  scheme?: Scheme  // Stamped on `<html data-theme>` and stored raw
  persist?: boolean  // `false`: the scheme is stamped on `<html data-theme>` but not stored under `basalt:scheme`, for an app that keeps its own preference
  lang?: string  // `<html lang>`, written in an effect
  link?: LinkComponent  // The link every link prop renders through: `routerDefaults().link` for an app on TanStack Router, so a `LinkHref` target navigates without a document load
  live?: LiveBinding  // A push binding (`bindInvalidation(queryClient, channel, o)`) started once on the client when the provider mounts and stopped on unmount; a server render starts nothing
  children?: ReactNode
```

`BasaltMessages`, `BasaltProviderProps`, `LinkComponent`, `LiveBinding`, `Scheme` import from `basalt-ui`: `import type { BasaltMessages, BasaltProviderProps, LinkComponent, LiveBinding, Scheme } from 'basalt-ui'`.

## Example

```tsx
<BasaltProvider link={routerDefaults().link} locale="de-DE" timeZone="Europe/Berlin">
  <RouterProvider router={router} />
</BasaltProvider>
```
