// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
import { useFormat } from 'basalt-ui'
import { ChartCard, Waffle } from 'basalt-ui/charts'
import type { ReactElement } from 'react'

// #region recipe:context-meter
export type Kind = { id: string; name: string; tokens: number }

const id = (k: Kind): string => k.id
const name = (k: Kind): string => k.name
const tokens = (k: Kind): number => k.tokens

/** The kinds in fill order, then the neutral last category that fills the window to 200 cells. */
export function windowKinds(used: readonly Kind[], window: number): Kind[] {
  const total = used.reduce((sum, k) => sum + k.tokens, 0)
  return [...used, { id: 'free', name: 'Free', tokens: Math.max(window - total, 0) }]
}

/** One cell per thousand tokens, twenty to a row; `ask` is the kind in the accent. */
export function ContextMeter(props: { kinds: readonly Kind[]; ask: string }): ReactElement {
  return (
    <Waffle
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      label="Context window, one cell per thousand tokens"
      data={props.kinds}
      id={id}
      name={name}
      value={tokens}
      accent={props.ask}
      unit={1000}
      columns={20}
    />
  )
}
// #endregion

export const WINDOW = 200_000
/** A mid-session window: the files are what the reader asks about. */
export const SEED_KINDS: readonly Kind[] = windowKinds(
  [
    { id: 'system', name: 'System', tokens: 6_000 },
    { id: 'tools', name: 'Tools', tokens: 14_000 },
    { id: 'files', name: 'Files', tokens: 62_000 },
    { id: 'chat', name: 'Chat', tokens: 38_000 },
    { id: 'memory', name: 'Memory', tokens: 9_000 },
  ],
  WINDOW,
)

/** The used share of the window above its meter; the legend chips are the Waffle's own. */
export function ContextCard(props: { kinds: readonly Kind[]; ask: string }): ReactElement {
  const f = useFormat()
  const free = props.kinds.find((k) => k.id === 'free')?.tokens ?? 0
  const total = props.kinds.reduce((sum, k) => sum + k.tokens, 0)
  return (
    <ChartCard
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      title="Context"
      // oxlint-disable-next-line react/jsx-no-literals -- recipe code the package docs print; it binds no catalogue
      subtitle="one cell per thousand tokens"
      figure={{ value: f.percent(total > 0 ? 1 - free / total : 0) }}
      chart={() => <ContextMeter kinds={props.kinds} ask={props.ask} />}
    />
  )
}
