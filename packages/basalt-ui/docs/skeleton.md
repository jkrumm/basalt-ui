---
name: Skeleton
use when: 'a placeholder holds the place of loading text or a block in a hand-built layout'
never when: 'a basalt part already draws its own loading state (give it `phase`), or the wait is an action (use a Spinner or a Button `loading`)'
instead: [StatCard, Button]
subpath: basalt-ui/ui/skeleton
peers: []
slots: [skeleton, spinner]
---

# Skeleton

A placeholder for one line of loading content, with `height` for a block of that height, or with `ratio` for a block shaped by its width. Match the content's text style on the skeleton or
its parent (`text-sm`, `text-lg`) and its height equals the content's; set the width with
`className`. Stack several for a paragraph. It is hidden from assistive tech: name the loading
region with `aria-busy` and a status, not each box.

## Props

### `Skeleton`

```ts
Skeleton({ className, height, ratio, style, ...props }: SkeletonProps): ReactElement
  className?: string  // Layout only (`w-32`, `w-2/3`)
  height?: number | `${number}%`  // The final height of a block that is not a line of text (a chart, a card), so nothing moves when it lands: px, or a percentage of the parent's height (`100%` fills a parent that has a set height)
  ratio?: number  // Width over height of a block whose height follows its width (a cover, a poster): `1`, `2 / 3`, `16 / 9`
```

### `Spinner`

A loading ring, announced as a status named `Loading` (the `base.spinner.loading` message).
Works with no provider.

```ts
Spinner({ className, ...props }: SpinnerProps): ReactElement
  className?: string  // Layout only (`ml-2`, `text-brand`)
```

## `skeletonVariants`

Part `skeleton`.

No variant axes.

## `spinnerVariants`

Part `spinner`.

No variant axes.

## Slots

- `skeleton`
- `spinner`
