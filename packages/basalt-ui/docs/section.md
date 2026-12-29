---
name: Section
use when: 'a page has several parts that each need a heading, their own controls or an anchor'
never when: 'the part is a single card (the card has its own title) or the heading restates the page title'
instead: [ChartCard, DataPanel, Card]
subpath: basalt-ui/page
peers: []
slots: [section, section-controls, section-count, section-end, section-summary, section-tabs]
---

# Section

A titled part of a page: an `h2`, an optional controls slot on the same row and the body, or with
`headingLevel={3}` (or 4) a quiet sub-heading for a part of a section: small and muted, its body
closer, its `summary` in tabular figures (a count). `quiet` asks for either look at any level. The
section is a named region and a scroll anchor: its `id` is the slug of `title`, and its scroll
margin is `--basalt-page-sticky-top`, so a `#hash` jump, a skip link or `scrollIntoView` lands the
heading just below the page band instead of under it. Outside a `Page` the offset is zero.

## Signature

```ts
Section<K extends string = string>(props: SectionProps<K>): ReactElement
  title: string
  summary?: string  // One line beside the title, shown while collapsed too
  controls?: { readonly kind: "controls-slot"; readonly count: number; readonly compact?: boolean; render(route?: { pathname: string; }): ReactNode; }
  tabs?: PageTabs<K>  // The section's view switch, beside the title
  headingLevel?: 2 | 3 | 4  // The heading element; default 2
  quiet?: boolean  // The quiet sub-heading, asked for apart from the level: small, muted, closer to its body, with a `summary` count in tabular figures; default headingLevel > 2
  info?: string | readonly InfoEntry[]  // The title's definition, behind the card head's info glyph; an array is one paragraph per entry, which may end with a link
  count?: number  // How many the section holds, beside the title
  end?: ReactNode  // At the far end of the heading row: one link, or one line that reads what is under the pointer
  divided?: boolean | "above"  // A hairline under the heading row; `above` draws it over the section instead, in the middle of the page's gap
  collapsible?: { defaultOpen?: boolean; state?: ControlHandle<boolean>; }  // The heading is the trigger; open state is uncontrolled or a handle (F2 amendment n5)
  children?: ReactNode
```

`InfoEntry` import from `basalt-ui/cards`: `import type { InfoEntry } from 'basalt-ui/cards'`.

`PageTabs`, `SectionProps` import from `basalt-ui/page`: `import type { PageTabs, SectionProps } from 'basalt-ui/page'`.

`ControlHandle` import from `basalt-ui`: `import type { ControlHandle } from 'basalt-ui'`.

## Example

```tsx
<Section title="Latency" controls={filters([widgetRange])}>
  <ChartCard title="p95" chart={…} />
</Section>
```
