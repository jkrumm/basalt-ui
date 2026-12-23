---
name: SiteDiagram
use when: 'a text explains a system whose parts move, join or appear step by step'
never when: 'each step has its own picture (use `SiteStory`), or the reader edits the graph (use `FlowCanvas`)'
instead: [SiteStory, SiteSplit]
subpath: basalt-ui/static
peers: [react]
slots: [site-diagram]
---

# SiteDiagram

One picture that changes from scene to scene while the page scrolls: it stays in view, the steps
scroll past, and a node that is in two scenes travels and grows from one to the next.
`siteScript()` moves it (`basaltAstro()` inlines it); under reduced motion it cuts from scene to
scene, and without a script the first scene and every step show. `basalt-ui diagram` writes the same
scenes as SVG files for a README. A spec that names a missing node or leaves the canvas throws with
the scene's number and the node.

## Signature

```ts
SiteDiagram({ story, className }: SiteDiagramProps): ReactElement
  story: DiagramStory  // The nodes and the scenes, positions written by hand on a 480 wide canvas
  className?: string
```

`DiagramStory`, `SiteDiagramProps` import from `basalt-ui/static`: `import type { DiagramStory, SiteDiagramProps } from 'basalt-ui/static'`.

## Example

```tsx
<SiteDiagram
  story={{
    id: 'deploy',
    title: 'From a push to live',
    height: 200,
    nodes: { push: { label: 'Push' }, live: { label: 'Live', tone: 'good' } },
    scenes: [
      { title: 'Push', text: 'A commit lands.', at: { push: [180, 70, 120, 56] } },
      { title: 'Live', text: 'It serves.', at: { push: [40, 70, 120, 56], live: [320, 70, 120, 56] }, edges: ['push>live'] },
    ],
  }}
/>
```
