---
name: media-rail
use-when: a library home page shows rails of image cards that scroll sideways and must not jump between loading, empty, error and ready
---

`MediaCard` and `Media` come from the [media-card](media-card.md) recipe: save it beside the rail and import them. A cover that fails keeps its `Photo` box, so a broken image leaves the row where it was. The rail is a horizontal `ScrollArea` under `QueryState`. An unseen row of skeletons in the same grid cell holds the height in every phase, so none is named. The `p-0.5` on the row keeps the scroller from clipping a card's drop. Do not add autoplay or paging dots; use `CardGrid` where the cards should wrap.

```tsx
import type { QueryStateLike } from 'basalt-ui/cards'
import { QueryState, Section } from 'basalt-ui/page'
import { ScrollArea } from 'basalt-ui/ui/scroll-area'

const SKELETONS = Array.from({ length: 20 }, (_, i) => <MediaCard key={i} />)
const SKELETON_ROW = <div className="flex gap-3 p-0.5">{SKELETONS}</div>

type Rail = { title: string; empty: string; query: QueryStateLike & { data?: Media[] | undefined } }

export function MediaRail({ title, empty, query }: Rail) {
  return (
    <Section title={title}>
      <div className="grid grid-cols-1 *:col-start-1 *:row-start-1">
        {/* An unseen overflowing row, scrollbar and all, holds the height under every phase. */}
        <ScrollArea aria-hidden orientation="horizontal" className="invisible">
          {SKELETON_ROW}
        </ScrollArea>
        <div className="min-w-0 self-center">
          <QueryState
            phase={query}
            empty={query.data?.length === 0 ? { cause: empty } : null}
            tier="section"
            label={title}
            skeleton={<div className="overflow-hidden">{SKELETON_ROW}</div>}
          >
            <ScrollArea
              aria-label={title}
              orientation="horizontal"
              className="snap-x scroll-px-0.5"
              // A stretched link counts as seen by its edge: bring the whole card into view.
              onFocus={(e) => e.target.scrollIntoView({ block: 'nearest', inline: 'nearest' })}
            >
              <div className="flex gap-3 p-0.5">
                {query.data?.map((item) => (
                  <MediaCard key={item.id} item={item} />
                ))}
              </div>
            </ScrollArea>
          </QueryState>
        </div>
      </div>
    </Section>
  )
}
```
