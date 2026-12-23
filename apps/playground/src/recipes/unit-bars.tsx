// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { Bars } from 'basalt-ui/charts'
import type { SeriesColor } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

// #region recipe:unit-bars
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
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      label="Votes per card"
      data={cards}
      x={{ value: (c) => c.card }}
      series={[
        {
          mark: 'bar',
          key: 'votes',
          // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue: no basalt-ui gap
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
// #endregion
