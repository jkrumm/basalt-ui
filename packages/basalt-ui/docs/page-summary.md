---
name: PageSummary
use when: 'a page opens with a headline that carries its live number and a line of supporting facts'
never when: 'the headline would restate the page title (leave it out) or the figure is a KPI card (use `StatCard`)'
instead: [StatGroup, Facts]
subpath: basalt-ui/page
peers: []
slots: [page-summary, page-summary-actions, page-summary-aside, page-summary-error, page-summary-fact, page-summary-facts]
---

# PageSummary

A page's opening: one headline sentence that carries a live number, an optional facts line under
it and an optional aside after it. It renders an `h2` at the headline step: the page's `h1` is
the `PageBar` title, and a second one would split the outline. The sentence states a fact, "12
open, 3 need you", never "Overview of your tickets"; the title already says what the page is.

## Signature

```ts
PageSummary(props: PageSummaryProps): ReactElement
  // either sentence or phase
  sentence?: ReactNode  // The headline sentence
  facts?: readonly Fact[]  // Short facts under the headline, e.g
  aside?: ReactNode  // After the headline: a date or a freshness word
  size?: "page"  // `page` is the head of a whole page: the sentence at 24/32 with 13 px facts under it
  actions?: HeadActions  // The acts of the page, one to three, at the right end of the head on the headline's line; where the head is too narrow they take their own line, still at the right
  phase?: "ready" | Phase | QueryStateLike
```

`Fact`, `HeadActions`, `Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Fact, HeadActions, Phase, QueryStateLike } from 'basalt-ui/cards'`.

## Example

```tsx
<PageSummary
  sentence={`${open} open, ${needYou} need you`}
  facts={[oldest && `oldest ${oldest}`, `${runs} runs today`]}
  aside="Today"
/>
```

## Example

```tsx
<PageSummary phase="loading" facts={[]} />
```
