---
name: SiteStory
use when: 'a landing page walks through one flow whose picture changes at each step'
never when: 'the reader picks a view themselves (use `SiteTabs`), or there is one claim (use `SiteSplit`)'
instead: [SiteTabs, SiteSplit]
subpath: basalt-ui/static
peers: [react]
slots: [site-story]
---

# SiteStory

One flow told in three to five steps: from 64rem the text scrolls while a sticky stage beside it
shows the picture of the step at the middle of the screen. CSS scroll timelines do it, with no
script. Without them, under reduced motion, on a screen under 36rem high, in print and with more
than five steps, every step shows as a row: from 64rem its text beside its picture, the sides
alternating, below 64rem the picture under the text.

## Signature

```ts
SiteStory({ title, description, children, className, }: SiteStoryProps): ReactElement
  title?: ReactNode  // The section's `h2`
  description?: ReactNode
  children: ReactNode  // Three to five `SiteStoryStep` elements, in the order they happen
  className?: string
```

## Example

```tsx
<SiteStory title="From link to estimate">
  <SiteStoryStep title="Open a room" text="No account."><img src="/1.png" alt="An empty room" /></SiteStoryStep>
  <SiteStoryStep title="Vote" text="Votes stay hidden."><img src="/2.png" alt="Hidden votes" /></SiteStoryStep>
  <SiteStoryStep title="Reveal" text="Talk about it."><img src="/3.png" alt="The spread" /></SiteStoryStep>
</SiteStory>
```
