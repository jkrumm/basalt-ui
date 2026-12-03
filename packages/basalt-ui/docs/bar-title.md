---
name: BarTitle
use when: 'a game, kiosk or other single-screen app draws its own top bar and needs to name the screen with a heading'
never when: 'the screen is a `Page` (use `PageBar` `title`, which draws this heading) or the title belongs to a card (use the card title)'
instead: [PageBar, Section]
subpath: basalt-ui/page
peers: []
slots: [bar-title]
---

# BarTitle

The title of a screen that has its own top bar and no `Page`: the page's `h1`, in the bar's
title style. It wraps and never truncates, so a long or translated name stays readable at 360 px.

## Signature

```ts
BarTitle({ title, className }: BarTitleProps): ReactElement
  title: string  // The screen's name
  className?: string  // Layout only (`shrink`, `flex-1`)
```

`BarTitleProps` import from `basalt-ui/page`: `import type { BarTitleProps } from 'basalt-ui/page'`.

## Example

```tsx
<header className="flex items-center gap-3">
  <BarTitle title="Sprint 42 planning" className="shrink" />
  <RoomMenu />
</header>
```
