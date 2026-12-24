---
name: SiteMotionToggle
use when: 'a content page has motion that runs longer than five seconds beside other content'
never when: 'nothing on the page loops or moves by itself: show the picture alone'
instead: [SitePicture]
subpath: basalt-ui/static
peers: [react]
slots: [motion-toggle]
---

# SiteMotionToggle

One quiet icon button that stops the motion of a page (WCAG 2.2.2) and starts it again.
`siteScript()` makes it work: it sets `data-motion="reduced"` on the target, which basalt's CSS
reads for every animation and transition under it, dispatches a bubbling `basalt:motion` event
there (`detail.paused`) for a canvas or an island, and remembers the choice for the visit
(`sessionStorage`). An island that mounts later reads the attribute. Hidden under
`prefers-reduced-motion`, where nothing moves, and with scripting off, where it would do nothing.

## Signature

```ts
SiteMotionToggle({ pause, play, target, className, }: SiteMotionToggleProps): ReactElement
  pause: string  // The button's name and tooltip while the motion plays ("Pause motion")
  play: string  // The name and tooltip while the motion is stopped ("Play motion")
  target?: string  // The selector of the element whose motion stops: the closest match around the button, else the first on the page
  className?: string  // Places the button, in the corner of the moving picture
```

`SiteMotionToggleProps` import from `basalt-ui/static`: `import type { SiteMotionToggleProps } from 'basalt-ui/static'`.

## Example

```tsx
<SiteMotionToggle pause="Pause motion" play="Play motion" className="absolute end-3 bottom-3" />
```
