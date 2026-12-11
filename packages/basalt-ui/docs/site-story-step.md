---
name: SiteStoryStep
use when: 'a `SiteStory` tells one step of its flow'
never when: 'the claim stands alone (use `SiteSplit`)'
instead: [SiteSplit]
subpath: basalt-ui/static
peers: [react]
slots: []
---

# SiteStoryStep

One step of a `SiteStory`: a title, a text and the stage that shows while the step is read. It
renders those two as siblings, so it only belongs directly inside a `SiteStory`.

## Signature

```ts
SiteStoryStep({ title, text, children }: SiteStoryStepProps): ReactElement
  title: ReactNode  // The step's `h3`
  text: ReactNode
  children: ReactNode  // The stage: the step's picture, an image, a static part or an island
```

## Example

```tsx
<SiteStoryStep title="Vote" text="Votes stay hidden."><img src="/2.png" alt="Hidden votes" /></SiteStoryStep>
```
