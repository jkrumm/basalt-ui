---
name: media-card
use-when: content is an image with a title and a meta line (a cover, a poster) and the whole card is one link
---

There is no media card part: compose `Card flush`, `CardLink` and an `<img>`, with a placeholder where there is no cover. The cover's aspect ratio and the title's two lines plus one meta line size the card, so no height is named, and the same component without an item is its skeleton. Change the shape with `aspect-*` and the width with `w-*`. The title is in the link's name, so the image's `alt` is empty.

```tsx
import { ImageOff } from 'lucide-react'
import type { LinkHref } from 'basalt-ui'
import { Card, CardLink } from 'basalt-ui/ui/card'
import { Skeleton } from 'basalt-ui/ui/skeleton'

export type Media = { id: string; title: string; meta: string; href: LinkHref; cover?: string }

// The cover's shape and the text lines size the card. Without an item it is its own skeleton.
export function MediaCard({ item }: { item?: Media }) {
  return (
    <Card flush className="w-40 shrink-0 snap-start">
      {item && <CardLink href={item.href} label={`${item.title}, ${item.meta}`} />}
      {item?.cover ? (
        <img src={item.cover} alt="" loading="lazy" className="aspect-2/3 w-full object-cover" />
      ) : (
        <div className="flex aspect-2/3 items-center justify-center text-muted-foreground">
          {item && <ImageOff aria-hidden className="size-icon" />}
        </div>
      )}
      <div className="px-3 py-2">
        <div className="grid grid-cols-1 text-sm *:col-start-1 *:row-start-1">
          {/* Two skeleton lines are the title's box, seen only while there is no title. */}
          <div aria-hidden className={item ? 'invisible' : undefined}>
            <Skeleton className="scale-y-75" />
            <Skeleton className="w-2/3 scale-y-75" />
          </div>
          {item && <div className="line-clamp-2">{item.title}</div>}
        </div>
        <div className="h-lh truncate text-xs text-muted-foreground">
          {item ? item.meta : <Skeleton />}
        </div>
      </div>
    </Card>
  )
}
```
