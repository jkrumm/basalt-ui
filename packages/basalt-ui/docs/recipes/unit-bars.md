---
name: unit-bars
use-when: a count per category where each unit is one thing, such as a vote, and may arrive on its own
---

A bar series with `unit` draws its bar as whole blocks of that size, on the scale, paint and focus of the solid bar. `enterDelay` is then asked once per block, so each block can arrive with what it stands for.

The series draws solid where a bar would pass `unitMax` blocks, a value is no whole number of units, or a block would be too thin to count. A delay is then asked once per bar, with no block index.

```tsx
import { Bars } from 'basalt-ui/charts'
import type { SeriesColor } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

export type Card = { card: string; voters: readonly string[] }

/** One block a vote, each arriving with its voter's card; past eight votes the bars draw solid. */
export function Votes(props: {
  cards: readonly Card[]
  color: SeriesColor
  delayOfVoter: (voter: string) => number | undefined
}): ReactElement {
  const { cards, color, delayOfVoter } = props
  return (
    <Bars
      label="Votes per card"
      data={cards}
      x={{ value: (c) => c.card }}
      series={[
        {
          mark: 'bar',
          key: 'votes',
          label: 'Votes',
          color,
          y: (c) => c.voters.length,
          unit: 1,
          unitMax: 8,
          // `block` counts from the baseline; a solid bar passes none.
          enterDelay: (c, block = 0) => {
            const voter = c.voters[block]
            return voter === undefined ? undefined : delayOfVoter(voter)
          },
        },
      ]}
    />
  )
}
```
